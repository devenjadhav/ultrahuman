// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import {
  AccountContext,
  DataContext,
  useList,
  useLabels,
  useThread,
  useContactProfile,
  useMessageBody,
  useDraft,
} from './hooks'
import { fakeServer } from './dev/fakeServer'
import { connect, EventBus } from './events'
import { href, parseRoute, closeThread, navigate } from './router'
import { Client, ApiError } from './api/client'
import { endpoints } from './api/endpoints'
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
describe('mailbox', () => {
  it('pages and preserves cursor identity through departure, rollback and undo', async () => {
    const runtime = fakeServer(),
      b = runtime.mailbox('demo'),
      stop = runtime.start(false)
    await b.load('inbox')
    await b.load('inbox', 'more')
    expect(b.list('inbox').ids).toHaveLength(24)
    const ids = b.list('inbox').ids.slice(9, 12),
      [id, next] = ids as [string, string]
    b.patch('inbox', { focus: 9, anchor: 180, selected: new Set([id]) })
    const m = {
      type: 'modifyLabels' as const,
      accountId: b.id,
      threadIds: [id],
      add: [],
      remove: ['INBOX'],
    }
    const settle = b.begin(m)
    expect(b.list('inbox').departing.has(id)).toBe(true)
    expect(b.list('inbox').ids[b.list('inbox').focus]).toBe(next)
    settle(false)
    expect(b.list('inbox').departing.has(id)).toBe(false)
    const ticket = runtime.modifiers.dispatchModifier(m)
    await ticket.submitted
    await waitFor(() => expect(b.list('inbox').ids).not.toContain(id))
    expect(b.list('inbox').ids[b.list('inbox').focus]).toBe(next)
    expect(await ticket.undo()).toBe(true)
    await waitFor(() => expect(b.list('inbox').ids[9]).toBe(id))
    expect(b.list('inbox').anchor).toBe(180)
    stop()
  })
  it('retains a later optimistic action when an earlier request fails', async () => {
    const r = fakeServer(),
      b = r.mailbox('demo')
    await b.load('inbox')
    const id = b.list('inbox').ids[0]!
    const fail = b.begin({ type: 'trash', accountId: b.id, threadIds: [id] })
    const success = b.begin({
      type: 'star',
      accountId: b.id,
      threadIds: [id],
      starred: true,
    })
    success(true)
    fail(false)
    expect(b.state.threads[id]).toMatchObject({
      isStarred: true,
      isInTrash: false,
    })
  })
  it('restores the previous non-archiving reminder after a terminal removal failure', async () => {
    const runtime = fakeServer()
    const box = runtime.mailbox('demo')
    await box.load('inbox')
    const id = box.list('inbox').ids[0]!
    const reminder = { at: Date.now() + 86400000, onlyIfNoReply: true }
    box.begin({ type: 'remind', accountId: box.id, threadIds: [id], ...reminder })(true)
    const post = vi.spyOn(box.api, 'post').mockResolvedValueOnce({ id: 'remove-job' })
    const ticket = runtime.modifiers.dispatchModifier({
      type: 'remind', accountId: box.id, threadIds: [id], at: null, onlyIfNoReply: false,
    })
    expect(box.state.threads[id]?.meta.reminder).toBeNull()
    await ticket.submitted
    runtime.modifiers.status({
      type: 'modifier.status', id: 'remove-job', status: 'failed', error: 'provider detail',
    })
    expect(await ticket.settled).toBe(false)
    expect(box.state.threads[id]).toMatchObject({ isInInbox: true, meta: { reminder } })
    expect(box.state.error).toBeUndefined()
    const [failure] = box.state.retryableErrors
    expect(failure).toMatchObject({ message: 'Sorry! Something went wrong.', actionLabel: 'Try Again' })
    failure!.retry()
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
  })
  it.each(['submission', 'queue'] as const)(
    'restores a failed snooze at %s and retries the same date and targets',
    async (stage) => {
      const runtime = fakeServer()
      const box = runtime.mailbox('demo')
      await box.load('inbox')
      const ids = box.list('inbox').ids.slice(0, 2)
      const post = vi.spyOn(box.api, 'post')
      if (stage === 'submission')
        post.mockRejectedValueOnce(new ApiError(403, 'denied'))
      else post.mockResolvedValueOnce({ id: 'snooze-job' })
      const until = Date.now() + 86400000
      const ticket = runtime.modifiers.dispatchModifier({
        type: 'snooze',
        accountId: box.id,
        threadIds: ids,
        until,
        onlyIfNoReply: false,
      })
      for (const id of ids)
        expect(box.state.threads[id]?.meta.snoozedUntil).toBe(until)
      await ticket.submitted
      if (stage === 'queue')
        runtime.modifiers.status({
          type: 'modifier.status',
          id: 'snooze-job',
          status: 'failed',
          error: 'provider detail',
        })
      expect(await ticket.settled).toBe(false)
      expect(ticket.canUndo).toBe(false)
      for (const id of ids)
        expect(box.state.threads[id]?.meta.snoozedUntil).toBeFalsy()
      expect(box.state.error).toBeUndefined()
      const [failure] = box.state.retryableErrors
      expect(failure).toMatchObject({
        message: 'Sorry! Something went wrong.',
        actionLabel: 'Try Again',
      })
      failure!.retry()
      expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
    },
  )
  it.each(['submission', 'queue'] as const)(
    'rolls back read state after %s failure and retries the original target',
    async (stage) => {
      const runtime = fakeServer()
      const box = runtime.mailbox('demo')
      await box.load('inbox')
      const modifier = {
        type: 'markRead' as const,
        accountId: box.id,
        threadIds: ['t1'],
        read: true,
      }
      const unread = box.state.threads.t1!.unreadCount
      expect(unread).toBeGreaterThan(0)
      const post = vi.spyOn(box.api, 'post')
      if (stage === 'submission')
        post.mockRejectedValueOnce(new TypeError('Failed to fetch'))
      else post.mockResolvedValueOnce({ id: 'failed-job' })
      const ticket = runtime.modifiers.dispatchModifier(modifier)
      expect(box.state.threads.t1!.unreadCount).toBe(0)
      await ticket.submitted
      if (stage === 'queue') {
        runtime.modifiers.status({
          type: 'modifier.status',
          id: 'failed-job',
          status: 'failed',
          error: 'provider detail',
        })
      }
      expect(box.state.threads.t1!.unreadCount).toBe(unread)
      expect(box.state.error).toBeUndefined()
      const [failure] = box.state.retryableErrors
      expect(failure?.message).toBe('Sorry! Something went wrong.')
      box.dismissError(failure!.id)
      failure!.retry()
      expect(post).toHaveBeenCalledTimes(2)
      expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
      expect(box.state.retryableErrors).toEqual([])
      expect(box.state.threads.t1!.unreadCount).toBe(0)
    },
  )
  it('rolls back a terminal label failure across all targets and retries the same edit', async () => {
    const runtime = fakeServer()
    const box = runtime.mailbox('demo')
    await box.load('inbox')
    const ids = box.list('inbox').ids.slice(0, 2)
    const post = vi
      .spyOn(box.api, 'post')
      .mockResolvedValueOnce({ id: 'archive-job' })
    const ticket = runtime.modifiers.dispatchModifier({
      type: 'modifyLabels',
      accountId: box.id,
      threadIds: ids,
      add: [],
      remove: ['INBOX'],
    })
    expect(box.list('inbox').departing).toEqual(new Set(ids))
    await ticket.submitted
    runtime.modifiers.status({
      type: 'modifier.status',
      id: 'archive-job',
      status: 'failed',
      error: 'provider detail',
    })
    expect(await ticket.settled).toBe(false)
    expect(ticket.canUndo).toBe(false)
    expect(box.list('inbox').departing.size).toBe(0)
    expect(box.state.error).toBeUndefined()
    const [failure] = box.state.retryableErrors
    expect(failure).toMatchObject({
      message: 'Sorry! Something went wrong.',
      actionLabel: 'Try Again',
    })
    failure!.retry()
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
    expect(box.list('inbox').departing).toEqual(new Set(ids))
  })
  it('restores each star in a mixed selection and retries the exact failed job', async () => {
    const runtime = fakeServer()
    const box = runtime.mailbox('demo')
    await box.load('inbox')
    const rows = Object.values(box.state.threads)
    const starred = rows.find((row) => row.isStarred)!
    const plain = rows.find((row) => !row.isStarred)!
    const modifier = {
      type: 'star' as const,
      accountId: box.id,
      threadIds: [starred.id, plain.id],
      starred: true,
    }
    const post = vi
      .spyOn(box.api, 'post')
      .mockResolvedValueOnce({ id: 'star-job' })
    const ticket = runtime.modifiers.dispatchModifier(modifier)
    expect(box.state.threads[plain.id]?.isStarred).toBe(true)
    await ticket.submitted
    runtime.modifiers.status({
      type: 'modifier.status',
      id: 'star-job',
      status: 'failed',
      error: 'provider detail',
    })
    expect(await ticket.settled).toBe(false)
    expect(ticket.canUndo).toBe(false)
    expect(box.state.threads[starred.id]?.isStarred).toBe(true)
    expect(box.state.threads[plain.id]?.isStarred).toBe(false)
    expect(box.state.error).toBeUndefined()
    const [failure] = box.state.retryableErrors
    expect(failure).toMatchObject({
      message: 'Sorry! Something went wrong.',
      actionLabel: 'Try Again',
    })
    failure!.retry()
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
    expect(box.state.threads[plain.id]?.isStarred).toBe(true)
  })
  it('publishes updated summaries without replacing hydrated message snapshots', async () => {
    const box = fakeServer().mailbox('demo')
    await box.load('inbox')
    const summary = box.state.threads.t1!
    await box.detail(summary.id)
    const hydrated = box.state.messages
    box.ingest([{ ...summary, subject: 'Updated subject' }])
    expect(box.state.threads.t1?.subject).toBe('Updated subject')
    expect(box.state.messages).toBe(hydrated)

    const original = hydrated.m1!
    const settle = box.begin({
      type: 'modifyMessageLabels', accountId: box.id,
      messageIds: [original.id], add: ['STARRED'], remove: [],
    })
    expect(box.state.messages.m1?.labelIds).toContain('STARRED')
    settle(false)
    expect(box.state.messages.m1).toEqual(original)
    const restored = box.state.messages
    box.remove(summary.id)
    expect(box.state.messages.m1).toBeUndefined()
    expect(restored.m1).toEqual(original)
  })
  it('opens a warmed row before navigation and consumes that preload once', async () => {
    const box = fakeServer().mailbox('demo')
    await box.load('inbox')
    await box.prefetchThreads(['t1'])
    const get = vi.spyOn(box.api, 'get')
    const change = vi.fn()
    const unsubscribe = box.store.subscribe(change)
    box.openPrefetchedThread('t1')
    expect(box.state.messages.m1?.bodyText).toBeTruthy()
    expect(box.state.details.t1?.loading).toBe(false)
    await box.detail('t1')
    expect(change).toHaveBeenCalledTimes(1)
    expect(get).not.toHaveBeenCalled()
    await box.detail('t1')
    expect(get).toHaveBeenCalledTimes(1)
    unsubscribe()
  })
  it.each([false, true])('publishes the body and its ready status together (prefetched=%s)', async (prefetched) => {
    const box = fakeServer().mailbox('demo')
    await box.load('inbox')
    if (prefetched) await box.prefetchThreads(['t1'])
    const snapshots: { hasBody: boolean; loading?: boolean }[] = []
    const unsubscribe = box.store.subscribe((state) => {
      snapshots.push({ hasBody: !!state.messages.m1, loading: state.details.t1?.loading })
    })
    await box.detail('t1')
    unsubscribe()
    expect(snapshots).toEqual([
      ...(prefetched ? [] : [{ hasBody: false, loading: true }]),
      { hasBody: true, loading: false },
    ])
  })
  it('keeps only the cursor window warm without marking messages read', async () => {
    const b = fakeServer().mailbox('demo')
    await b.load('inbox')
    const details = new Map<string, import('@ultrahuman/core').Thread>()
    for (const id of ['t1', 't2', 't3']) {
      const path = endpoints.thread(b.id, id)
      details.set(path, await b.api.get(path))
    }
    const get = vi
      .spyOn(b.api, 'get')
      .mockImplementation(async (path) => details.get(path))
    expect(await b.prefetchThreads(['t1', 't2'])).toEqual(details.get(endpoints.thread(b.id, 't1')))
    expect(b.state.threads.t1?.messages).toBeUndefined()
    expect(b.state.threads.t1?.unreadCount).toBe(1)
    b.prefetchThreads(['t1', 't3'])
    expect(get).toHaveBeenCalledTimes(3)
    expect(get.mock.calls[1]![1]?.aborted).toBe(true)
    const result = await b.detail('t1')
    expect(result.messages?.[0]?.bodyText).toBeTruthy()
    expect(get).toHaveBeenCalledTimes(3)
    await b.detail('t2')
    expect(get).toHaveBeenCalledTimes(4)
  })
  it.each([
    { mode: 'first' as const, changed: false, evicts: false },
    { mode: 'first' as const, changed: true, evicts: true },
    { mode: 'refresh' as const, changed: false, evicts: true },
  ])(
    'handles overlapping $mode summaries (changed=$changed) during preload',
    async ({ mode, changed, evicts }) => {
      const box = fakeServer().mailbox('demo')
      await box.load('inbox')
      const summary = box.state.threads.t1!
      const get = vi.spyOn(box.api, 'get')
      box.prefetchThreads([summary.id])
      const signal = get.mock.calls[0]![1]!
      const row = changed
        ? { ...summary, meta: { ...summary.meta, isDone: true } }
        : summary
      get.mockResolvedValueOnce({ threads: [row] })
      await box.load('important', mode)
      expect(signal.aborted).toBe(evicts)
      expect(box.state.threads.t1?.messages).toBeUndefined()
    },
  )

  it('discards invalidated speculative bodies and retries failed preloads on open', async () => {
    const b = fakeServer().mailbox('demo')
    await b.load('inbox')
    const get = vi
      .spyOn(b.api, 'get')
      .mockRejectedValueOnce(new Error('offline'))
    b.prefetchThreads(['t1'])
    await Promise.resolve()
    await Promise.resolve()
    expect(b.state.details.t1).toBeUndefined()
    expect(b.state.error).toBeUndefined()
    await expect(b.detail('t1')).resolves.toMatchObject({ id: 't1' })
    const stale = await b.api.get<import('@ultrahuman/core').Thread>(
      endpoints.thread(b.id, 't2'),
    )
    get.mockResolvedValueOnce({ ...stale, subject: 'stale detail' })
    b.prefetchThreads(['t2'])
    b.invalidateDetail('t2')
    await Promise.resolve()
    expect((await b.detail('t2')).subject).toEqual(stale.subject)
  })
  it('keeps cached reader detail offline and offers one resource-specific retry online', async () => {
    const runtime = fakeServer()
    const box = runtime.mailbox('demo')
    const original = await box.detail('t1')
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const get = vi.spyOn(box.api, 'get').mockRejectedValue(new TypeError('Failed to fetch'))
    const refresh = () => runtime.refresh(box, ['t1'], [])
    refresh()
    await waitFor(() => expect(box.state.details.t1?.loading).toBe(false))
    expect(box.state.threads.t1?.messages).toEqual(original.messages)
    expect(box.state.error).toBeUndefined()
    expect(box.state.retryableErrors).toHaveLength(0)

    online.mockReturnValue(true)
    refresh()
    refresh()
    await waitFor(() => expect(box.state.retryableErrors).toHaveLength(1))
    const [notice] = box.state.retryableErrors
    expect(notice).toMatchObject({ message: 'Sorry! Something went wrong.', actionLabel: 'Try Again' })
    get.mockResolvedValue({ ...original, subject: 'Current subject' })
    notice!.retry()
    await waitFor(() => expect(box.state.threads.t1?.subject).toBe('Current subject'))
    expect(box.state.retryableErrors).toHaveLength(0)

    get.mockRejectedValueOnce(new ApiError(404, 'removed'))
    refresh()
    await waitFor(() => expect(box.state.threads.t1).toBeUndefined())
    expect(box.state.retryableErrors).toHaveLength(0)
  })
  it.each([
    { ids: ['t2'], kept: true },
    { ids: ['t1'], kept: false },
    { ids: undefined, kept: false },
  ])('reconciles prefetched bodies on refresh (ids=$ids, kept=$kept)', async ({ ids, kept }) => {
    const runtime = fakeServer()
    const box = runtime.mailbox('demo')
    await box.load('inbox')
    await box.prefetchThreads(['t1'])
    runtime.refresh(box, ids, ['inbox'])
    await waitFor(() => expect(box.list('inbox').pending).toBe(false))
    expect(box.hasPrefetchedThread('t1')).toBe(kept)
  })
  it('refreshes affected lists on server events', async () => {
    const r = fakeServer(),
      b = r.mailbox('demo'),
      stop = r.start(false)
    await b.load('inbox')
    await r.api.post(endpoints.modifiers(b.id), {
      type: 'trash',
      accountId: b.id,
      threadIds: ['t1'],
    })
    await waitFor(() => expect(b.list('inbox').ids).not.toContain('t1'))
    stop()
  })
})
it('round trips route parameters and returns from a thread through browser history', async () => {
  for (const path of [
    '/1/inbox',
    '/0/inbox/split/a%2Fb',
    '/2/list/label%3AWork',
    '/0/thread/aa',
    '/3/search?q=a%26b',
    '/1/calendar/day',
    '/settings/labels',
    '/compose/a%20b',
  ])
    expect(href(parseRoute(path))).toBe(path)
  history.replaceState({}, '', '/1/list/done')
  navigate({ kind: 'thread', accountIndex: 1, threadId: 'bb' })
  expect(history.state.background).toBe('/1/list/done')
  closeThread()
  await waitFor(() => expect(location.pathname).toBe('/1/list/done'))
})
it('reconnects, notifies consumers and stops retrying after disposal', () => {
  vi.useFakeTimers()
  const sockets: WebSocket[] = [],
    bus = new EventBus(),
    recover = vi.fn(),
    listener = vi.fn()
  bus.subscribe(listener)
  const stop = connect('https://mail.test', bus, recover, (url) => {
    expect(url).toBe('wss://mail.test/events')
    const s = { close: vi.fn() } as unknown as WebSocket
    sockets.push(s)
    return s
  })
  sockets[0]!.onopen!(new Event('open'))
  sockets[0]!.onclose!(new CloseEvent('close'))
  vi.advanceTimersByTime(500)
  sockets[1]!.onopen!(new Event('open'))
  expect(recover).toHaveBeenCalledOnce()
  sockets[1]!.onmessage!(
    new MessageEvent('message', {
      data: JSON.stringify({ type: 'accounts.changed' }),
    }),
  )
  expect(listener).toHaveBeenCalledWith({ type: 'accounts.changed' })
  stop()
  sockets[1]!.onclose!(new CloseEvent('close'))
  vi.advanceTimersByTime(60000)
  expect(sockets.length).toBe(2)
})
it('shares GET requests while allowing one consumer to cancel', async () => {
  let resolve!: (r: Response) => void
  const f = vi.fn(() => new Promise<Response>((r) => (resolve = r))),
    c = new Client('http://local', f),
    abort = new AbortController()
  const first = c.get('/test', abort.signal),
    other = c.get('/test')
  abort.abort()
  await expect(first).rejects.toBeDefined()
  resolve(Response.json(['ok']))
  expect(await other).toEqual(['ok'])
  expect(f).toHaveBeenCalledOnce()
})
it('shares a loaded label catalog with the reader, including an empty catalog, and follows server changes', async () => {
  const runtime = fakeServer()
  const box = runtime.mailbox('demo')
  const stop = runtime.start(false)
  const get = vi.spyOn(box.api, 'get')
  const wrapper = ({ children }: PropsWithChildren) => (
    <DataContext.Provider value={runtime}>{children}</DataContext.Provider>
  )
  try {
    get.mockResolvedValueOnce([])
    const list = renderHook(() => useLabels(box.id), { wrapper })
    const initial = list.result.current
    await waitFor(() => expect(list.result.current).not.toBe(initial))
    const reader = renderHook(() => useLabels(box.id), { wrapper })
    const reads = () => get.mock.calls.filter(([path]) => path === endpoints.labels(box.id))
    expect(reader.result.current).toBe(list.result.current)
    expect(reads()).toHaveLength(1)
    act(() => runtime.bus.emit({ type: 'labels.changed', accountId: box.id }))
    await waitFor(() => expect(reader.result.current.some(label => label.name === 'Work')).toBe(true))
    expect(list.result.current).toBe(reader.result.current)
    expect(reads()).toHaveLength(2)
  } finally {
    stop()
  }
})
it('keeps a newer label refresh when the first read finishes late and retries after failure', async () => {
  const box = fakeServer().mailbox('demo')
  const get = vi.spyOn(box.api, 'get')
  get.mockRejectedValueOnce(new Error('offline'))
  await expect(box.loadLabels()).rejects.toThrow('offline')
  let finish!: (labels: []) => void
  get.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  const initial = box.loadLabels()
  await box.refreshLabels()
  const fresh = box.state.labels
  expect(fresh.length).toBeGreaterThan(0)
  finish([])
  await initial
  expect(box.state.labels).toBe(fresh)
  await box.loadLabels()
  expect(get).toHaveBeenCalledTimes(3)
})
it('renders a list, opens a thread, fetches its body and autosaves a draft on unmount', async () => {
  const r = fakeServer(),
    b = r.mailbox('demo')
  const wrapper = ({ children }: PropsWithChildren) => (
    <DataContext.Provider value={r}>
      <AccountContext.Provider value={b.id}>{children}</AccountContext.Provider>
    </DataContext.Provider>
  )
  const list = renderHook(() => useList(b.id, 'inbox'), { wrapper })
  await waitFor(() => expect(list.result.current.loaded).toBe(true))
  const t = renderHook(() => useThread(b.id, 't1', false), { wrapper })
  await waitFor(() => expect(t.result.current?.messages).toHaveLength(1))
  const body = renderHook(() => useMessageBody('m1'), { wrapper })
  await waitFor(() => expect(body.result.current?.bodyText).toContain('Alex'))
  const d = renderHook(() => useDraft('new'), { wrapper })
  act(() =>
    d.result.current.save({
      id: 'new',
      accountId: b.id,
      kind: 'new',
      from: { email: 'alex@example.com' },
      to: [],
      cc: [],
      bcc: [],
      attachments: [],
      subject: 'Coffee',
      bodyHtml: 'Hello',
      updatedAt: 0,
    }),
  )
  d.unmount()
  await waitFor(async () =>
    expect(await b.api.get(endpoints.drafts(b.id))).toMatchObject([
      { subject: 'Coffee' },
    ]),
  )
})
it('keeps a local rollback baseline across a projected server page and a late WS rejection', async () => {
  const r = fakeServer(),
    b = r.mailbox('demo')
  await b.load('inbox')
  const stop = r.start(false),
    post = vi.spyOn(b.api, 'post').mockResolvedValue({ id: 'job-1' })
  const m = { type: 'trash' as const, accountId: b.id, threadIds: ['t1', 't2'] }
  const ticket = r.modifiers.dispatchModifier(m)
  r.bus.emit({ type: 'modifier.status', id: 'job-1', status: 'inflight' })
  await ticket.submitted
  expect(b.state.queue['job-1']?.status).toBe('inflight')
  expect(post).toHaveBeenCalledTimes(1)
  b.ingest([b.state.threads.t1!])
  r.bus.emit({
    type: 'modifier.status',
    id: 'job-1',
    status: 'failed',
    error: 'Permission denied',
  })
  expect(b.state.threads.t1?.isInInbox).toBe(true)
  expect(b.state.threads.t2?.isInTrash).toBe(false)
  expect(b.state.error).toBeUndefined()
  const [failure] = b.state.retryableErrors
  expect(failure).toMatchObject({
    message: 'Sorry! Something went wrong.',
    actionLabel: 'Try Again',
  })
  expect(ticket.canUndo).toBe(false)
  failure!.retry()
  expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
  expect(b.state.threads.t1?.isInTrash).toBe(true)
  expect(b.state.threads.t2?.isInTrash).toBe(true)
  stop()
})
it('retries transient reads and sends a failed mutation once', async () => {
  const f = vi
    .fn()
    .mockResolvedValueOnce(new Response('busy', { status: 503 }))
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValue(new Response('busy', { status: 503 }))
  const c = new Client('http://local', f)
  expect(await c.get('/read')).toEqual({ ok: true })
  await expect(c.post('/write', {})).rejects.toMatchObject({ status: 503 })
  expect(f).toHaveBeenCalledTimes(3)
})

it('keeps detail errors scoped to each reader of the coalesced request', async () => {
  const runtime = fakeServer()
  function wrapper({ children }: PropsWithChildren) {
    return (
      <DataContext.Provider value={runtime}>{children}</DataContext.Provider>
    )
  }
  const detail = renderHook(
    () => ({
      missing: useThread('demo', 'not-present', false, true),
      second: useThread('demo', 'not-present', false, true),
      present: useThread('demo', 't1', false, true),
    }),
    { wrapper },
  )
  await waitFor(() =>
    expect(detail.result.current.missing.error?.status).toBe(404),
  )
  expect(detail.result.current.second.error?.status).toBe(404)
  expect(detail.result.current.present).toMatchObject({
    loading: false,
    thread: { id: 't1' },
  })
})

it('publishes partial search state and replaces preview rows with the merged page', async () => {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo')
  await box.load('inbox')
  const threads = Object.values(box.state.threads).slice(0, 2)
  let finish!: () => void
  const pause = new Promise<void>((resolve) => {
    finish = resolve
  })
  vi.spyOn(box.api, 'searchPage').mockImplementation(async (path, preview) => {
    expect(path).toContain('remote=1')
    const page = { accountId: 'demo', listId: 'search:race' as const, threads }
    preview({
      ...page,
      threads: threads.slice(0, 1),
      partial: true,
      partialReason: 'pending',
    })
    await pause
    return page
  })
  const request = box.load('search:race')
  expect(box.list('search:race')).toMatchObject({
    loaded: true,
    partialReason: 'pending',
    ids: [threads[0]!.id],
  })
  finish()
  await request
  expect(box.list('search:race')).toMatchObject({
    partial: false,
    ids: threads.map((t) => t.id),
  })
})

it('reconciles offline history on reconnect without losing a newer local commit', async () => {
  const { HistorySync } = await import('./history')
  const { preferences } = await import('./preferences')
  const entry = {
    value: 'coffee',
    type: 'query' as const,
    timestamp: '2026-01-01T00:00:00.000Z',
  }
  preferences.setState({ searchHistory: { a: [entry] } })
  let online = false
  const client = new Client('http://local', async (_url, init) => {
    if (!online) throw new Error('offline')
    return Response.json(init?.method === 'POST' ? [entry] : [])
  })
  const sync = new HistorySync(client)
  try {
    const post = vi.spyOn(client, 'post')
    sync.refresh('a')
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(preferences.getState().searchHistory.a).toEqual([entry])
    online = true
    sync.refresh('a')
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/api/a/search/history', entry),
    )
  } finally {
    sync.stop()
  }
})

it('hydrates versioned mailbox settings and rejects a stale update', async () => {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo')
  await box.settings()
  const revision = box.state.settingsRevision!
  await box.updateSettings({ theme: 'origin-auto', toggles: { hints: true } })
  expect(box.state.settings).toMatchObject({
    theme: 'origin-auto',
    toggles: { hints: true },
  })
  expect(box.state.settingsRevision).toBe(revision + 1)
  await expect(
    box.updateSettings({ theme: 'dark' }, revision),
  ).rejects.toMatchObject({ status: 409 })
  expect(box.state.settings?.theme).toBe('origin-auto')
})

it('loads an exact contact profile and pages its recent threads independently of search', async () => {
  const runtime = fakeServer()
  const wrapper = ({ children }: PropsWithChildren) => (
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">{children}</AccountContext.Provider>
    </DataContext.Provider>
  )
  const profile = renderHook(({ email }) => useContactProfile(email), {
    wrapper,
    initialProps: { email: 'mina.patel@example.org' },
  })
  await waitFor(() =>
    expect(profile.result.current.recentThreads).toHaveLength(5),
  )
  expect(profile.result.current.profile?.insights.threadCount).toBe(10)
  await act(async () => profile.result.current.loadMore())
  await waitFor(() =>
    expect(profile.result.current.recentThreads).toHaveLength(10),
  )
  profile.rerender({ email: 'unknown@example.org' })
  await waitFor(() => expect(profile.result.current.loading).toBe(false))
  expect(profile.result.current.contact).toBeUndefined()
  expect(profile.result.current.recentThreads).toHaveLength(0)
})

it('keeps preview rows on a failed search and clears the failure after retry', async () => {
  const box = fakeServer().mailbox('demo')
  await box.load('inbox')
  const threads = Object.values(box.state.threads).slice(0, 1)
  const listId = 'search:unavailable'
  const page = { accountId: 'demo', listId, threads } as const
  const search = vi.spyOn(box.api, 'searchPage')
  search.mockImplementationOnce(async (_path, preview) => {
    preview({ ...page, partial: true, partialReason: 'pending' })
    throw new TypeError('Failed to fetch')
  })
  await box.load(listId)
  expect(box.list(listId)).toMatchObject({
    ids: [threads[0]!.id],
    partialReason: 'failed',
    loaded: true,
    error: 'Sorry! Something went wrong.',
    pending: false,
  })
  search.mockResolvedValueOnce({
    ...page,
    partial: true,
    partialReason: 'failed',
  })
  // A new subscriber must still request the first complete page.
  await box.load(listId, 'first')
  expect(search).toHaveBeenCalledTimes(2)
  expect(box.list(listId).error).toBe('Sorry! Something went wrong.')
  search.mockResolvedValueOnce(page)
  await box.load(listId, 'refresh')
  expect(box.list(listId)).toMatchObject({
    ids: [threads[0]!.id],
    error: undefined,
    partial: false,
  })
})

it('remembers a failed next page without losing the cursor or existing rows', async () => {
  const box = fakeServer().mailbox('demo')
  await box.load('inbox')
  const { ids, cursor } = box.list('inbox')
  vi.spyOn(box.api, 'get').mockRejectedValueOnce(new Error('transport detail'))
  await box.load('inbox', 'more')
  expect(box.list('inbox')).toMatchObject({
    ids,
    cursor,
    retryMore: true,
    error: 'Sorry! Something went wrong.',
  })
  await box.load('inbox', 'more')
  expect(box.list('inbox').ids.slice(0, ids.length)).toEqual(ids)
  expect(box.list('inbox').ids.length).toBeGreaterThan(ids.length)
  expect(box.list('inbox').error).toBeUndefined()
})
