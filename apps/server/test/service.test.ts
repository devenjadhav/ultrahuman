import { once } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { simpleParser } from 'mailparser';
import { service } from '../src/app.js';
import { historyIds, Gmail } from '../src/gmail.js';
import { mime, normalize } from '../src/mime.js';
import {
  Fault,
  type Account,
  type Draft,
  type MailProvider,
  type Message,
  type Modifier,
  type SplitInbox,
} from '../src/types.js';

const account: Account = {
  id: 'test',
  email: 'me@example.org',
  displayName: 'Me',
  provider: 'gmail',
  position: 0,
  aliases: [],
  createdAt: 1,
};
const a = account.id;
const msg = (id: string, labels = ['INBOX', 'UNREAD'], time = 5, thread = id) =>
  normalize(
    a,
    {
      id,
      threadId: thread,
      internalDate: String(time),
      labelIds: labels,
      snippet: 'Notes from the running club',
      payload: {
        headers: [
          { name: 'Subject', value: 'Race schedule' },
          { name: 'From', value: 'Ada <ada@example.org>' },
          { name: 'To', value: 'Me <me@example.org>' },
          { name: 'Message-ID', value: '<original@example.org>' },
        ],
      },
    },
    () => {},
  );
const draft: Draft = {
  id: 'compose',
  accountId: a,
  kind: 'new',
  from: { email: account.email },
  to: [{ email: 'ada@example.org' }],
  cc: [],
  bcc: [{ email: 'private@example.org' }],
  bodyHtml: '<b>Hello</b>',
  subject: 'Résumé',
  attachments: [],
  updatedAt: 100,
};
let dir: string,
  svc: ReturnType<typeof service>,
  remote: Map<string, Message[]>;
const replay = vi.fn<MailProvider['replay']>();
const history = vi.fn<MailProvider['history']>();
const list = vi.fn<MailProvider['list']>();
let provider: MailProvider;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'uh-test-'));
  remote = new Map();
  replay.mockReset().mockResolvedValue({});
  history.mockReset().mockResolvedValue({ ids: [], historyId: '20' });
  list.mockReset().mockResolvedValue({ ids: [] });
  provider = {
    replay,
    list,
    history,
    profile: async () => '10',
    threads: async (ids) =>
      new Map([...remote].filter(([id]) => ids.includes(id))),
    labels: async () => [],
    contacts: async function* () {
      yield { email: 'person@example.org', name: 'Person' };
    },
    download: async () => {},
  };
  svc = service(dir, 7777, () => provider);
  svc.store.put('accounts', '', a, account);
});
afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await svc.app.close();
  rmSync(dir, { recursive: true, force: true });
});
const enqueue = (m: Modifier) => svc.engine.enqueue(m).id;
const ids = (list: Parameters<typeof svc.store.page>[1]) =>
  svc.store.page(a, list).threads.map((t) => t.id);
it('projects every system list, account-scoped labels, splits and keyset cursors', () => {
  const splits: SplitInbox[] = [
    {
      id: 'team',
      accountId: a,
      position: 1,
      name: 'Team',
      hideWhenEmpty: true,
      rule: {
        kind: 'and',
        rules: [
          { kind: 'from', addresses: [], domains: ['example.org'] },
          { kind: 'not', rule: { kind: 'label', labelIds: ['Muted'] } },
          {
            kind: 'or',
            rules: [
              { kind: 'query', query: 'subject:race from:ada' },
              { kind: 'important' },
            ],
          },
        ],
      },
    },
    {
      id: 'remainder',
      accountId: a,
      position: 2,
      name: 'Other',
      hideWhenEmpty: false,
      rule: { kind: 'other' },
    },
  ];
  for (const split of splits) svc.store.put('splits', a, split.id, split);
  for (const [id, labels] of Object.entries({
    a: ['INBOX', 'IMPORTANT', 'UNREAD', 'STARRED', 'Label_1'],
    b: ['INBOX', 'Muted'],
    c: ['SENT'],
    d: ['DRAFT'],
    e: ['SPAM'],
    f: ['TRASH'],
  }))
    svc.store.update(a, id, [msg(id, labels)]);
  expect(ids('inbox')).toEqual(['b', 'a']);
  expect(ids('important')).toEqual(['a']);
  expect(ids('other')).toEqual(['b']);
  expect(ids('label:Label_1')).toEqual(['a']);
  expect(ids('split:team')).toEqual(['a']);
  expect(ids('split:remainder')).toEqual(['b']);
  expect(ids('sent')).toEqual(['c']);
  expect(ids('done')).toEqual(['d', 'c']);
  expect(ids('trash')).toEqual(['f']);
  expect(ids('spam')).toEqual(['e']);
  expect(ids('starred')).toEqual(['a']);
  expect(ids('drafts')).toEqual(['d']);
  expect(ids('all')).toHaveLength(4);
  const page = svc.store.page(a, 'inbox', undefined, 1);
  expect(page.unreadCount).toBe(1);
  expect(svc.store.page(a, 'inbox', page.nextCursor!, 1).threads[0]?.id).toBe(
    'a',
  );
  expect(() => svc.store.page(a, 'sent', page.nextCursor!)).toThrow();
});
it('opens a cached projection during sync while hydration and draft import wait', async () => {
  await svc.engine.syncPage(a);
  const body = { ...msg('cached'), bodyText: 'Cached body' };
  remote.set(body.id, [body]);
  svc.store.update(a, body.id, [msg(body.id)]);
  enqueue({ type: 'star', accountId: a, threadIds: [body.id], starred: true });
  const expected = await svc.engine.open(a, body.id);
  expect(expected.messages?.[0]?.isStarred).toBe(true);
  svc.store.update(a, 'partial', [msg('partial')]);
  remote.set('partial', [{ ...msg('partial'), bodyText: 'Downloaded' }]);
  svc.store.update(a, 'unlinked', [msg('unlinked', ['DRAFT'])], true);
  provider.draftId = vi.fn(async () => 'provider-draft');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let entered!: () => void;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  history.mockImplementationOnce(async () => {
    entered();
    await gate;
    return { ids: [], historyId: '20' };
  });
  const sync = svc.engine.syncPage(a);
  await started;
  let finished = 0;
  const waiting = Promise.all(['partial', 'unlinked'].map((id) =>
    svc.engine.open(a, id).then((thread) => { finished++; return thread; }),
  ));
  try {
    const start = performance.now();
    const actual = await Promise.race([
      svc.engine.open(a, body.id),
      new Promise((resolve) => setTimeout(resolve, 100)),
    ]);
    expect(performance.now() - start).toBeLessThan(100);
    expect(actual).toEqual(expected);
    expect(finished).toBe(0);
    expect(provider.draftId).not.toHaveBeenCalled();
  } finally {
    release();
    await sync;
    const [hydrated] = await waiting;
    expect(hydrated?.messages?.[0]?.bodyText).toBe('Downloaded');
    expect(svc.store.hasDraftLink(a, 'unlinked')).toBe(true);
  }
});
it('indexes metadata and cached bodies with porter stemming, edits and removal', () => {
  svc.store.update(
    a,
    'one',
    [{ ...msg('one'), bodyText: 'Surveying forests' }],
    true,
  );
  expect(ids('search:subject:race from:ada forest')).toEqual(['one']);
  svc.store.update(a, 'copy', [
    {
      ...msg('copy', ['SENT']),
      from: draft.from,
      cc: [{ email: 'copied@example.org' }],
    },
  ]);
  const copy = svc.store.page(
    a,
    'search:(to:copied@example.org OR from:eve@example.org)',
  );
  expect(copy.threads.map((t) => t.id)).toEqual(['copy']);
  expect(
    copy.matches?.copy?.cc?.some((r) => r.matched && r.text.includes('copied')),
  ).toBe(true);
  svc.store.update(a, 'one', [msg('one', ['SENT'])]);
  expect(ids('search:forests')).toEqual(['one']);
  expect(ids('search:from:ada@example.org OR to:anyone@example.org')).toEqual([
    'one',
  ]);
  expect(ids('search:from:ghost@example.org OR is:unread')).toEqual([]);
  svc.store.update(a, 'one', []);
  expect(ids('search:forest')).toEqual([]);
});
it('rolls back a permanent provider rejection without clobbering later edits or provider deltas', async () => {
  const m = msg('thread');
  svc.store.update(a, m.id, [m]);
  const j = enqueue({
    type: 'markRead',
    accountId: a,
    threadIds: [m.id],
    read: true,
  });
  enqueue({ type: 'star', accountId: a, threadIds: [m.id], starred: true });
  svc.store.update(a, m.id, [{ ...m, subject: 'New subject' }]);
  expect(svc.store.page(a, 'inbox').unreadCount).toBe(0);
  replay.mockRejectedValueOnce(new Fault(400, 'Invalid label'));
  await svc.engine.replayOne(a);
  expect(svc.engine.getJob(j).status).toBe('failed');
  expect(svc.store.page(a, 'inbox').unreadCount).toBe(1);
  expect(ids('starred')).toContain(m.id);
  await svc.engine.replayOne(a);
  expect(svc.store.messages(a, m.id)[0]?.isStarred).toBe(true);
});
it('checkpoints successful targets on partial replay, supports pending cancellation', async () => {
  for (const id of ['x', 'y']) svc.store.update(a, id, [msg(id)]);
  replay
    .mockResolvedValueOnce({})
    .mockRejectedValueOnce(new Fault(403, 'Denied'));
  enqueue({ type: 'trash', accountId: a, threadIds: ['x', 'y'] });
  await svc.engine.replayOne(a);
  expect(ids('trash')).toEqual(['x']);
  expect(ids('inbox')).toEqual(['y']);
  const j = enqueue({ type: 'deleteForever', accountId: a, threadIds: ['y'] });
  expect(ids('inbox')).toEqual([]);
  svc.engine.cancel(j);
  expect(ids('inbox')).toEqual(['y']);
});
it('coalesces adjacent draft edits, retries rate limits, preserves provider ids', async () => {
  vi.useFakeTimers();
  const j = enqueue({ type: 'saveDraft', accountId: a, draft });
  const k = enqueue({
    type: 'saveDraft',
    accountId: a,
    draft: { ...draft, subject: 'Edited' },
  });
  expect(svc.engine.getJob(j).status).toBe('done');
  replay
    .mockRejectedValueOnce(new Fault(429, 'Quota'))
    .mockResolvedValueOnce({ providerDraftId: 'gmail-id' });
  await svc.engine.replayOne(a);
  expect(svc.engine.getJob(k).status).toBe('pending');
  vi.advanceTimersByTime(5000);
  await svc.engine.replayOne(a);
  expect(svc.store.get<Draft>('drafts', a, draft.id)?.providerDraftId).toBe(
    'gmail-id',
  );
});
it('resumes backfill, applies history changes including deletes, and sweeps on expired history', async () => {
  remote.set('x', [msg('x')]);
  remote.set('y', [msg('y')]);
  list
    .mockResolvedValueOnce({ ids: ['x'], next: 'p2' })
    .mockResolvedValueOnce({ ids: ['y'] });
  expect(await svc.engine.syncPage(a)).toBe(true);
  expect(ids('inbox')).toEqual(['x']);
  await svc.engine.syncPage(a);
  expect(list).toHaveBeenLastCalledWith('p2');
  remote.delete('x');
  remote.set('y', [msg('y', ['TRASH'])]);
  history
    .mockResolvedValueOnce({ ids: ['x', 'y'], historyId: '19', next: 'h2' })
    .mockResolvedValueOnce({ ids: [], historyId: '20' });
  await svc.engine.syncPage(a);
  await svc.engine.syncPage(a);
  expect(history).toHaveBeenLastCalledWith('10', 'h2');
  expect(ids('all')).toEqual([]);
  expect(ids('trash')).toEqual(['y']);
  history.mockRejectedValueOnce(new Fault(404, 'expired'));
  await svc.engine.syncPage(a);
  expect(history).toHaveBeenLastCalledWith('20', undefined);
  await svc.engine.syncPage(a);
  expect(ids('trash')).toEqual([]);
  expect(
    historyIds([
      {
        messagesAdded: [{ message: { threadId: 'x' } }],
        messagesDeleted: [{ message: { threadId: 'y' } }],
        labelsAdded: [{ message: { threadId: 'x' } }],
      },
    ]),
  ).toEqual(['x', 'y']);
});
it('wakes snoozes, fires reminders once, cancels on reply and dispatches scheduled drafts once', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(10000);
  svc.store.update(a, 'x', [msg('x', ['INBOX'])]);
  enqueue({ type: 'snooze', accountId: a, threadIds: ['x'], until: 11000 });
  await svc.engine.replayOne(a);
  enqueue({
    type: 'remind',
    accountId: a,
    threadIds: ['x'],
    at: 11000,
    onlyIfNoReply: true,
  });
  await svc.engine.replayOne(a);
  enqueue({
    type: 'saveDraft',
    accountId: a,
    draft: { ...draft, scheduledSendAt: 11000 },
  });
  await svc.engine.replayOne(a);
  expect(ids('snoozed')).toEqual(['x']);
  expect(ids('scheduled')).toEqual(['draft:compose']);
  expect(ids('reminders')).toEqual([]);
  const emit = vi.spyOn(svc.engine, 'emit');
  vi.advanceTimersByTime(1500);
  svc.engine.schedule(a);
  svc.engine.schedule(a);
  expect(ids('snoozed')).toEqual([]);
  expect(svc.store.page(a, 'inbox').unreadCount).toBe(1);
  expect(ids('reminders')).toEqual(['x']);
  expect(
    emit.mock.calls.filter(([e]) => e.type === 'notification'),
  ).toHaveLength(1);
  while (await svc.engine.replayOne(a)) {}
  expect(
    replay.mock.calls.filter(([m]) => m.type === 'sendDraft'),
  ).toHaveLength(1);
  expect(ids('scheduled')).toEqual([]);
  svc.store.update(a, 'x', [msg('x'), msg('reply', [], 11500, 'x')]);
  expect(ids('reminders')).toEqual([]);
});
it('ranks sent contacts above equally recent senders and does not double count sync', async () => {
  const now = Date.now(),
    received = msg('r', [], now);
  svc.store.update(a, 'r', [received]);
  svc.store.update(a, 'r', [received]);
  svc.store.update(a, 's', [
    { ...msg('s', ['SENT'], now), to: [{ email: 'bea@example.com' }] },
  ]);
  svc.store.update(a, 'bot', [
    {
      ...received,
      id: 'bot',
      threadId: 'bot',
      from: { email: 'no-reply@example.com' },
    },
  ]);
  await svc.engine.importContacts(a);
  const cs = svc.store.contacts(a, '');
  expect(cs[0]?.email).toBe('bea@example.com');
  expect(cs.at(-1)?.likelyNonPerson).toBe(true);
  expect(svc.store.contacts(a, 'ada')[0]?.receivedCount).toBe(1);
  expect(svc.store.contacts(a, 'person')).toHaveLength(1);
});
it('round trips MIME threading, Bcc and inline attachment bytes', async () => {
  const path = join(dir, 'image');
  writeFileSync(path, 'image bytes');
  const raw = await mime(
    {
      ...draft,
      attachments: [
        {
          id: 'pic',
          messageId: 'm',
          filename: 'pic.png',
          mimeType: 'image/png',
          size: 11,
          isInline: true,
          contentId: 'pic1',
        },
      ],
    },
    {
      key: 'unique',
      parent: msg('x'),
      attachment: async () => path,
    },
  );
  const mail = await simpleParser(Buffer.from(raw, 'base64url'));
  expect(mail.subject).toBe(draft.subject);
  expect(mail.inReplyTo).toBe('<original@example.org>');
  expect(mail.references).toContain('original@example.org');
  expect(mail.bcc).toBeTruthy();
  expect(mail.attachments[0]?.cid).toBe('pic1');
  expect(mail.attachments[0]?.content.toString()).toBe('image bytes');
});
it('uses Gmail multipart metadata reads and streams base64url attachment chunks', async () => {
  const server = new Gmail(account, async () => 'mock', dir),
    payload = Buffer.from([1, 2, 3, 4, 5, 6, 255, 255]);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      expect(init.headers).toHaveProperty('Authorization', 'Bearer mock');
      if (url.endsWith('/batch/gmail/v1')) {
        expect(init.body).toContain('format=metadata');
        return new Response(
          ['x', 'y']
            .map(
              (id) =>
                '--test\r\nContent-Type: application/http\r\n\r\nHTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n' +
                JSON.stringify({
                  id,
                  messages: [{ id, threadId: id, internalDate: '5' }],
                }) +
                '\r\n',
            )
            .join('') + '--test--',
          { headers: { 'content-type': 'multipart/mixed; boundary=test' } },
        );
      }
      return new Response(
        new ReadableStream({
          start(c) {
            for (const char of JSON.stringify({
              size: 8,
              data: payload.toString('base64url'),
            }))
              c.enqueue(Buffer.from(char));
            c.close();
          },
        }),
      );
    }),
  );
  expect([...(await server.threads(['x', 'y'])).keys()]).toEqual(['x', 'y']);
  const file = join(dir, 'output');
  await server.download('x', 'attachment', file);
  expect(readFileSync(file)).toEqual(payload);
});
it('serves the core HTTP contract, validates accounts and blocks cross-origin access', async () => {
  const inject = svc.app.inject.bind(svc.app);
  expect((await inject('/api/health')).json()).toEqual({ ok: true });
  expect((await inject('/api/accounts')).json()).toEqual([account]);
  expect((await inject('/api/missing/drafts')).statusCode).toBe(404);
  expect(
    (
      await inject({
        url: '/api/accounts',
        headers: { origin: 'https://outside.example' },
      })
    ).statusCode,
  ).toBe(403);
  expect(
    (
      await inject({
        method: 'POST',
        url: '/api/test/drafts',
        payload: { ...draft, accountId: 'elsewhere' },
      })
    ).statusCode,
  ).toBe(400);
  expect(
    (
      await inject({ method: 'POST', url: '/api/test/drafts', payload: draft })
    ).json(),
  ).toHaveProperty('id');
  expect(
    (await inject('/api/test/lists/drafts')).json().threads[0].subject,
  ).toBe(draft.subject);
});
it('paginates a merged Gmail search and falls back to disk offline', async () => {
  remote.set('p1', [msg('p1', [], 30)]);
  remote.set('p2', [msg('p2', [], 5)]);
  svc.store.update(a, 'local', [
    { ...msg('local', [], 10), subject: 'needle' },
  ]);
  list
    .mockResolvedValueOnce({ ids: ['p1'], next: 'next' })
    .mockResolvedValueOnce({ ids: ['p2'] });
  const page = await svc.engine.search(a, 'needle', undefined, 1);
  expect(page.threads[0]?.id).toBe('p1');
  const next = await svc.engine.search(a, 'needle', page.nextCursor!, 1);
  expect(next.threads[0]?.id).toBe('local');
  const last = await svc.engine.search(a, 'needle', next.nextCursor!, 1);
  expect(last.threads[0]?.id).toBe('p2');
  list.mockRejectedValueOnce(new Error('offline'));
  expect(
    await svc.engine.search(a, 'subject:needle', undefined, 5),
  ).toMatchObject({ partial: true, threads: [{ id: 'local' }] });
});
it('recovers the inflight queue after restart and preserves complete request ids', async () => {
  for (const id of ['x', 'y']) svc.store.update(a, id, [msg(id)]);
  const m: Modifier = { type: 'trash', accountId: a, threadIds: ['x', 'y'] };
  const id = enqueue(m),
    j = svc.store.job(id)!;
  j.status = 'inflight';
  svc.store.write(j);
  expect(() => service(dir, 7778, () => provider)).toThrow(
    'Data directory in use',
  );
  await svc.app.close();
  svc = service(dir, 7777, () => provider);
  expect(svc.engine.getJob(id).status).toBe('pending');
  await svc.engine.replayOne(a);
  expect(svc.engine.getJob(id)).toMatchObject({ modifier: m, status: 'done' });
});
it('reconciles the synthetic draft and provider message into one thread', async () => {
  replay.mockResolvedValueOnce({
    providerDraftId: 'd1',
    message: { id: 'remote', threadId: 'provider-thread' },
  });
  enqueue({ type: 'saveDraft', accountId: a, draft });
  await svc.engine.replayOne(a);
  svc.store.update(a, 'provider-thread', [
    msg('remote', ['DRAFT'], 100, 'provider-thread'),
  ]);
  expect(ids('drafts')).toEqual(['provider-thread']);
  expect(svc.store.page(a, 'drafts').threads[0]?.messageCount).toBe(1);
  enqueue({ type: 'discardDraft', accountId: a, draftId: draft.id });
  expect(ids('drafts')).toEqual([]);
  await svc.engine.replayOne(a);
  expect(ids('drafts')).toEqual([]);
});
it('consumes OAuth state once, verifies PKCE, writes 0600 tokens and shares refreshes', async () => {
  const { createHash } = await import('node:crypto');
  const { statSync } = await import('node:fs');
  vi.stubEnv('GOOGLE_CLIENT_ID', 'client');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
  try {
    const url = new URL(svc.auth.start().url),
      state = url.searchParams.get('state')!;
    const fetcher = vi.fn(async (urlStr: string, init: RequestInit) => {
      if (urlStr.endsWith('/userinfo'))
        return Response.json({
          email: 'second@example.org',
          name: 'Second',
          verified_email: true,
        });
      const body = init.body as URLSearchParams;
      if (body.has('code_verifier'))
        expect(
          createHash('sha256')
            .update(body.get('code_verifier')!)
            .digest('base64url'),
        ).toBe(url.searchParams.get('code_challenge'));
      return Response.json({
        access_token: 'token',
        expires_in: 3600,
        refresh_token: 'refresh',
      });
    });
    vi.stubGlobal('fetch', fetcher);
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://127.0.0.1:7777/oauth2/callback',
    );
    const acct = await svc.auth.callback(state, 'auth-code');
    expect(acct.id).not.toBe(a);
    expect(acct.position).toBe(1);
    expect(statSync(join(dir, 'tokens', acct.id + '.json')).mode & 0o777).toBe(
      0o600,
    );
    await expect(svc.auth.callback(state, 'auth-code')).rejects.toThrow(
      'Invalid',
    );
    await Promise.all([
      svc.auth.token(acct.id, true),
      svc.auth.token(acct.id, true),
    ]);
    expect(fetcher).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllEnvs();
  }
});
it('publishes committed thread changes over the loopback WebSocket', async () => {
  const { WebSocket } = await import('ws');
  const url = await svc.app.listen({ host: '127.0.0.1', port: 0 });
  const ws = new WebSocket(url.replace('http:', 'ws:') + '/events', {
    origin: 'http://localhost:5173',
  });
  try {
    await once(ws, 'open');
    const message = once(ws, 'message');
    svc.store.update(a, 'w', [msg('w')]);
    enqueue({ type: 'star', accountId: a, threadIds: ['w'], starred: true });
    expect(JSON.parse(String((await message)[0]))).toMatchObject({
      type: 'threads.changed',
      accountId: a,
      threadIds: ['w'],
    });
  } finally {
    ws.terminate();
  }
});

const threadId = 'draft:' + draft.id;
const sharePath = (accountId = a, thread = threadId) =>
  ['users', accountId, 'threads', thread, 'messages', draft.id]
    .map(encodeURIComponent)
    .join('/');
const participants = [{ email: 'ada@example.org', name: 'Ada' }];
const shareBody = { path: sharePath(), name: 'Me', add: participants };
const postShare = (verb: 'share' | 'unshare', payload: object, owner = a) =>
  svc.app.inject({
    method: 'POST',
    url: '/api/' + owner + '/drafts/' + verb,
    payload,
  });
const readMeta = async (id: string) =>
  (
    await svc.app.inject({ url: '/api/test/threads/' + encodeURIComponent(id) })
  ).json().meta;

it('persists draft sharing across restart and publishes share and unshare commits', async () => {
  enqueue({ type: 'saveDraft', accountId: a, draft });
  const { WebSocket } = await import('ws');
  const listen = await svc.app.listen({ host: '127.0.0.1', port: 0 });
  const ws = new WebSocket(listen.replace('http:', 'ws:') + '/events');
  const event = {
    type: 'threads.changed',
    accountId: a,
    threadIds: [threadId],
  };
  try {
    await once(ws, 'open');
    const shared = once(ws, 'message');
    const response = await postShare('share', shareBody);
    expect(response.statusCode).toBe(200);
    const { link, container } = response.json();
    expect(link).toMatch(
      /^http:\/\/127\.0\.0\.1:5173\/teams\/test\/containers\/cont_/,
    );
    expect(container).toEqual({
      status: 'team-shared',
      draftId: draft.id,
      name: 'Me',
      link,
      participants,
      sharedAt: expect.any(Number),
    });
    expect(JSON.parse(String((await shared)[0]))).toEqual(event);
    expect(await readMeta(threadId)).toMatchObject({
      sharedDraft: true,
      draftShares: [container],
    });
    const conflict = await postShare('share', shareBody);
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json()).toEqual({
      error: 'Conversation is already shared',
    });
    const stopped = once(ws, 'message');
    const unshared = await postShare('unshare', { path: shareBody.path });
    const privateState = {
      draftId: draft.id,
      status: 'private',
      participants: [],
      link: null,
      sharedAt: null,
    };
    expect(unshared.json()).toEqual({ link: null, container: privateState });
    expect(JSON.parse(String((await stopped)[0]))).toEqual(event);
    expect(await readMeta(threadId)).toMatchObject({
      sharedDraft: false,
      draftShares: [privateState],
    });
    const again = (await postShare('share', shareBody)).json();
    expect(again.link).not.toBe(link);
    ws.terminate();
    await svc.app.close();
    svc = service(dir, 18772, () => provider);
    expect(await readMeta(threadId)).toMatchObject({
      sharedDraft: true,
      draftShares: [again.container],
    });
  } finally {
    ws.terminate();
  }
});

it('checks account, conversation and draft ownership and validates encoded paths and participants', async () => {
  svc.store.put('accounts', '', 'other', { ...account, id: 'other' });
  enqueue({ type: 'saveDraft', accountId: a, draft });
  for (const action of ['share', 'unshare'] as const) {
    expect((await postShare(action, shareBody, 'other')).statusCode).toBe(404);
    expect(
      (await postShare(action, { ...shareBody, path: sharePath('other') }))
        .statusCode,
    ).toBe(404);
    expect(
      (
        await postShare(
          action,
          { ...shareBody, path: sharePath('other') },
          'other',
        )
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await postShare(action, {
          ...shareBody,
          path: sharePath(a, 'wrong-thread'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await postShare(action, {
          ...shareBody,
          path: 'users/%/threads/t/messages/d',
        })
      ).statusCode,
    ).toBe(400);
  }
  expect(
    (await postShare('share', { ...shareBody, add: [{ email: 'bad' }] }))
      .statusCode,
  ).toBe(400);
  expect((await readMeta(threadId)).sharedDraft).toBe(false);
});

it('reserves the conversation ACL while an optimistic discard can still roll back', async () => {
  const thread = 'reply-thread';
  for (const id of [draft.id, 'second'])
    enqueue({
      type: 'saveDraft',
      accountId: a,
      draft: { ...draft, id, threadId: thread },
    });
  const first = { ...shareBody, path: sharePath(a, thread) };
  const second = {
    ...shareBody,
    path: 'users/test/threads/reply-thread/messages/second',
  };
  const shared = (await postShare('share', first)).json().container;
  const discard = enqueue({
    type: 'discardDraft',
    accountId: a,
    draftId: draft.id,
  });
  expect((await postShare('share', second)).statusCode).toBe(409);
  svc.engine.cancel(discard);
  expect((await readMeta(thread)).draftShares).toContainEqual(shared);
});

it('keeps the ACL through save replay and removes it on confirmed discard', async () => {
  enqueue({ type: 'saveDraft', accountId: a, draft });
  const { container } = (await postShare('share', shareBody)).json();
  const assigned = 'provider/thread';
  replay.mockResolvedValueOnce({
    providerDraftId: 'g',
    message: { id: 'm', threadId: assigned },
  });
  remote.set(assigned, [msg('m', ['DRAFT'], 5, assigned)]);
  await svc.engine.replayOne(a);
  expect(await readMeta(assigned)).toMatchObject({
    sharedDraft: true,
    draftShares: [container],
  });
  expect((await postShare('unshare', { path: sharePath() })).statusCode).toBe(
    404,
  );
  expect(
    (await postShare('share', { ...shareBody, path: sharePath(a, assigned) }))
      .statusCode,
  ).toBe(409);
  enqueue({ type: 'discardDraft', accountId: a, draftId: draft.id });
  await svc.engine.replayOne(a);
  enqueue({ type: 'saveDraft', accountId: a, draft });
  expect((await readMeta(threadId)).sharedDraft).toBe(false);
});

it('streams the local search preview before the terminal provider result', async () => {
  svc.store.update(a, 'race', [msg('race')]);
  list
    .mockRejectedValueOnce(new Fault(403, 'permission denied'))
    .mockRejectedValueOnce(new TypeError('network unavailable'));
  const url = '/api/test/search?remote=1&q=race';
  const stream = await svc.app.inject({
    url,
    headers: { accept: 'application/x-ndjson' },
  });
  expect(stream.statusCode).toBe(200);
  expect(
    stream.payload
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line)),
  ).toMatchObject([
    { partial: true, partialReason: 'pending', threads: [{ id: 'race' }] },
    { partial: true, partialReason: 'failed', threads: [{ id: 'race' }] },
  ]);
  expect((await svc.app.inject(url)).json().partialReason).toBe('offline');
});

it('deduplicates account history by type and value and retains the newest fifteen', async () => {
  const url = '/api/test/search/history';
  for (let i = 1; i <= 16; i++) {
    await svc.app.inject({
      method: 'POST',
      url,
      payload: {
        type: 'query',
        value: 'q' + i,
        timestamp: new Date(i * 1000).toISOString(),
      },
    });
  }
  const res = await svc.app.inject({
    method: 'POST',
    url,
    payload: {
      type: 'query',
      value: 'q10',
      timestamp: new Date(20000).toISOString(),
    },
  });
  expect(res.json()).toHaveLength(15);
  expect(res.json()[0].value).toBe('q10');
  expect((await svc.app.inject(url)).json()).toEqual(res.json());
  svc.store.put('accounts', '', 'second', { ...account, id: 'second' });
  expect((await svc.app.inject('/api/second/search/history')).json()).toEqual(
    [],
  );
});

it('pages exact contact matches across To/Cc/Bcc, separates missing profiles from missing mail', async () => {
  const email = 'A+tag@example.org',
    url = '/api/test/contacts/' + encodeURIComponent(email);
  const contact = { email };
  svc.store.update(a, 'b', [{ ...msg('b'), cc: [contact], bcc: [contact] }]);
  svc.store.update(a, 'a', [{ ...msg('a'), to: [contact] }]);
  svc.store.update(a, 'draft', [
    { ...msg('draft', ['DRAFT']), bcc: [contact] },
  ]);
  expect((await svc.app.inject(url)).statusCode).toBe(404);
  svc.store.contact(a, email);
  const page = (await svc.app.inject(url + '/threads?limit=1')).json();
  expect(page).toMatchObject({ totalEstimate: 2, threads: [{ id: 'b' }] });
  expect(
    (
      await svc.app.inject(url + '/threads?limit=1&cursor=' + page.nextCursor)
    ).json().threads[0].id,
  ).toBe('a');
  expect((await svc.app.inject(url)).json()).toMatchObject({
    contact: { email: email.toLowerCase() },
    insights: { threadCount: 2 },
  });
});

it('snapshots bulk selection including its cutoff and exceptions, and reports replay progress', async () => {
  for (const id of ['x', 'y', 'z']) svc.store.update(a, id, [msg(id)]);
  const emit = vi.spyOn(svc.engine, 'emit');
  const response = await svc.app.inject({
    method: 'POST',
    url: '/api/test/bulk',
    payload: {
      target: {
        listId: 'inbox',
        cutoff: { lastMessageAt: 5, id: 'y' },
        exclude: ['x'],
        include: ['z'],
      },
      modifier: { type: 'modifyLabels', add: [], remove: ['INBOX'] },
    },
  });
  expect(response.statusCode).toBe(200);
  expect(ids('inbox')).toEqual(['x']);
  await svc.engine.replayOne(a);
  expect(
    emit.mock.calls
      .map(([e]) => e)
      .filter((e) => e.type === 'bulk.progress')
      .map((e) => e.completed),
  ).toEqual([0, 1, 2]);
});

it('enforces reply triggers and mute on incoming mail, including an atomic archived reminder', async () => {
  svc.store.put('labels', a, 'mute', {
    id: 'mute',
    name: '[Ultrahuman]/Muted',
    type: 'user',
    accountId: a,
  });
  for (const id of ['wake', 'keep', 'mute'])
    svc.store.update(a, id, [msg(id, id === 'mute' ? ['mute'] : ['INBOX'])]);
  enqueue({
    type: 'remind',
    accountId: a,
    threadIds: ['wake'],
    at: 99999,
    onlyIfNoReply: true,
    archive: true,
  });
  enqueue({
    type: 'snooze',
    accountId: a,
    threadIds: ['keep'],
    until: 99999,
    onlyIfNoReply: false,
  });
  while (await svc.engine.replayOne(a)) {}
  for (const id of ['wake', 'keep', 'mute'])
    svc.store.update(a, id, [
      ...svc.store.messages(a, id),
      msg(id + 'reply', ['INBOX'], 6, id),
    ]);
  expect(ids('inbox')).toEqual(['wake']);
  expect(ids('snoozed')).toEqual(['keep']);
  while (await svc.engine.replayOne(a)) {}
  expect(svc.store.page(a, 'inbox').threads[0]?.meta.reminder).toBeNull();
  expect(
    svc.store.messages(a, 'mute').some((m) => m.labelIds.includes('INBOX')),
  ).toBe(false);
});

it('rechecks the provider before delivering a conditional draft and preserves the editor copy', async () => {
  const original = msg('initial', [], 100, 'x');
  svc.store.update(a, 'x', [original]);
  enqueue({
    type: 'saveDraft',
    accountId: a,
    draft: {
      ...draft,
      threadId: 'x',
      scheduledSendAt: 200,
      abortOnReply: true,
      reminderAt: 300,
      reminderIfNoReply: false,
    },
  });
  await svc.engine.replayOne(a);
  remote.set('x', [original, msg('late', [], 99, 'x')]);
  svc.engine.schedule(a, 201);
  await svc.engine.replayOne(a);
  expect(replay.mock.calls.map(([m]) => m.type)).toEqual(['saveDraft']);
  expect(svc.store.get<Draft>('drafts', a, draft.id)).toMatchObject({
    scheduledSendAt: null,
    reminderAt: 300,
  });
});

it('restarts invalid history pagination from its watermark and retires a permanently failed wake', async () => {
  svc.store.put('sync', a, 'checkpoint', {
    start: '20',
    initial: false,
    page: 'expired',
    done: 20,
    labelsAt: Date.now(),
  });
  history.mockRejectedValueOnce(new Fault(400, 'Bad cursor'));
  await svc.engine.syncPage(a);
  await svc.engine.syncPage(a);
  expect(history).toHaveBeenLastCalledWith('20', undefined);
  svc.store.update(a, 'x', [msg('x')]);
  enqueue({ type: 'snooze', accountId: a, threadIds: ['x'], until: 5 });
  await svc.engine.replayOne(a);
  svc.engine.schedule(a, 6);
  replay.mockRejectedValueOnce(new Fault(404, 'Gone'));
  await svc.engine.replayOne(a);
  expect(ids('snoozed')).toEqual([]);
});

it('bounds combined multipart text and retains RFC 8058 headers', () => {
  const body = { data: Buffer.alloc(200000, 97).toString('base64url') };
  const message = normalize(
    a,
    {
      id: 'm',
      threadId: 't',
      internalDate: '1',
      payload: {
        headers: [
          {
            name: 'List-Unsubscribe-Post',
            value: 'List-Unsubscribe=One-Click',
          },
        ],
        parts: [
          { mimeType: 'text/plain', body },
          { mimeType: 'text/plain', body },
        ],
      },
    },
    () => {},
  );
  expect(Buffer.byteLength(message.bodyText!)).toBe(256 * 1024);
  expect(message.listUnsubscribePost).toBe('List-Unsubscribe=One-Click');
});

it('restores only the originally archived messages during the seven-day bulk undo window', async () => {
  svc.store.update(a, 'x', [
    msg('was-inbox', ['INBOX'], 1, 'x'),
    msg('old', [], 2, 'x'),
  ]);
  const action = await svc.engine.bulk(
    a,
    { listId: 'inbox' },
    {
      type: 'modifyLabels',
      accountId: a,
      threadIds: [],
      add: [],
      remove: ['INBOX'],
    },
  );
  await svc.engine.replayOne(a);
  expect(svc.engine.bulkHistory(a)[0]).toMatchObject({
    canUndo: true,
    completed: 1,
  });
  const undo = svc.engine.undoBulk(a, action.id);
  expect(svc.engine.undoBulk(a, action.id)).toEqual(undo);
  await svc.engine.replayOne(a);
  expect(svc.store.messages(a, 'x').map((m) => m.labelIds)).toEqual([
    ['INBOX'],
    [],
  ]);
});

it('keeps an observed reply cancellation across subsequent deletion of the reply', async () => {
  const orig = msg('initial', [], 1, 'x');
  svc.store.update(a, 'x', [orig]);
  enqueue({
    type: 'saveDraft',
    accountId: a,
    draft: {
      ...draft,
      threadId: 'x',
      scheduledSendAt: 200,
      abortOnReply: true,
    },
  });
  await svc.engine.replayOne(a);
  svc.engine.schedule(a, 201);
  svc.store.update(a, 'x', [orig, msg('reply', [], 2, 'x')]);
  svc.store.update(a, 'x', [orig]);
  remote.set('x', [orig]);
  await svc.engine.replayOne(a);
  expect(replay.mock.calls.map(([m]) => m.type)).toEqual(['saveDraft']);
  expect(
    svc.store.get<Draft>('drafts', a, draft.id)?.scheduledSendAt,
  ).toBeNull();
});

it('streams a binary upload and round-trips its exact bytes', async () => {
  const bytes = Buffer.alloc(1024 * 1024 + 7, 0xcd);
  const upload = await svc.app.inject({
    method: 'POST',
    url: '/api/test/attachments?filename=notes.bin',
    headers: { 'content-type': 'application/octet-stream' },
    payload: bytes,
  });
  expect(upload.statusCode).toBe(200);
  expect(upload.json().size).toBe(bytes.length);
  expect(
    (await svc.app.inject(upload.json().url)).rawPayload.equals(bytes),
  ).toBe(true);
});

it('returns matched display text for local stemmed subject, snippet and contact terms', () => {
  svc.store.update(a, 'x', [msg('x')]);
  const matches = svc.store.page(a, 'search:race run from:ada').matches?.x;
  expect(matches?.subject).toContainEqual({ text: 'Race', matched: true });
  expect(matches?.snippet).toContainEqual({ text: 'running', matched: true });
  expect(matches?.from?.some((r) => r.matched && /ada/i.test(r.text))).toBe(
    true,
  );
});

it('keeps versioned preferences and facade keys consistent through dialog and typed edits', async () => {
  const url = '/api/test/settings';
  const read = () => svc.app.inject(url).then((r) => r.json());
  const patch = (expectedRevision: number, changes: object) =>
    svc.app.inject({
      method: 'PATCH',
      url,
      payload: { expectedRevision, changes },
    });
  expect(await read()).toMatchObject({
    revision: 0,
    settings: {
      reminders: { hour: 8, days: 2, businessDaysOnly: true },
      notifications: { calendarLeadSeconds: 120 },
    },
  });
  expect(
    (
      await patch(0, {
        text: { time: '11:30', 'Notify me:': '5 mins before events' },
        flags: { notifications: false },
        theme: 'origin-auto',
      })
    ).json(),
  ).toMatchObject({
    revision: 1,
    settings: {
      reminders: { hour: 11, minute: 30 },
      notifications: { calendarLeadSeconds: 300, email: false },
    },
  });
  expect((await patch(0, { theme: 'snow' })).statusCode).toBe(409);
  expect(
    (
      await patch(1, {
        reminders: { hour: 9, defaultRemindersTrigger: 'EXTERNAL' },
        notifications: { sounds: false },
      })
    ).json(),
  ).toMatchObject({
    revision: 2,
    settings: {
      text: { time: '09:30' },
      flags: { sounds: false, notifications: false },
      theme: 'origin-auto',
    },
  });
  const signatureUrl =
    '/api/test/signatures/' + encodeURIComponent(account.email);
  const value = { html: '', includeOnReplies: false, includeSentVia: true };
  expect(
    (
      await svc.app.inject({ method: 'PUT', url: signatureUrl, payload: value })
    ).json(),
  ).toEqual(value);
  expect((await svc.app.inject(signatureUrl)).json()).toEqual(value);
  expect((await read()).revision).toBe(3);
});
it('maintains account ordering and requires an explicit override to remove a busy mailbox', async () => {
  svc.store.put('accounts', '', 'other', {
    ...account,
    id: 'other',
    position: 1,
  });
  expect(
    (
      await svc.app.inject({
        method: 'PUT',
        url: '/api/accounts/order',
        payload: { accountIds: ['other', a] },
      })
    ).statusCode,
  ).toBe(200);
  await svc.app.inject({
    method: 'PATCH',
    url: '/api/accounts/other',
    payload: { displayName: 'Renamed' },
  });
  expect(
    (await svc.app.inject('/api/accounts')).json().map((v: Account) => v.id),
  ).toEqual(['other', a]);
  const id = enqueue({ type: 'saveDraft', accountId: a, draft });
  const block = await svc.app.inject({
    method: 'DELETE',
    url: '/api/accounts/test',
  });
  expect(block.statusCode).toBe(409);
  expect(block.json().pendingModifiers).toBe(1);
  expect(
    (
      await svc.app.inject({
        method: 'DELETE',
        url: '/api/accounts/test?force=1',
      })
    ).statusCode,
  ).toBe(204);
  expect((await svc.app.inject('/api/test/settings')).statusCode).toBe(404);
  expect(svc.engine.getJob(id).status).toBe('failed');
});
it('applies split changes to cached mail and respects archive policy revisions', async () => {
  svc.store.update(a, 'one', [msg('one')]);
  const base = '/api/test/splits';
  const split = {
    id: 'custom',
    accountId: a,
    rule: { kind: 'all' },
    position: 0,
    name: 'All',
    hideWhenEmpty: false,
  };
  expect(
    (await svc.app.inject({ method: 'POST', url: base, payload: split }))
      .statusCode,
  ).toBe(200);
  expect(ids('split:custom')).toEqual(['one']);
  expect(
    (
      await svc.app.inject({
        method: 'PATCH',
        url: base + '/custom',
        payload: { enabled: false },
      })
    ).statusCode,
  ).toBe(200);
  expect(ids('split:custom')).toEqual([]);
  expect(
    (
      await svc.app.inject({
        method: 'PUT',
        url: base + '/order',
        payload: { ids: [] },
      })
    ).statusCode,
  ).toBe(409);
  expect(
    (await svc.app.inject({ method: 'DELETE', url: base + '/custom' }))
      .statusCode,
  ).toBe(204);
  const archive = '/api/test/auto-archive';
  const state = (await svc.app.inject(archive)).json();
  const write = () =>
    svc.app.inject({
      method: 'PUT',
      url: archive,
      payload: {
        expectedRevision: state.revision,
        policy: { ...state.policy, digest: true },
      },
    });
  expect((await write()).json()).toMatchObject({
    revision: 1,
    policy: { digest: true },
  });
  expect((await write()).statusCode).toBe(409);
  replay.mockResolvedValueOnce({
    label: { id: 'Label_1', name: 'Sport', accountId: a, type: 'user' },
  });
  const definition = {
    name: 'Sport',
    definition: 'Track races',
    conditions: [{ type: 'Subject', value: 'race', exclude: false }],
  };
  const saved = (
    await svc.app.inject({
      method: 'POST',
      url: '/api/test/auto-labels',
      payload: definition,
    })
  ).json();
  expect(saved).toMatchObject({ ...definition, providerLabelId: 'Label_1' });
  const change = await svc.app.inject({
    method: 'PATCH',
    url: '/api/test/auto-labels/' + saved.id,
    payload: { enabled: false },
  });
  expect(change.json()).toMatchObject({ ...definition, enabled: false });
});

it('uses the local account token on the fixed Calendar path and forwards the upstream result after refresh', async () => {
  const suffix =
    'calendars/me%2Bwork%40example.org/events/a%2Fb?x=%2F&x=one+two';
  const token = vi
    .spyOn(svc.auth, 'token')
    .mockResolvedValueOnce('old')
    .mockResolvedValueOnce('fresh');
  const forwarded = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(
      new Response('{"error":{"reason":"conflict"}}', {
        status: 409,
        headers: { etag: '"changed"' },
      }),
    );
  vi.stubGlobal('fetch', forwarded);
  const result = await svc.app.inject({
    method: 'PATCH',
    url: '/api/test/gcal/' + suffix,
    headers: { 'if-match': '"original"' },
    payload: { summary: 'Updated' },
  });
  expect(token.mock.calls).toEqual([
    ['test', false],
    ['test', true],
  ]);
  expect(forwarded.mock.calls.map(([url]) => String(url))).toEqual(
    Array(2).fill('https://www.googleapis.com/calendar/v3/' + suffix),
  );
  expect(forwarded.mock.calls[1]?.[1]).toMatchObject({
    method: 'PATCH',
    headers: { Authorization: 'Bearer fresh', 'if-match': '"original"' },
    body: '{"summary":"Updated"}',
  });
  expect(result.statusCode).toBe(409);
  expect(result.headers.etag).toBe('"changed"');
  expect(result.json()).toEqual({ error: { reason: 'conflict' } });
  const options = await svc.app.inject({
    method: 'OPTIONS',
    url: '/api/test/gcal/freeBusy',
    headers: { origin: 'http://localhost:5173' },
  });
  expect(options.headers['access-control-allow-methods']).toContain('PATCH');
});
it('enforces shared snippet ownership and evaluates archive exceptions on actual arrivals', async () => {
  const other = 'neighbour';
  svc.store.put('accounts', '', other, { ...account, id: other });
  const snippet = {
    id: 'shared',
    name: 'Hello',
    bodyHtml: '<p>Hello</p>',
    usageCount: 0,
    updatedAt: 1,
  };
  expect(
    (
      await svc.app.inject({
        method: 'POST',
        url: '/api/test/snippets',
        payload: snippet,
      })
    ).statusCode,
  ).toBe(200);
  expect(
    (await svc.app.inject('/api/neighbour/snippets')).json(),
  ).toContainEqual(snippet);
  expect(
    (
      await svc.app.inject({
        method: 'DELETE',
        url: '/api/neighbour/snippets/shared',
      })
    ).statusCode,
  ).toBe(403);
  expect(
    (
      await svc.app.inject({
        method: 'DELETE',
        url: '/api/test/snippets/shared',
      })
    ).statusCode,
  ).toBe(204);
  const policy = {
    digest: true,
    enabled: {},
    actions: {},
    labels: [],
    always: ['example.org'],
    never: ['ada@example.org'],
  };
  await svc.app.inject({
    method: 'PUT',
    url: '/api/test/auto-archive',
    payload: { expectedRevision: 0, policy },
  });
  svc.store.update(a, 'keep', [msg('keep')]);
  expect(svc.store.jobs(a)).toHaveLength(0);
  svc.store.update(a, 'archive', [
    { ...msg('archive'), from: { email: 'news@example.org' } },
  ]);
  expect(svc.store.jobs(a)[0]?.modifier).toMatchObject({
    type: 'modifyLabels',
    remove: ['INBOX'],
  });
  expect(svc.store.get('kv', a, 'archiveDigest')).toBeUndefined();
  await svc.engine.replayOne(a);
  expect(svc.store.get('kv', a, 'archiveDigest')).toMatchObject({
    threads: { archive: 'Race schedule' },
  });
  expect(
    (await svc.app.inject('/api/test/settings')).json().settings.archive,
  ).toEqual(policy);
});
