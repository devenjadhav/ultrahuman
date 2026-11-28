import Database from 'better-sqlite3';
import Fastify, { LogController } from 'fastify';
import { WebSocketServer, WebSocket } from 'ws';
import { createReadStream, mkdirSync } from 'node:fs';
import { createWriteStream } from 'node:fs';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { setImmediate as yieldToLoop } from 'node:timers/promises';
import { ZodError, z } from 'zod';
import { Store } from './store.js';
import { Engine } from './engine.js';
import { registerCalendar } from './calendar.js';
import { registerSettings } from './settings.js';
import { Auth } from './auth.js';
import { cachePath, Gmail } from './gmail.js';
import {
  Fault,
  type ListId,
  type Account,
  type Attachment,
  type Draft,
  type Label,
  type ProviderFactory,
  type ShareDraftRequest,
  type Snippet,
  type SplitInbox,
  type ServerEvent,
} from './types.js';
import * as schema from './validation.js';

export function service(
  dir: string,
  port: number,
  factory?: ProviderFactory,
  poll = 30000,
) {
  const cache = join(dir, 'attachments');
  mkdirSync(cache, { recursive: true, mode: 0o700 });
  // Keep the queue single-writer even if another port points at this mailbox.
  const lock = new Database(join(dir, 'service.lock.sqlite'), { timeout: 0 });
  try {
    lock.exec('BEGIN EXCLUSIVE');
  } catch {
    lock.close();
    throw new Error('Data directory in use by another server');
  }
  const store = new Store(join(dir, 'mail.sqlite')),
    auth = new Auth(
      dir,
      'http://127.0.0.1:' + port + '/oauth2/callback',
      store,
    );
  // JSON bodies stay small; only the binary upload route accepts the attachment limit.
  const uploadLimit = 32 * 1024 * 1024;
  const app = Fastify({
    routerOptions: { maxParamLength: 8192 },
    logController: new LogController({ disableRequestLogging: true }),
    bodyLimit: 8 * 1024 * 1024,
    logger: {
      redact: [
        'req.headers.authorization',
        'req.headers.cookie',
        'access_token',
        'refresh_token',
        'code',
        'client_secret',
      ],
    },
  });
  const ws = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  ws.on('connection', (socket) => socket.on('error', () => socket.terminate()));
  const emit = (e: ServerEvent) => {
    for (const c of ws.clients)
      if (c.readyState === WebSocket.OPEN) {
        if (c.bufferedAmount > 1048576) c.terminate();
        else c.send(JSON.stringify(e));
      }
  };
  const engine = new Engine(
    store,
    factory ?? ((a) => new Gmail(a, (force) => auth.token(a.id, force), cache)),
    emit,
    cache,
    poll,
  );
  const allowed = (host?: string, origin?: string) =>
    /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host ?? '') &&
    (!origin ||
      [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:' + port,
      ].includes(origin));
  app.server.on('upgrade', (req, socket, head) => {
    if (
      req.url !== '/events' ||
      !allowed(req.headers.host, req.headers.origin)
    ) {
      socket.destroy();
      return;
    }
    ws.handleUpgrade(req, socket, head, (c) => ws.emit('connection', c, req));
  });
  app.addHook('onRequest', async (req, res) => {
    if (!allowed(req.headers.host, req.headers.origin))
      throw new Fault(403, 'Loopback requests only');
    if (req.headers.origin)
      res
        .header('Access-Control-Allow-Origin', req.headers.origin)
        .header('Vary', 'Origin');
    res
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff');
    if (req.method === 'OPTIONS')
      return res
        .header(
          'Access-Control-Allow-Methods',
          'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        )
        .header(
          'Access-Control-Allow-Headers',
          'Content-Type,If-Match,If-None-Match',
        )
        .code(204)
        .send();
  });
  app.addHook('preHandler', async (req) => {
    const { account } = req.params as { account?: string };
    if (account && engine.disconnecting.has(account))
      throw new Fault(409, 'Account removal in progress');
    if (account && !store.get('accounts', '', account))
      throw new Fault(404, 'Account not found');
  });
  app.setErrorHandler((e: Error & { statusCode?: number }, req, res) => {
    const code = e instanceof ZodError ? 400 : (e.statusCode ?? 500);
    if (code >= 500)
      req.log.error(
        { route: req.routeOptions.url, status: code, error: e.name },
        'Request failed',
      );
    res.code(code).send({
      ...(e instanceof Fault ? e.details : {}),
      error:
        e instanceof Fault
          ? e.message
          : code < 500
            ? 'Invalid request'
            : 'Internal service error',
    });
  });
  type Route = {
    Params: {
      account: string;
      id: string;
      listId: string;
      email: string;
      messageId: string;
      attachmentId: string;
    };
  };
  const checked = (account: string, value: { accountId?: string }) => {
    if (value.accountId !== undefined && account !== value.accountId)
      throw new Fault(400, 'Account mismatch');
  };
  app.get('/api/health', async () => ({ ok: true }));
  app.get('/api/accounts', async () =>
    store
      .all<Account>('accounts', '')
      .sort((l, r) => l.position - r.position || l.createdAt - r.createdAt),
  );
  app.post('/api/accounts/google/start', async () => auth.start());
  app.get('/oauth2/callback', async (req) => {
    const q = z
      .object({
        state: z.string(),
        code: z.string().optional(),
        error: z.string().optional(),
      })
      .parse(req.query);
    const attemptId = auth.attemptId(q.state);
    try {
      if (q.error !== undefined || q.code === undefined) auth.deny(q.state);
      const a = await auth.callback(q.state, q.code!);
      auth.completeAttempt(attemptId, { status: 'connected', accountId: a.id });
      emit({ type: 'accounts.changed', accountId: a.id, attemptId });
      engine.wake(a.id);
    } catch (error) {
      auth.completeAttempt(attemptId, {
        status: 'error',
        code: 'authorization_failed',
        message: 'Google authorization failed',
      });
      throw error;
    }
    return 'Account connected. You can close this window.';
  });
  app.get<Route>('/api/:account/lists/:listId', async (req) => {
    const { account, listId } = req.params,
      q = schema.paging.parse(req.query);
    return store.page(
      account,
      schema.listId.parse(listId) as ListId,
      q.cursor,
      q.limit,
    );
  });
  registerCalendar(app, store, auth, emit);
  registerSettings(app, store, engine, auth, emit);
  app.get<Route>('/api/accounts/google/attempts/:id', async (req) =>
    auth.attempt(req.params.id),
  );
  app.delete<Route>('/api/accounts/google/attempts/:id', async (req, res) => {
    auth.cancelAttempt(req.params.id);
    return res.code(204).send();
  });
  const historyKey = 'searchHistory';
  const history = (a: string) =>
    store.get<import('@ultrahuman/core').SearchHistoryEntry[]>(
      'kv',
      a,
      historyKey,
    ) ?? [];
  app.get<Route>('/api/:account/search/history', async (req) =>
    history(req.params.account),
  );
  app.post<Route>('/api/:account/search/history', async (req) => {
    const entry = z
      .object({
        value: z.string().trim().min(1).max(2048),
        type: z.enum(['query', 'contact']),
        timestamp: z.iso.datetime({ offset: true }),
      })
      .parse(req.body);
    entry.timestamp = new Date(entry.timestamp).toISOString();
    const a = req.params.account;
    const entries = [...history(a), entry].sort((l, r) =>
      r.timestamp.localeCompare(l.timestamp),
    );
    const seen = new Set<string>();
    const next = entries
      .filter((e) => {
        const key = JSON.stringify([e.type, e.value]);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 15);
    store.put('kv', a, historyKey, next);
    return next;
  });
  app.get<Route>('/api/:account/bulk', async (req) =>
    engine.bulkHistory(req.params.account),
  );
  app.post<Route>('/api/:account/bulk/:id/undo', async (req) =>
    engine.undoBulk(req.params.account, req.params.id),
  );
  const rules = (a: string) =>
    store.get<import('@ultrahuman/core').SenderRule[]>(
      'kv',
      a,
      'senderRules',
    ) ?? [];
  app.get<Route>('/api/:account/sender-rules', async (req) =>
    rules(req.params.account),
  );
  app.post<Route>('/api/:account/sender-rules', async (req) => {
    const rule = schema.senderRule.parse(req.body);
    const a = req.params.account;
    const next = rules(a).filter(
      (x) => x.kind !== rule.kind || x.value !== rule.value,
    );
    if (rule.add.length || rule.remove.length || rule.assignSplit !== undefined)
      next.push(rule);
    store.put('kv', a, 'senderRules', next);
    return next;
  });
  app.post<Route>('/api/:account/bulk', async (req) => {
    const a = req.params.account;
    const { target, modifier } = schema.bulk.parse(req.body);
    const action = schema.modifier.parse({
      ...modifier,
      accountId: a,
      threadIds: ['placeholder'],
    });
    if (!('threadIds' in action))
      throw new Fault(400, 'Expected a thread modifier');
    return engine.bulk(a, target, action);
  });
  app.get<Route>('/api/:account/search', async (req, res) => {
    const { account } = req.params,
      q = schema.paging.parse(req.query);
    if (q.remote === '1' && req.headers.accept === 'application/x-ndjson') {
      const local = store.page(account, `search:${q.q}`, q.cursor, q.limit);
      async function* pages() {
        yield (
          JSON.stringify({
            ...local,
            countComplete: false,
            countEstimated: true,
            partial: true,
            partialReason: 'pending',
          }) + '\n'
        );
        try {
          yield (
            JSON.stringify(
              await engine.search(account, q.q, q.cursor, q.limit),
            ) + '\n'
          );
        } catch {
          yield (
            JSON.stringify({
              ...local,
              countComplete: false,
              countEstimated: true,
              partial: true,
              partialReason: 'failed',
            }) + '\n'
          );
        }
      }
      return res.type('application/x-ndjson').send(Readable.from(pages()));
    }
    if (q.remote === '1') return engine.search(account, q.q, q.cursor, q.limit);
    return store.page(account, `search:${q.q}`, q.cursor, q.limit);
  });
  app.get<Route>('/api/:account/threads/:id', (req) =>
    engine.open(req.params.account, req.params.id),
  );
  app.get<Route>(
    '/api/:account/attachments/:messageId/:attachmentId',
    async (req, res) => {
      const { account, messageId, attachmentId } = req.params;
      const m = store.message(account, messageId);
      const a =
        m?.attachments.find(
          (x) => x.id === attachmentId || x.contentId === attachmentId,
        ) || store.get<Attachment>('kv', account, 'upload:' + attachmentId);
      if (!a || a.messageId !== messageId)
        throw new Fault(404, 'Attachment not found');
      const path = await engine.attachment(account, messageId, a.id);
      res
        .header('Content-Security-Policy', "default-src 'none'; sandbox")
        .header(
          'Content-Disposition',
          "attachment; filename*=UTF-8''" + encodeURIComponent(a.filename),
        );
      return res.type(a.mimeType).send(createReadStream(path));
    },
  );
  app.addContentTypeParser('application/octet-stream', (_req, stream, cb) =>
    cb(null, stream),
  );
  app.post<Route>(
    '/api/:account/attachments',
    { bodyLimit: uploadLimit },
    async (req) => {
      const { account } = req.params;
      const q = z
        .object({
          filename: z.string().min(1),
          mimeType: z
            .string()
            .regex(/^[\w.+-]+\/[\w.+-]+$/)
            .default('application/octet-stream'),
          contentId: z.string().optional(),
        })
        .parse(req.query);
      if (!(req.body instanceof Readable))
        throw new Fault(415, 'Send binary attachment bytes');
      const id = randomUUID(),
        messageId = 'upload';
      const path = cachePath(cache, account, messageId, id);
      if (Number(req.headers['content-length']) > uploadLimit)
        throw new Fault(413, 'Attachment too large');
      let size = 0;
      try {
        await pipeline(
          Readable.from(req.body.iterator({ destroyOnReturn: false })),
          new Transform({
            transform(chunk, _encoding, cb) {
              size += chunk.length;
              cb(
                size > uploadLimit
                  ? new Fault(413, 'Attachment too large')
                  : null,
                chunk,
              );
            },
          }),
          createWriteStream(path, { mode: 0o600, flags: 'wx' }),
        );
      } catch (error) {
        await rm(path, { force: true });
        throw error;
      }
      const a: Attachment = {
        ...q,
        id,
        messageId,
        size,
        isInline: !!q.contentId,
        url: '/api/' + account + '/attachments/upload/' + id,
      };
      store.put('kv', account, 'upload:' + id, a);
      return a;
    },
  );
  app.post<Route>('/api/:account/modifiers', async (req) => {
    const m = schema.modifier.parse(req.body);
    checked(req.params.account, m);
    if (m.type === 'saveDraft') checked(m.accountId, m.draft);
    return engine.enqueue(m);
  });
  const accessibleJob = (id: string) => {
    const job = engine.getJob(id);
    if (!store.get('accounts', '', job.modifier.accountId))
      throw new Fault(404, 'Modifier not found');
    return job;
  };
  app.get<Route>('/api/modifiers/:id', async (req) =>
    accessibleJob(req.params.id),
  );
  app.delete<Route>('/api/modifiers/:id', async (req) =>
    engine.cancel(accessibleJob(req.params.id).id),
  );
  app.get<Route>('/api/:account/drafts', async (req) =>
    store.all<Draft>('drafts', req.params.account),
  );
  app.post<Route>('/api/:account/drafts', async (req) => {
    const d = schema.draft.parse(req.body);
    checked(req.params.account, d);
    return engine.enqueue({
      type: 'saveDraft',
      accountId: d.accountId,
      draft: d,
    });
  });
  function updateShare(
    a: string,
    path: z.infer<typeof schema.unshareDraft>['path'],
    share?: Pick<ShareDraftRequest, 'name' | 'add'>,
  ) {
    const result = store.setDraftShare(a, path, share);
    emit({ type: 'threads.changed', accountId: a, threadIds: [path.threadId] });
    return result;
  }
  app.post<Route>('/api/:account/drafts/share', async (req) => {
    const body = schema.shareDraft.parse(req.body);
    return updateShare(req.params.account, body.path, body);
  });
  app.post<Route>('/api/:account/drafts/unshare', async (req) =>
    updateShare(req.params.account, schema.unshareDraft.parse(req.body).path),
  );
  app.get<Route>('/api/:account/labels', async (req) =>
    store.labels(req.params.account),
  );
  app.post<Route>('/api/:account/labels', async (req) => {
    const name = z
      .object({
        name: schema.labelName,
        color: z.object({ background: z.string(), text: z.string() }).nullish(),
      })
      .parse(req.body);
    return engine.enqueue({
      type: 'createLabel',
      accountId: req.params.account,
      ...name,
    });
  });
  app.get<Route>('/api/:account/contacts/:email', async (req) =>
    store.profile(req.params.account, req.params.email.trim().toLowerCase()),
  );
  app.get<Route>('/api/:account/contacts/:email/threads', async (req) => {
    const q = schema.paging.parse({ limit: 5, ...(req.query as object) });
    return store.page(
      req.params.account,
      `contact:${req.params.email.trim().toLowerCase()}`,
      q.cursor,
      q.limit,
    );
  });
  app.get<Route>('/api/:account/contacts', async (req) =>
    store.contacts(req.params.account, schema.paging.parse(req.query).q),
  );
  app.post<Route>('/api/:account/contacts', async (req) => {
    const person = z
      .object({
        email: z.email(),
        name: z.string().optional(),
        avatarUrl: z.url().optional(),
        company: z.string().optional(),
        title: z.string().optional(),
        location: z.string().optional(),
      })
      .parse(req.body);
    return store.contact(req.params.account, person.email, person);
  });
  app.post<Route>('/api/:account/contacts/import', async (req) => {
    await engine.importContacts(req.params.account);
    return { ok: true };
  });
  app.get<Route>('/api/:account/snippets', async (req) => [
    ...store.all<Snippet>('snippets', ''),
    ...store.all<Snippet>('snippets', req.params.account),
  ]);
  app.get<Route>('/api/:account/splits', async (req) =>
    store
      .all<SplitInbox>('splits', req.params.account)
      .sort((a, b) => a.position - b.position),
  );
  app.get<Route>(
    '/api/:account/sync',
    async (req) => engine.status.get(req.params.account) ?? { phase: 'idle' },
  );
  app.post<Route>('/api/:account/sync', async (req) => {
    engine.wake(req.params.account);
    return { ok: true };
  });
  app.addHook('preClose', async () => {
    for (const c of ws.clients) c.terminate();
    ws.close();
  });
  app.addHook('onClose', async () => {
    await engine.stop();
    store.db.close();
    lock.close();
  });
  return { app, auth, store, engine };
}
