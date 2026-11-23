/**
 * Security and correctness regression tests from the sync-service review.
 * Each `it` names the surface it guards; fixes live in src/.
 */
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { simpleParser } from 'mailparser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { service } from '../src/app.js';
import { mime, normalize } from '../src/mime.js';
import {
  Fault,
  type Account,
  type Draft,
  type MailProvider,
  type Message,
  type Modifier,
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
const msg = (
  id: string,
  labels = ['INBOX', 'UNREAD'],
  time = 5,
  thread = id,
  owner = a,
): Message =>
  normalize(
    owner,
    {
      id,
      threadId: thread,
      internalDate: String(time),
      labelIds: labels,
      snippet: 'Notes',
      payload: {
        headers: [
          { name: 'Subject', value: 'Race schedule' },
          { name: 'From', value: 'Ada <ada@example.org>' },
          { name: 'To', value: 'Me <me@example.org>' },
          { name: 'Message-ID', value: '<' + id + '@example.org>' },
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
  subject: 'Hello',
  attachments: [],
  updatedAt: 100,
};
let dir: string, svc: ReturnType<typeof service>;
const replay = vi.fn<MailProvider['replay']>();
let provider: MailProvider;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'uh-review-'));
  replay.mockReset().mockResolvedValue({});
  provider = {
    replay,
    list: async () => ({ ids: [] }),
    history: async () => ({ ids: [], historyId: '20' }),
    profile: async () => '10',
    threads: async () => new Map(),
    labels: async () => [],
    contacts: async function* () {},
    download: async () => {},
  };
  svc = service(dir, 7777, () => provider);
  svc.store.put('accounts', '', a, account);
});
afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await svc.app.close();
  rmSync(dir, { recursive: true, force: true });
});
const enqueue = (m: Modifier) => svc.engine.enqueue(m).id;
const ids = (list: Parameters<typeof svc.store.page>[1]) =>
  svc.store.page(a, list).threads.map((t) => t.id);
const cursor = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

describe('HTTP surface', () => {
  it('only accepts loopback Host values and the allow-listed browser origins', async () => {
    const inject = svc.app.inject.bind(svc.app);
    for (const headers of [
      { host: 'evil.example' },
      { host: '127.0.0.1.evil.example:7777' },
      { host: 'localhost:7777', origin: 'null' },
      { host: 'localhost:7777', origin: 'http://localhost:5173.evil.example' },
      { host: 'localhost:7777', origin: 'http://127.0.0.1:7777/' },
    ])
      expect((await inject({ url: '/api/health', headers })).statusCode).toBe(
        403,
      );
    const ok = await inject({
      url: '/api/health',
      headers: { host: 'localhost:7777', origin: 'http://localhost:5173' },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(ok.headers['access-control-allow-credentials']).toBeUndefined();
    const preflight = await inject({
      method: 'OPTIONS',
      url: '/api/test/modifiers',
      headers: { origin: 'http://localhost:5173' },
    });
    expect(preflight.statusCode).toBe(204);
  });
  it('refuses WebSocket upgrades from foreign origins', async () => {
    const { WebSocket } = await import('ws');
    const url = await svc.app.listen({ host: '127.0.0.1', port: 0 });
    const ws = new WebSocket(url.replace('http:', 'ws:') + '/events', {
      origin: 'https://evil.example',
    });
    const [error] = await once(ws, 'error');
    expect(error).toBeInstanceOf(Error);
    ws.terminate();
  });
  it('cannot be steered to arbitrary files through attachment ids', async () => {
    svc.store.update(a, 't', [msg('t')]);
    for (const url of [
      '/api/test/attachments/..%2F..%2Fetc/passwd',
      '/api/test/attachments/t/..%2F..%2F..%2Fetc%2Fpasswd',
      '/api/test/attachments/upload/..%2Fmail.sqlite',
      '/api/test/attachments/t/%2Froot',
    ]) {
      const res = await svc.app.inject(url);
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: 'Attachment not found' });
    }
  });
  it('rejects malformed, oversized and cross-account modifiers without leaking details', async () => {
    const other: Account = { ...account, id: 'other', email: 'o@example.org' };
    svc.store.put('accounts', '', other.id, other);
    svc.store.update(other.id, 'foreign', [
      msg('foreign', ['INBOX'], 5, 'foreign', other.id),
    ]);
    svc.store.update(a, 'mine', [msg('mine')]);
    const post = (payload: object | string) =>
      svc.app.inject({
        method: 'POST',
        url: '/api/test/modifiers',
        payload,
        headers: { 'content-type': 'application/json' },
      });
    const bad = async (payload: object | string, status = 400) => {
      const res = await post(payload);
      expect(res.statusCode).toBe(status);
      expect(res.json().error).toMatch(
        /^(Invalid request|Account mismatch|Thread not found|Message not found)$/,
      );
    };
    const read = { type: 'markRead', accountId: a, read: true };
    await bad({ ...read, threadIds: ['foreign'] }, 404);
    await bad({ ...read, accountId: other.id, threadIds: ['foreign'] });
    await bad({ ...read, threadIds: [] });
    await bad({ ...read, threadIds: Array.from({ length: 501 }, () => 'mine') });
    await bad({ ...read, threadIds: 'mine' });
    await bad({ type: 'nope', accountId: a });
    await bad([]);
    await bad('"string"');
    await bad({
      type: 'modifyLabels',
      accountId: a,
      threadIds: ['mine'],
      add: Array.from({ length: 501 }, (_, i) => 'L' + i),
      remove: [],
    });
    await bad(
      {
        type: 'modifyMessageLabels',
        accountId: a,
        messageIds: ['foreign'],
        add: [],
        remove: ['UNREAD'],
      },
      404,
    );
    await bad(
      { type: 'unsubscribe', accountId: a, threadId: 'mine', messageId: 'foreign' },
      404,
    );
    expect(
      (
        await svc.app.inject({
          method: 'POST',
          url: '/api/test/labels',
          payload: { name: 'x'.repeat(226) },
        })
      ).statusCode,
    ).toBe(400);
    const big = JSON.stringify({ ...read, threadIds: ['mine'], pad: 'x'.repeat(9 << 20) });
    expect((await post(big)).statusCode).toBe(413);
  });
  it('returns 400 for tampered or foreign cursors instead of crashing or leaking', async () => {
    for (const id of ['p', 'q', 'r']) svc.store.update(a, id, [msg(id)]);
    const page = (c: string, list = 'inbox') =>
      svc.app.inject('/api/test/lists/' + list + '?cursor=' + encodeURIComponent(c));
    const first = (await page('', 'inbox')).json();
    expect(first.threads).toHaveLength(3);
    for (const c of [
      'not-base64!!',
      cursor(null),
      cursor(5),
      cursor('abcd'),
      cursor({}),
      cursor([1, 2]),
      cursor([a, 'inbox', 'NaN', 'p']),
      cursor([a, 'inbox', 5, 7]),
      cursor(['other', 'inbox', 5, 'p']),
      cursor([a, 'starred', 5, 'p']),
      cursor([a, 'inbox', Infinity, 'p']),
    ]) {
      const res = await page(c);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({ error: 'Invalid cursor' });
    }
    const good = svc.store.page(a, 'inbox', undefined, 1);
    expect((await page(good.nextCursor!)).statusCode).toBe(200);
  });
  it('clamps page sizes and rejects impossible list ids', async () => {
    expect((await svc.app.inject('/api/test/lists/inbox?limit=201')).statusCode).toBe(400);
    expect((await svc.app.inject('/api/test/lists/inbox?limit=0')).statusCode).toBe(400);
    expect((await svc.app.inject('/api/test/lists/inbox?limit=abc')).statusCode).toBe(400);
    expect((await svc.app.inject('/api/test/lists/label:')).statusCode).toBe(400);
    expect((await svc.app.inject('/api/test/lists/mailbox')).statusCode).toBe(400);
    expect((await svc.app.inject('/api/test/lists/inbox?limit=200')).statusCode).toBe(200);
  });
});

describe('SQL and search', () => {
  it('survives hostile FTS5 syntax and never surfaces SQLite errors', async () => {
    svc.store.update(a, 'one', [{ ...msg('one'), bodyText: 'Surveying forests' }], true);
    const queries = [
      '"',
      '""',
      '""""',
      'a OR',
      'OR',
      'AND NOT',
      'NEAR(',
      'NEAR(a b, 5)',
      '*',
      'fore*',
      '^race',
      '(',
      ')',
      '{subject}: x',
      'subject:"',
      'subject:',
      'from:',
      '-',
      '--',
      ':',
      '::',
      'label:"a" OR b',
      'content:x',
      'rfc822msgid:<one@example.org>',
      'is:unread',
      'in:anywhere race',
      'category:promotions',
      'a"b',
      "it's",
      '\\',
      ';DROP TABLE threads;--',
      'subject:race) OR (1=1',
      '"race schedule',
      'ра́са',
      '😀',
    ];
    for (const q of queries) {
      const res = await svc.app.inject('/api/test/search?q=' + encodeURIComponent(q));
      expect(res.statusCode, q).toBe(200);
    }
    expect(ids('search:rfc822msgid:<one@example.org>')).toEqual(['one']);
    expect(ids('search:race) OR (1=1')).toEqual([]);
    expect(ids('search:race)')).toEqual(['one']);
    expect(ids('search:;DROP TABLE threads;--')).toEqual([]);
    const dates = await svc.app.inject('/api/test/search?q=' + encodeURIComponent('after:yesterday'));
    expect(dates.statusCode).toBe(400);
    expect(dates.json()).toEqual({ error: 'Invalid search date' });
    expect(svc.store.db.prepare('SELECT count(*) FROM threads').pluck().get()).toBe(1);
  });
});

describe('OAuth', () => {
  it('reports missing credentials as 503 and consumes the state on a denied callback', async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', '');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', '');
    const start = await svc.app.inject({ method: 'POST', url: '/api/accounts/google/start' });
    expect(start.statusCode).toBe(503);
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/userinfo')
          ? Response.json({ email: 'x@example.org', verified_email: true })
          : Response.json({ access_token: 't', expires_in: 3600, refresh_token: 'r' }),
      ),
    );
    const state = new URL(svc.auth.start().url).searchParams.get('state')!;
    const denied = await svc.app.inject(
      '/oauth2/callback?error=access_denied&state=' + encodeURIComponent(state),
    );
    expect(denied.statusCode).toBe(400);
    expect(denied.json().error).toMatch(/denied|failed/i);
    // A denied state must not be replayable with an attacker-supplied code.
    const replayed = await svc.app.inject(
      '/oauth2/callback?code=stolen&state=' + encodeURIComponent(state),
    );
    expect(replayed.statusCode).toBe(400);
    expect((await svc.app.inject('/api/accounts')).json()).toHaveLength(1);
    // The callback never redirects (no open redirect) and is plain text.
    expect(denied.headers.location).toBeUndefined();
  });
  it('bounds the number of outstanding authorization states', () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
    const first = new URL(svc.auth.start().url).searchParams.get('state')!;
    for (let i = 0; i < 100; i++) svc.auth.start();
    // The oldest state is evicted once the window fills; the newest still works until used.
    expect(
      (svc.auth as unknown as { states: Map<string, unknown> }).states.size,
    ).toBeLessThanOrEqual(32);
    expect(
      (svc.auth as unknown as { states: Map<string, unknown> }).states.has(first),
    ).toBe(false);
  });
});

describe('Lists and projection', () => {
  it('keeps snoozed threads out of Done, matching core list semantics', async () => {
    svc.store.update(a, 'x', [msg('x', ['INBOX'])]);
    enqueue({ type: 'snooze', accountId: a, threadIds: ['x'], until: Date.now() + 60000 });
    expect(ids('snoozed')).toEqual(['x']);
    expect(ids('inbox')).toEqual([]);
    expect(ids('done')).toEqual([]);
    expect(svc.store.page(a, 'snoozed').threads[0]?.meta.isDone).toBe(false);
    await svc.engine.replayOne(a);
    expect(ids('done')).toEqual([]);
    expect(ids('snoozed')).toEqual(['x']);
    // Waking restores Inbox and clears the snooze; the thread is neither snoozed nor done.
    enqueue({ type: 'modifyLabels', accountId: a, threadIds: ['x'], add: ['INBOX', 'UNREAD'], remove: [] });
    expect(ids('snoozed')).toEqual([]);
    expect(ids('inbox')).toEqual(['x']);
    expect(ids('done')).toEqual([]);
  });
});

describe('Modifier queue', () => {
  it('does not poison the queue when a targeted message disappears before replay', async () => {
    svc.store.update(a, 't', [msg('m1', ['INBOX', 'UNREAD'], 5, 't'), msg('m2', ['INBOX', 'UNREAD'], 6, 't')]);
    const id = enqueue({
      type: 'modifyMessageLabels',
      accountId: a,
      messageIds: ['m1', 'm2'],
      add: [],
      remove: ['UNREAD'],
    });
    // Provider deletes m1 before the queue reaches it.
    svc.store.update(a, 't', [msg('m2', ['INBOX', 'UNREAD'], 6, 't')]);
    await svc.engine.replayOne(a);
    expect(svc.engine.getJob(id).status).toBe('done');
    expect(svc.store.messages(a, 't').map((m) => m.isUnread)).toEqual([false]);
    // The next job is not blocked behind it.
    const next = enqueue({ type: 'star', accountId: a, threadIds: ['t'], starred: true });
    await svc.engine.replayOne(a);
    expect(svc.engine.getJob(next).status).toBe('done');
  });
  it('validates unsubscribe targets at enqueue time and scopes them to the account', () => {
    svc.store.update(a, 't', [msg('m', ['INBOX'], 5, 't')]);
    expect(() =>
      enqueue({ type: 'unsubscribe', accountId: a, threadId: 't', messageId: 'missing' }),
    ).toThrow(Fault);
    expect(() =>
      enqueue({ type: 'unsubscribe', accountId: a, threadId: 'wrong', messageId: 'm' }),
    ).toThrow(Fault);
    const id = enqueue({ type: 'unsubscribe', accountId: a, threadId: 't', messageId: 'm' });
    expect(svc.store.job(id)?.targets).toEqual(['t']);
  });
  it('coalesces star, unstar, star into one replay with the final state', async () => {
    svc.store.update(a, 't', [msg('t', ['INBOX'])]);
    const flip = (starred: boolean) =>
      enqueue({ type: 'star', accountId: a, threadIds: ['t'], starred });
    const j1 = flip(true), j2 = flip(false), j3 = flip(true);
    expect(ids('starred')).toEqual(['t']);
    expect(svc.store.jobs(a).map((j) => j.id)).toEqual([j3]);
    await svc.engine.replayOne(a);
    expect(replay).toHaveBeenCalledTimes(1);
    expect(replay.mock.calls[0]![0]).toMatchObject({ type: 'star', starred: true });
    expect(svc.store.messages(a, 't')[0]?.isStarred).toBe(true);
    for (const id of [j1, j2, j3]) expect(svc.engine.getJob(id).status).toBe('done');
  });
  it('drains the queue promptly instead of one modifier per scheduler tick', async () => {
    for (const id of ['x', 'y', 'z']) svc.store.update(a, id, [msg(id)]);
    const jobs = ['x', 'y', 'z'].map((id) =>
      enqueue({ type: 'star', accountId: a, threadIds: [id], starred: true }),
    );
    svc.engine.start();
    try {
      const deadline = Date.now() + 700;
      while (
        Date.now() < deadline &&
        jobs.some((id) => svc.engine.getJob(id).status !== 'done')
      )
        await sleep(10);
      expect(jobs.map((id) => svc.engine.getJob(id).status)).toEqual(['done', 'done', 'done']);
    } finally {
      await svc.engine.stop();
    }
  });
  it('processes snoozes that came due while the service was down', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10000);
    svc.store.update(a, 'x', [msg('x', ['INBOX'])]);
    enqueue({ type: 'snooze', accountId: a, threadIds: ['x'], until: 11000 });
    await svc.engine.replayOne(a);
    expect(ids('snoozed')).toEqual(['x']);
    await svc.app.close();
    vi.setSystemTime(12000);
    svc = service(dir, 7777, () => provider);
    svc.engine.schedule(a);
    expect(ids('snoozed')).toEqual([]);
    expect(ids('inbox')).toEqual(['x']);
    expect(svc.store.page(a, 'inbox').unreadCount).toBe(1);
    const wake = svc.store.jobs(a)[0]!.modifier;
    expect(wake).toMatchObject({ type: 'modifyLabels', add: ['INBOX', 'UNREAD'] });
  });
});

describe('MIME', () => {
  it('neutralizes CRLF header injection and encodes non-ASCII names and filenames', async () => {
    const file = join(dir, 'blob');
    const { writeFileSync } = await import('node:fs');
    writeFileSync(file, 'bytes');
    const raw = await mime(
      {
        ...draft,
        subject: 'Hi\r\nBcc: victim@example.org\r\nX-Injected: yes',
        to: [{ email: 'ada@example.org', name: 'Ada\r\nX-Name: injected' }],
        cc: [{ email: 'zoe@example.org', name: 'Zoë Ångström' }],
        attachments: [
          {
            id: 'f',
            messageId: 'm',
            filename: 'Übersicht "final"\r\n.pdf',
            mimeType: 'application/pdf',
            size: 5,
            isInline: false,
          },
        ],
      },
      { key: 'k', attachment: async () => file },
    );
    const text = Buffer.from(raw, 'base64url').toString('latin1');
    expect(text).not.toMatch(/^X-Injected:/m);
    expect(text).not.toMatch(/^X-Name:/m);
    expect(text.match(/^Bcc:/gm)).toHaveLength(1);
    const mail = await simpleParser(Buffer.from(raw, 'base64url'));
    expect(mail.subject).toBe('Hi Bcc: victim@example.org X-Injected: yes');
    const bcc = Array.isArray(mail.bcc) ? mail.bcc : mail.bcc ? [mail.bcc] : [];
    expect(bcc.flatMap((b) => b.value.map((v) => v.address))).toEqual(['private@example.org']);
    expect(mail.headers.get('x-injected')).toBeUndefined();
    const cc = Array.isArray(mail.cc) ? mail.cc[0] : mail.cc;
    expect(cc?.value[0]?.name).toBe('Zoë Ångström');
    expect(mail.attachments).toHaveLength(1);
    expect(mail.attachments[0]?.filename).toMatch(/^Übersicht "final"\s*\.pdf$/);
    expect(text).toMatch(/filename\*0?\*?=utf-8''/i);
    expect(text).toMatch(/^Cc: .*=\?UTF-8\?/mi);
  });
});
