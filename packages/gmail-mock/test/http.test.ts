import { afterEach, beforeEach, expect, it } from 'vitest'
import { createGmailMock, seedMailbox } from '../src/index.ts'
const options = { seed: 73, threads: 48, now: Date.UTC(2026, 4, 1), port: 0 }
let mock: ReturnType<typeof createGmailMock>
const root = '/gmail/v1/users/me/'
async function request(
  path: string,
  method = 'GET',
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return fetch(mock.baseUrl + (path.startsWith('/') ? path : root + path), {
    method,
    headers: {
      authorization: 'Bearer test',
      'content-type': 'application/json',
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}
async function json(path: string, method = 'GET', body?: unknown) {
  const response = await request(path, method, body)
  expect(response.status).toBe(200)
  return response.json()
}
const raw = (subject: string, text = 'Message body', headers = '') =>
  Buffer.from(
    'From: Pat <pat@example.com>\r\nTo: you@example.com\r\nSubject: ' +
      subject +
      '\r\n' +
      headers +
      'Content-Type: text/plain\r\n\r\n' +
      text,
  ).toString('base64url')
beforeEach(async () => {
  mock = await createGmailMock(options).listen()
})
afterEach(async () => {
  await mock.close()
})
it('seeds reproducibly and publishes the profile, People and OAuth resources', async () => {
  expect(seedMailbox({ ...options, threads: 4 })).toEqual(
    seedMailbox({ ...options, threads: 4 }),
  )
  expect(await json('profile')).toMatchObject({
    emailAddress: 'you@example.com',
    threadsTotal: 48,
    historyId: '1',
  })
  expect(
    (await json('/v1/people/me/connections?pageSize=2')).connections,
  ).toHaveLength(2)
  expect(
    (await json('/v1/otherContacts')).otherContacts[0].emailAddresses[0].value,
  ).toContain('@')
  expect((await json('/oauth2/v2/userinfo')).email).toBe('you@example.com')
  const token = await fetch(mock.baseUrl + '/token', {
    method: 'POST',
    body: new URLSearchParams({ refresh_token: 'any' }),
  })
  expect(await token.json()).toMatchObject({
    token_type: 'Bearer',
    expires_in: 3600,
  })
  expect((await fetch(mock.baseUrl + root + 'history')).status).toBe(401)
  expect(await json('watch', 'POST', {})).toMatchObject({ historyId: '1' })
  expect(await json('stop', 'POST')).toEqual({})
})
it('maintains label counts and removes deleted labels from their messages', async () => {
  const label = await json('labels', 'POST', { name: 'Trips' })
  expect((await json('labels')).labels).toContainEqual(label)
  await json('labels/' + label.id, 'PUT', { name: 'Reservations' })
  const m = await json('messages', 'POST', {
    raw: raw('Booking'),
    labelIds: ['UNREAD', label.id],
  })
  expect(await json('labels/' + label.id)).toMatchObject({
    name: 'Reservations',
    messagesTotal: 1,
    messagesUnread: 1,
    threadsTotal: 1,
    threadsUnread: 1,
  })
  expect((await request('labels/' + label.id, 'DELETE')).status).toBe(204)
  expect((await json('messages/' + m.id)).labelIds).toEqual(['UNREAD'])
})
it('projects message formats, threads replies and fetches attachment bytes', async () => {
  const m = await json('messages/import', 'POST', {
    raw: raw('Review', 'Initial notes', 'Message-ID: <parent@example.com>\r\n'),
  })
  const sent = await json('messages/send', 'POST', {
    raw: raw('Re: Review', 'Done', 'References: <parent@example.com>\r\n'),
  })
  expect(sent).toMatchObject({ threadId: m.threadId, labelIds: ['SENT'] })
  const thread = await json(
    'threads/' + m.threadId + '?format=metadata&metadataHeaders=subject',
  )
  expect(thread.messages.map((x: { payload: unknown }) => x.payload)).toEqual([
    { headers: [{ name: 'Subject', value: 'Review' }] },
    { headers: [{ name: 'Subject', value: 'Re: Review' }] },
  ])
  expect(
    (await json('messages/' + sent.id + '?format=minimal')).payload,
  ).toBeUndefined()
  const list = await json(
    'messages?q=' + encodeURIComponent('subject:Invitation has:attachment'),
  )
  const invite = await json('messages/' + list.messages[0].id)
  const att = invite.payload.parts.find(
    (p: { filename: string }) => p.filename === 'invite.ics',
  )
  const data = await json(
    'messages/' + invite.id + '/attachments/' + att.body.attachmentId,
  )
  expect(Buffer.from(data.data, 'base64url').toString()).toContain(
    'METHOD:REQUEST',
  )
  expect(data.size).toBe(att.body.size)
})
it('supports combined search terms and stable multi-page reads across inserts', async () => {
  const query =
    'from:pat to:you subject:"summer plan" label:Travel is:unread is:starred is:important in:inbox newer_than:2d after:2026/04/30 before:2026/05/02 "train ticket" -cancelled'
  const m = await json('messages', 'POST', {
    raw: raw('Summer plan', 'Your train ticket is ready.'),
    labelIds: ['Label_5', 'INBOX', 'IMPORTANT', 'STARRED', 'UNREAD'],
  })
  expect(
    (await json('messages?q=' + encodeURIComponent(query))).messages,
  ).toEqual([{ id: m.id, threadId: m.threadId }])
  expect((await json('messages?q=older_than%3A4m')).messages).toEqual([])
  const full = await json('threads?labelIds=INBOX&maxResults=500')
  const path = 'threads?labelIds=INBOX&maxResults=7'
  const first = await json(path)
  await json('messages', 'POST', {
    raw: raw('New arrival'),
    labelIds: ['INBOX'],
  })
  const ids = [...first.threads]
  let token = first.nextPageToken
  while (token) {
    const r = await json(path + '&pageToken=' + token)
    ids.push(...r.threads)
    token = r.nextPageToken
  }
  expect(ids).toEqual(full.threads)
})
it('replays paged history onto a snapshot across thread, message and batch mutations', async () => {
  const snapshot = new Map<string, { threadId: string; labels: string[] }>()
  const list = await json('messages?includeSpamTrash=true&maxResults=500')
  for (const m of list.messages) {
    const full = await json('messages/' + m.id + '?format=minimal')
    snapshot.set(m.id, { threadId: m.threadId, labels: full.labelIds })
  }
  const start = (await json('profile')).historyId
  const m = await json('messages', 'POST', {
    raw: raw('History replay'),
    labelIds: ['INBOX'],
  })
  await json('messages/' + m.id + '/modify', 'POST', {
    addLabelIds: ['IMPORTANT'],
  })
  expect(
    (
      await request('messages/batchModify', 'POST', {
        ids: [m.id],
        addLabelIds: ['STARRED'],
      })
    ).status,
  ).toBe(204)
  for (const resource of [
    'messages/' + m.id,
    'threads/' + list.messages[0].threadId,
  ]) {
    await json(resource + '/trash', 'POST')
    await json(resource + '/untrash', 'POST')
  }
  await json('threads/' + m.threadId + '/modify', 'POST', {
    removeLabelIds: ['IMPORTANT'],
  })
  expect((await request('threads/' + m.threadId, 'DELETE')).status).toBe(204)
  expect(
    (await request('messages/' + list.messages[0].id, 'DELETE')).status,
  ).toBe(204)
  const filtered = await json(
    'history?historyTypes=labelAdded&labelId=STARRED&startHistoryId=' + start,
  )
  expect(
    filtered.history.map(
      (e: { labelsAdded: { labelIds: string[] }[] }) =>
        e.labelsAdded[0]!.labelIds,
    ),
  ).toContainEqual(['STARRED'])
  let token = ''
  do {
    const history = await json(
      'history?startHistoryId=' +
        start +
        '&maxResults=2' +
        (token ? '&pageToken=' + token : ''),
    )
    for (const e of history.history) {
      for (const { message } of e.messagesAdded ?? [])
        snapshot.set(message.id, {
          threadId: message.threadId,
          labels: message.labelIds,
        })
      for (const { message, labelIds } of e.labelsAdded ?? [])
        snapshot.get(message.id)!.labels.push(...labelIds)
      for (const { message, labelIds } of e.labelsRemoved ?? []) {
        const m = snapshot.get(message.id)!
        m.labels = m.labels.filter((l) => !labelIds.includes(l))
      }
      for (const { message } of e.messagesDeleted ?? [])
        snapshot.delete(message.id)
    }
    token = history.nextPageToken
  } while (token)
  const threads = await json('threads?includeSpamTrash=true&maxResults=500')
  expect(new Set(threads.threads.map((t: { id: string }) => t.id))).toEqual(
    new Set([...snapshot.values()].map((m) => m.threadId)),
  )
  for (const t of threads.threads)
    for (const m of (await json('threads/' + t.id + '?format=minimal'))
      .messages)
      expect(snapshot.get(m.id)).toEqual({ threadId: t.id, labels: m.labelIds })
})
it('retains draft IDs when replacing content and consumes drafts on send or delete', async () => {
  const create = () =>
    json('drafts', 'POST', { message: { raw: raw('Draft') } })
  const d = await create()
  const updated = await json('drafts/' + d.id, 'PUT', {
    message: { raw: raw('Updated') },
  })
  expect(updated.id).toBe(d.id)
  expect(updated.message.id).not.toBe(d.message.id)
  expect(
    (await json('drafts')).drafts.map((x: { id: string }) => x.id),
  ).toContain(d.id)
  expect((await json('drafts/' + d.id + '?format=raw')).message.raw).toBe(
    raw('Updated'),
  )
  expect((await json('drafts/send', 'POST', { id: d.id })).labelIds).toEqual([
    'SENT',
  ])
  expect((await request('drafts/' + d.id)).status).toBe(404)
  expect(
    (await request('drafts/' + (await create()).id, 'DELETE')).status,
  ).toBe(204)
})
it('round trips mixed success and failure in a multipart batch', async () => {
  const entity = [
    '--batch',
    'Content-Type: application/http',
    'Content-ID: <one>',
    '',
    'POST ' + root + 'labels HTTP/1.1',
    'Content-Type: application/json',
    '',
    '{"name":"Design"}',
    '--batch',
    'Content-Type: application/http',
    'Content-ID: <two>',
    '',
    'GET ' + root + 'messages/missing HTTP/1.1',
    '',
    '',
    '--batch--',
    '',
  ].join('\r\n')
  const response = await fetch(mock.baseUrl + '/batch/gmail/v1', {
    method: 'POST',
    headers: {
      authorization: 'Bearer demo',
      'content-type': 'multipart/mixed; boundary="batch"',
    },
    body: entity,
  })
  const text = await response.text()
  expect(response.headers.get('content-type')).toContain('multipart/mixed')
  expect(text).toContain('Content-ID: <response-one>')
  expect(text).toContain('"name":"Design"')
  expect(text).toContain('Content-ID: <response-two>')
  expect(text).toContain('HTTP/1.1 404 Not Found')
})
it('injects faults, expires history and resets to the original seed', async () => {
  await mock.close()
  mock = await createGmailMock({ ...options, historyRetention: 1 }).listen()
  for (const code of [429, 503, 500]) {
    const r = await request('profile', 'GET', undefined, {
      'x-mock-status': String(code),
    })
    expect(r.status).toBe(code)
    expect(await r.json()).toMatchObject({
      error: { code, errors: [{ domain: 'global' }] },
    })
    if (code === 429) expect(r.headers.get('retry-after')).toBe('1')
  }
  const rate = () =>
    request('profile', 'GET', undefined, { 'x-mock-rate-limit': '1' })
  expect((await rate()).ok).toBe(true)
  expect((await rate()).status).toBe(429)
  for (let i = 0; i < 2; i++)
    await json('messages', 'POST', { raw: raw('New') })
  expect((await request('history?startHistoryId=1')).status).toBe(404)
  expect((await request('/admin/reset', 'POST')).status).toBe(204)
  expect((await json('profile')).historyId).toBe('1')
})

it('preserves committed writes and the history watermark across a restart', async () => {
  const { mkdtemp, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = await mkdtemp(join(tmpdir(), 'gmail-mock-'))
  const persist = join(dir, 'box.json')
  try {
    await mock.close()
    mock = await createGmailMock({ ...options, persist }).listen()
    const saved = await json('messages', 'POST', {
      raw: raw('Persistent message'),
    })
    await mock.close()
    mock = await createGmailMock({ ...options, persist }).listen()
    expect(await json('messages/' + saved.id)).toEqual(saved)
    expect((await json('history?startHistoryId=1')).historyId).toEqual(
      saved.historyId,
    )
    await mock.close()
    mock = await createGmailMock({
      ...options,
      persist,
      regenerate: true,
    }).listen()
    expect((await request('messages/' + saved.id)).status).toBe(404)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

it('records live arrivals and keeps a paged history watermark stable across writes', async () => {
  await mock.close()
  mock = await createGmailMock({
    ...options,
    threads: 0,
    liveSeconds: 0.03,
  }).listen()
  await expect
    .poll(async () => (await json('profile')).messagesTotal)
    .toBeGreaterThanOrEqual(3)
  const first = await json('history?startHistoryId=1&maxResults=1')
  await json('messages', 'POST', { raw: raw('Later write') })
  let token = first.nextPageToken,
    last = first
  while (token) {
    last = await json(
      'history?startHistoryId=1&maxResults=1&pageToken=' + token,
    )
    expect(last.historyId).toBe(first.historyId)
    token = last.nextPageToken
  }
  expect(last.history[0].id).toBe(first.historyId)
  expect(
    (await json('history?startHistoryId=' + first.historyId)).history.length,
  ).toBeGreaterThan(0)
})
