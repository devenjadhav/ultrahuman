import { access, rename, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type {
  Account,
  Draft,
  ListId,
  MailProvider,
  Modifier,
  ProviderFactory,
  QueuedModifier,
  ServerEvent,
  SyncStatus,
  ThreadMeta,
} from './types.js';
import { Fault } from './types.js';
import { Store, type Job } from './store.js';
import { cachePath, transient } from './gmail.js';

interface Checkpoint {
  start: string;
  initial: boolean;
  page?: string;
  done: number;
  labelsAt: number;
  lastSyncedAt?: number;
}
function publicJob(job: Job): QueuedModifier {
  const {
    targets,
    next,
    original,
    knownMessages,
    bulkTotal,
    digestArchive,
    wakeAt,
    scheduledAt,
    ...value
  } = job;
  return {
    ...value,
    modifier: original ?? value.modifier,
    ...(bulkTotal === undefined
      ? {}
      : {
          progress: {
            total: bulkTotal,
            completed:
              job.status === 'done'
                ? bulkTotal
                : bulkTotal - job.targets.length,
          },
        }),
  };
}
export class Engine {
  readonly disconnecting = new Set<string>();
  async disconnect(
    a: string,
    force: boolean,
    removeCredentials: () => Promise<void>,
  ) {
    if (this.disconnecting.has(a))
      throw new Fault(409, 'Account removal already in progress');
    this.disconnecting.add(a);
    try {
      while (this.syncing.has(a)) await new Promise((r) => setTimeout(r, 10));
      await Promise.allSettled([
        this.lanes.get(a),
        this.imports.get(a),
        ...this.downloads.values(),
      ]);
      const pending = this.store.jobs(a);
      const scheduled = this.store
        .all<Draft>('drafts', a)
        .filter((d) => d.scheduledSendAt);
      if (!force && (pending.length || scheduled.length)) {
        const sends = new Set(scheduled.map((d) => d.id));
        for (const { modifier } of pending)
          if (modifier.type === 'sendDraft') sends.add(modifier.draftId);
        throw new Fault(409, 'Account has pending work', {
          pendingModifiers: pending.length,
          pendingSends: sends.size,
        });
      }
      await removeCredentials();
      this.store.db.transaction(() => {
        for (const job of pending)
          this.store.finish(job, 'Account disconnected');
        for (const draft of this.store.all<Draft>('base_drafts', a))
          if (draft.scheduledSendAt) {
            this.store.put('base_drafts', a, draft.id, {
              ...draft,
              scheduledSendAt: null,
            });
            this.store.projectDraft(a, draft.id);
          }
        this.store.del('accounts', '', a);
      })();
      this.providers.delete(a);
      this.status.delete(a);
      this.due.delete(a);
      this.failures.delete(a);
      this.emit({ type: 'accounts.changed', accountId: a });
    } finally {
      this.disconnecting.delete(a);
    }
  }
  providerTask<T>(a: string, action: (provider: MailProvider) => Promise<T>) {
    if (this.disconnecting.has(a))
      throw new Fault(409, 'Account removal in progress');
    return this.lane(a, () => action(this.provider(a)));
  }
  private providers = new Map<string, MailProvider>();
  private lanes = new Map<string, Promise<unknown>>();
  private syncing = new Set<string>();
  private imports = new Map<string, Promise<void>>();
  private searches = new Map<
    string,
    { ids: Set<string>; next?: string; exhausted: boolean; expires: number }
  >();
  private downloads = new Map<string, Promise<string>>();
  private due = new Map<string, number>();
  private failures = new Map<string, number>();
  private running = false;
  private timer?: NodeJS.Timeout;
  readonly status = new Map<string, SyncStatus>();
  constructor(
    readonly store: Store,
    readonly factory: ProviderFactory,
    readonly emit: (e: ServerEvent) => void,
    readonly cache: string,
    readonly poll = 30000,
  ) {
    store.db.exec(
      'CREATE TABLE IF NOT EXISTS rescan_stale(account TEXT,id TEXT,PRIMARY KEY(account,id))',
    );
  }
  provider(id: string) {
    let p = this.providers.get(id);
    if (!p) {
      const account = this.store.get<Account>('accounts', '', id);
      if (!account) throw new Fault(404, 'Account not found');
      p = this.factory(account);
      this.providers.set(id, p);
    }
    return p;
  }
  private lane<T>(id: string, fn: () => Promise<T>) {
    const prev = this.lanes.get(id) ?? Promise.resolve();
    const next = prev
      .catch(() => {})
      .then(fn)
      .finally(() => {
        if (this.lanes.get(id) === next) this.lanes.delete(id);
      });
    this.lanes.set(id, next);
    return next;
  }
  private report(a: string, status: SyncStatus) {
    this.status.set(a, status);
    this.emit({ type: 'sync.status', accountId: a, status });
  }
  private changed(a: string, ids: string[]) {
    if (ids.length)
      this.emit({ type: 'threads.changed', accountId: a, threadIds: ids });
  }
  private event(j: Job) {
    if (j.bulkTotal !== undefined)
      this.emit({
        type: 'bulk.progress',
        accountId: j.modifier.accountId,
        id: j.id,
        total: j.bulkTotal,
        completed:
          j.status === 'done' ? j.bulkTotal : j.bulkTotal - j.targets.length,
      });
    if (j.modifier.type === 'createLabel')
      this.emit({ type: 'labels.changed', accountId: j.modifier.accountId });
    this.changed(j.modifier.accountId, j.targets);
    this.emit({
      type: 'modifier.status',
      id: j.id,
      status: j.status,
      error: j.lastError,
    });
  }
  enqueue(m: Modifier) {
    const previous = this.store.jobs(m.accountId).at(-1);
    const j = this.store.enqueue(m);
    if (previous && this.store.job(previous.id)?.status === 'done')
      this.emit({ type: 'modifier.status', id: previous.id, status: 'done' });
    this.event(j);
    return { id: j.id };
  }
  async bulk(
    a: string,
    target: import('@ultrahuman/core').BulkSelectionTarget,
    modifier: Extract<Modifier, { threadIds: string[] }>,
  ) {
    const ids = new Set<string>();
    const excluded = new Set(target.exclude);
    let cursor: string | undefined;
    do {
      const page = target.listId.startsWith('search:')
        ? await this.search(a, target.listId.slice(7), cursor, 200)
        : this.store.page(a, target.listId, cursor, 200);
      if (page.partial) throw new Fault(503, 'Bulk search incomplete');
      for (const t of page.threads) {
        const c = target.cutoff;
        if (
          c &&
          (t.lastMessageAt > c.lastMessageAt ||
            (t.lastMessageAt === c.lastMessageAt && t.id > c.id))
        )
          continue;
        if (
          (target.keepUnread && t.unreadCount) ||
          (target.keepStarred && t.isStarred)
        )
          continue;
        if (!excluded.has(t.id)) ids.add(t.id);
      }
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    for (const id of target.include ?? []) ids.add(id);
    const j = this.store.db.transaction(() => {
      const archive =
        modifier.type === 'modifyLabels' &&
        !modifier.add.length &&
        modifier.remove.length === 1 &&
        modifier.remove[0] === 'INBOX' &&
        !modifier.cancelReminder &&
        modifier.assignSplit === undefined;
      const undoMessages = archive
        ? [...ids].flatMap((id) =>
            this.store
              .messages(a, id)
              .filter((m) => m.labelIds.includes('INBOX'))
              .map((m) => m.id),
          )
        : [];
      const job = this.store.enqueue(
        { ...modifier, threadIds: [...ids] },
        false,
      );
      job.bulkTotal = ids.size;
      if (!ids.size) job.status = 'done';
      this.store.write(job);
      this.store.db
        .prepare('DELETE FROM bulk_history WHERE expires<=?')
        .run(Date.now());
      this.store.db
        .prepare('INSERT INTO bulk_history VALUES(?,?,?,?,NULL)')
        .run(
          a,
          job.id,
          Date.now() + 7 * 86400000,
          JSON.stringify(undoMessages),
        );
      return job;
    })();
    this.event(j);
    return { id: j.id };
  }
  bulkHistory(a: string): import('@ultrahuman/core').BulkHistoryEntry[] {
    const rows = this.store.db
      .prepare(
        'SELECT id,expires,json_array_length(messages) count,undo FROM bulk_history WHERE account=? AND expires>? ORDER BY expires DESC,rowid DESC',
      )
      .all(a, Date.now()) as {
      id: string;
      expires: number;
      count: number;
      undo: string | null;
    }[];
    return rows.map((row) => {
      const job = this.getJob(row.id);
      return {
        id: job.id,
        createdAt: job.createdAt,
        expiresAt: row.expires,
        status: job.status,
        ...job.progress!,
        canUndo: job.status === 'done' && row.count > 0 && !row.undo,
        undoJobId: row.undo ?? undefined,
      };
    });
  }
  undoBulk(a: string, id: string) {
    const job = this.store.db.transaction(() => {
      const row = this.store.db
        .prepare(
          'SELECT messages,undo FROM bulk_history WHERE account=? AND id=? AND expires>?',
        )
        .get(a, id, Date.now()) as
        { messages: string; undo: string | null } | undefined;
      if (!row) throw new Fault(404, 'Bulk action unavailable');
      if (row.undo) return this.store.job(row.undo)!;
      const snapshot = JSON.parse(row.messages) as string[];
      if (!snapshot.length || this.getJob(id).status !== 'done')
        throw new Fault(409, 'Bulk action cannot be undone');
      const messageIds = snapshot.filter((mid) => {
        const m = this.store.message(a, mid);
        return (
          m && !m.labelIds.some((l) => ['INBOX', 'SPAM', 'TRASH'].includes(l))
        );
      });
      const j = this.store.enqueue({
        type: 'modifyMessageLabels',
        accountId: a,
        messageIds,
        add: ['INBOX'],
        remove: [],
      });
      if (!messageIds.length) {
        j.status = 'done';
        this.store.write(j);
      }
      this.store.db
        .prepare('UPDATE bulk_history SET undo=? WHERE account=? AND id=?')
        .run(j.id, a, id);
      return j;
    })();
    this.event(job);
    return { id: job.id };
  }
  cancel(id: string) {
    const j = this.store.job(id);
    if (!j) throw new Fault(404, 'Modifier not found');
    if (j.status === 'failed' && j.lastError === 'Cancelled')
      return { ...publicJob(j), cancelled: true as const };
    if (j.status !== 'pending' || j.attempts)
      throw new Fault(409, 'Modifier replay already started');
    this.store.finish(j, 'Cancelled');
    this.event(j);
    return { ...publicJob(j), cancelled: true as const };
  }
  getJob(id: string) {
    const j = this.store.job(id);
    if (!j) throw new Fault(404, 'Modifier not found');
    return publicJob(j);
  }
  async replayOne(a: string) {
    return this.lane(a, () => this.replay(a));
  }
  private async replay(a: string) {
    const j = this.store.jobs(a)[0];
    if (!j || j.next > Date.now()) return false;
    const m = j.modifier;
    j.status = 'inflight';
    j.attempts++;
    this.store.write(j);
    this.emit({ type: 'modifier.status', id: j.id, status: j.status });
    try {
      const did =
        m.type === 'saveDraft'
          ? m.draft.id
          : 'draftId' in m
            ? m.draftId
            : undefined;
      const draft = did
        ? this.store.get<Draft>('base_drafts', a, did)
        : undefined;
      const source = m.type === 'saveDraft' ? m.draft : draft;
      const parentId =
        m.type === 'unsubscribe' ? m.messageId : source?.inReplyToMessageId;
      const parent = parentId
        ? this.store.message(a, parentId)
        : source?.threadId
          ? this.store
              .messages(a, source.threadId)
              .filter((m) => !m.isDraft)
              .at(-1)
          : undefined;
      const context = {
        key: j.id,
        retry: j.attempts > 1,
        beginOneClick: () => {
          if (this.store.get('kv', a, 'oneClick:' + j.id))
            throw new Fault(409, 'Prior one-click delivery unconfirmed');
          this.store.put('kv', a, 'oneClick:' + j.id, true);
        },
        draft,
        parent,
        attachment: (mid: string, id: string) => this.attachment(a, mid, id),
      };
      const p = this.provider(a);
      if (
        m.type === 'sendDraft' &&
        !m.sendAt &&
        j.scheduledAt &&
        this.store.get('kv', a, 'abortedSchedule:' + m.draftId) ===
          j.scheduledAt
      )
        throw new Fault(409, 'Scheduled delivery cancelled after reply');
      if (
        m.type === 'sendDraft' &&
        !m.sendAt &&
        draft?.scheduledSendAt &&
        draft.abortOnReply &&
        draft.threadId
      ) {
        const tid = draft.threadId;
        const remote = await p.threads([tid]);
        if (!remote.has(tid))
          throw new Fault(404, 'Conditional delivery thread unavailable');
        const baseline =
          this.store.get<Record<string, string[]>>(
            'kv',
            a,
            'sendBaseline:' + draft.id,
          )?.[tid] ?? draft.updatedAt;
        if (
          (remote.get(tid) ?? []).some((msg) =>
            this.store.isReply(a, msg, baseline),
          )
        ) {
          this.store.db.transaction(() => {
            this.store.put('base_drafts', a, draft.id, {
              ...draft,
              scheduledSendAt: null,
            });
            this.store.finish(j, 'Scheduled delivery cancelled after reply');
          })();
          this.event(j);
          return true;
        }
      }
      // Checkpoint each acknowledged target. A rejected later target can then roll back independently.
      if ('threadIds' in m || 'messageIds' in m) {
        const ids = 'threadIds' in m ? m.threadIds : m.messageIds;
        while (ids.length > 1) {
          j.original ??= structuredClone(m);
          const id = ids[0]!,
            one =
              'threadIds' in m
                ? { ...m, threadIds: [id] }
                : { ...m, messageIds: [id] };
          await p.replay(one, context);
          // A message may have vanished from the mailbox since enqueue; never let a
          // lookup failure become a retried-forever exception at the head of the queue.
          const tid =
            'threadIds' in m ? id : this.store.message(a, id)?.threadId;
          this.store.db.transaction(() => {
            const accepted = { ...j, targets: tid ? [tid] : [], modifier: one };
            this.store.finish(accepted);
            ids.shift();
            j.targets =
              'threadIds' in m
                ? [...ids]
                : [
                    ...new Set(
                      ids.flatMap((i) => {
                        const t = this.store.message(a, i)?.threadId;
                        return t ? [t] : [];
                      }),
                    ),
                  ];
            this.store.write(j);
            if (tid) this.store.project(a, tid);
          })();
          if (j.bulkTotal !== undefined)
            this.emit({
              type: 'bulk.progress',
              accountId: a,
              id: j.id,
              total: j.bulkTotal,
              completed: j.bulkTotal - j.targets.length,
            });
          if (tid) this.changed(a, [tid]);
        }
      }
      const result = await p.replay(m, context);
      this.store.finish(j, undefined, result);
      this.store.recordInboxZero(a);

      if (m.type === 'sendDraft' && !m.sendAt) this.due.set(a, 0);
    } catch (e) {
      const status = e instanceof Fault ? e.statusCode : 503;
      if (transient(status) || status === 401) {
        j.status = 'pending';
        j.lastError = 'Provider unavailable (' + status + ')';
        j.next =
          Date.now() +
          Math.min(300000, 1000 * 2 ** Math.min(j.attempts, 8)) +
          Math.random() * 500;
        this.store.write(j);
      } else
        this.store.db.transaction(() => {
          this.store.finish(
            j,
            e instanceof Fault ? e.message : 'Provider rejected modifier',
          );
          if (
            m.type === 'sendDraft' &&
            !m.sendAt &&
            !(
              e instanceof Fault &&
              e.message === 'Scheduled delivery cancelled after reply'
            )
          ) {
            this.store.put(
              'kv',
              a,
              'sendFailed:' + m.draftId,
              j.lastError ?? true,
            );
            this.store.refresh(j);
          }
        })();
    }
    this.event(j);
    return true;
  }
  async syncPage(a: string) {
    return this.lane(a, () => this.sync(a));
  }
  private async sync(a: string) {
    const p = this.provider(a),
      s = this.store;
    let cp = s.get<Checkpoint>('sync', a, 'checkpoint');
    if (!cp) {
      cp = { start: await p.profile(), initial: true, done: 0, labelsAt: 0 };
      s.db.transaction(() => {
        s.db
          .prepare(
            'INSERT OR IGNORE INTO rescan_stale SELECT DISTINCT account,thread_id FROM messages WHERE account=?',
          )
          .run(a);
        s.put('sync', a, 'checkpoint', cp);
      })();
    }
    const phase = cp.initial ? 'initial' : 'incremental';
    this.report(a, {
      phase,
      progress: { done: cp.done },
      lastSyncedAt: cp.lastSyncedAt,
    });
    if (Date.now() - cp.labelsAt >= 300000 || !cp.labelsAt) {
      const labels = await p.labels();
      s.db.transaction(() => {
        s.db.prepare('DELETE FROM labels WHERE account=?').run(a);
        for (const l of labels) s.put('labels', a, l.id, l);
        cp.labelsAt = Date.now();
        s.put('sync', a, 'checkpoint', cp);
      })();
      this.emit({ type: 'labels.changed', accountId: a });
    }
    let page;
    try {
      page = cp.initial
        ? await p.list(cp.page)
        : await p.history(cp.start, cp.page);
    } catch (e) {
      if (
        e instanceof Fault &&
        ((e.statusCode === 404 && !cp.initial) ||
          (e.statusCode === 400 && cp.page))
      ) {
        if (!cp.initial && e.statusCode === 400) {
          delete cp.page;
          cp.done = 0;
          s.put('sync', a, 'checkpoint', cp);
        } else s.del('sync', a, 'checkpoint');
        return true;
      }
      throw e;
    }
    const data = await p.threads(page.ids);
    const changed = [...page.ids];
    s.db.transaction(() => {
      for (const id of page.ids) {
        s.update(a, id, data.get(id) ?? []);
        s.db
          .prepare('DELETE FROM rescan_stale WHERE account=? AND id=?')
          .run(a, id);
      }
      cp.done += page.ids.length;
      cp.page = page.next;
      if (!page.next) {
        if (cp.initial) {
          for (const id of s.db
            .prepare('SELECT id FROM rescan_stale WHERE account=?')
            .pluck()
            .all(a) as string[]) {
            s.update(a, id, []);
            changed.push(id);
          }
          s.db.prepare('DELETE FROM rescan_stale WHERE account=?').run(a);
          cp.initial = false;
        } else if ('historyId' in page && typeof page.historyId === 'string') {
          cp.start = page.historyId;
          cp.lastSyncedAt = Date.now();
        }
        cp.done = 0;
      }
      s.put('sync', a, 'checkpoint', cp);
    })();
    this.changed(a, changed);
    if (phase === 'incremental' && !page.next) this.store.recordInboxZero(a);
    if (phase === 'incremental' && !page.next)
      this.report(a, { phase: 'idle', lastSyncedAt: cp.lastSyncedAt });
    return !!page.next || phase === 'initial';
  }
  async open(a: string, id: string) {
    const project = () => {
      const thread = this.store.db.transaction(() =>
        this.store.project(a, id, true),
      )();
      if (!thread) throw new Fault(404, 'Thread not found');
      return thread;
    };
    if (
      !id.startsWith('draft:') &&
      this.store.full(a, id) &&
      !this.store.messages(a, id).some(
        (m) => m.isDraft && !this.store.hasDraftLink(a, m.id),
      )
    ) {
      if (!this.store.get('accounts', '', a)) throw new Fault(404, 'Account not found');
      return project();
    }
    return this.lane(a, async () => {
      if (!this.store.full(a, id) && !id.startsWith('draft:')) {
        try {
          const remote = await this.provider(a).threads([id], true);
          this.store.update(a, id, remote.get(id) ?? [], true);
        } catch (e) {
          if (!this.store.messages(a, id).length) throw e;
        }
      }
      const p = this.provider(a);
      if (p.draftId && this.store.full(a, id)) {
        for (const m of this.store.messages(a, id)) {
          if (m.isDraft && !this.store.hasDraftLink(a, m.id)) {
            const did = await p.draftId(m);
            if (did) this.store.importDraft(m, did);
          }
        }
      }
      return project();
    });
  }
  search(a: string, q: string, cursor: string | undefined, limit: number) {
    return this.lane(a, async () => {
      const key = JSON.stringify([a, q]),
        list: ListId = `search:${q}`;
      for (const [k, v] of this.searches)
        if (v.expires < Date.now()) this.searches.delete(k);
      let state = this.searches.get(key);
      if (!state || !cursor) {
        state = {
          ids: new Set(),
          exhausted: false,
          expires: Date.now() + 120000,
        };
        this.searches.set(key, state);
        if (this.searches.size > 64)
          this.searches.delete(this.searches.keys().next().value!);
      }
      state.expires = Date.now() + 120000;
      const page = () =>
        this.store.page(a, list, cursor, limit, [...state.ids]);
      let result = page();
      while (!state.exhausted) {
        // Once there is a provider hit older than the local page boundary, subsequent
        // provider pages cannot change that page. The next cursor continues both sources.
        const last = result.threads.at(-1);
        if (last && result.nextCursor && state.ids.size) {
          const oldest = this.store.db
            .prepare(
              'SELECT min(sort) FROM threads WHERE account=? AND id IN (SELECT value FROM json_each(?))',
            )
            .pluck()
            .get(a, JSON.stringify([...state.ids])) as number | null;
          if (oldest !== null && oldest < last.lastMessageAt) break;
        }
        try {
          const p = this.provider(a),
            batch = await p.list(state.next, q);
          const data = await p.threads(batch.ids);
          this.store.db.transaction(() => {
            for (const [id, ms] of data) this.store.update(a, id, ms);
          })();
          for (const id of data.keys()) state.ids.add(id);
          state.next = batch.next;
          state.exhausted = !batch.next;
        } catch (e) {
          if (e instanceof Fault && e.statusCode === 400) throw e;
          return {
            ...result,
            partial: true,
            countComplete: false,
            countEstimated: true,
            partialReason:
              e instanceof Fault ? ('failed' as const) : ('offline' as const),
          };
        }
        result = page();
      }
      return state.exhausted
        ? result
        : { ...result, countComplete: false, countEstimated: true };
    });
  }
  attachment(a: string, mid: string, id: string) {
    const path = cachePath(this.cache, a, mid, id);
    const active = this.downloads.get(path);
    if (active) return active;
    const task = (async () => {
      try {
        await access(path);
        return path;
      } catch {}
      if (!this.store.message(a, mid)?.attachments.some((x) => x.id === id))
        throw new Fault(404, 'Attachment not found');
      const tmp = path + '.' + randomUUID();
      try {
        await this.provider(a).download(mid, id, tmp);
        await rename(tmp, path);
      } finally {
        await rm(tmp, { force: true });
      }
      return path;
    })().finally(() => this.downloads.delete(path));
    this.downloads.set(path, task);
    return task;
  }
  schedule(a: string, now = Date.now()) {
    const s = this.store;
    const digest = s.get<{ due: number; threads: Record<string, string> }>(
      'kv',
      a,
      'archiveDigest',
    );
    if (digest && digest.due <= now) {
      const jobs = s.db.transaction(() => {
        s.del('kv', a, 'archiveDigest');
        const account = s.get<Account>('accounts', '', a);
        if (
          !account ||
          !s.get<import('@ultrahuman/core').ArchivePolicy>(
            'kv',
            a,
            'autoArchive',
          )?.digest
        )
          return [];
        const subject = Object.values(digest.threads)
          .map(
            (text) =>
              '<li>' +
              text
                .replaceAll('&', '&amp;')
                .replaceAll('<', '&lt;')
                .replaceAll('>', '&gt;') +
              '</li>',
          )
          .join('');
        const draft: Draft = {
          id: randomUUID(),
          kind: 'new',
          accountId: a,
          from: { email: account.email },
          to: [{ email: account.email }],
          cc: [],
          bcc: [],
          attachments: [],
          updatedAt: now,
          subject: 'Your Auto Archive digest',
          bodyHtml: '<ul>' + subject + '</ul>',
        };
        return [
          s.enqueue({ type: 'saveDraft', accountId: a, draft }),
          s.enqueue({ type: 'sendDraft', accountId: a, draftId: draft.id }),
        ];
      })();
      for (const j of jobs) this.event(j);
    }
    // Materialized lists index the small working set of sleeping/scheduled threads.
    const snoozes = s.db
      .prepare(
        "SELECT t.json FROM list_ids l JOIN threads t ON t.account=l.account AND t.id=l.thread_id WHERE l.account=? AND l.list='snoozed' AND json_extract(t.json,'$.meta.snoozedUntil')<=?",
      )
      .all(a, now) as { json: string }[];
    for (const row of snoozes) {
      const id = JSON.parse(row.json).id as string;
      const wake = s.db.transaction(() => {
        const at = JSON.parse(row.json).meta.snoozedUntil as number;
        if (s.get<number>('kv', a, 'wakeAttempt:' + id) === at) return;
        s.put('kv', a, 'wakeAttempt:' + id, at);
        const job = s.enqueue({
          type: 'modifyLabels',
          accountId: a,
          threadIds: [id],
          add: ['INBOX', 'UNREAD'],
          remove: [],
        });
        job.wakeAt = at;
        s.write(job);
        return job;
      })();
      if (wake) this.event(wake);
    }
    const reminders = s.db
      .prepare(
        "SELECT id FROM threads WHERE account=? AND json_extract(json,'$.meta.reminder.at')<=? AND NOT EXISTS(SELECT 1 FROM kv WHERE account=threads.account AND id='notified:'||threads.id AND json_extract(kv.json,'$')=json_extract(threads.json,'$.meta.reminder.at'))",
      )
      .all(a, now) as { id: string; json: string }[];
    for (const { id } of reminders) {
      const t = s.db.transaction(() => s.project(a, id, true))(),
        last = t?.messages?.at(-1);
      if (!t || !last || !t.meta.reminder || t.meta.reminder.at > now) continue;
      s.put('kv', a, 'notified:' + id, t.meta.reminder.at);
      this.changed(a, [id]);
      this.emit({
        type: 'notification',
        accountId: a,
        threadId: id,
        messageId: last.id,
        title: t.subject,
        body: t.snippet,
      });
    }
    const scheduled = s.db
      .prepare(
        "SELECT json FROM drafts WHERE account=? AND json_extract(json,'$.scheduledSendAt')<=?",
      )
      .all(a, now) as { json: string }[];
    for (const row of scheduled) {
      const d = JSON.parse(row.json) as Draft;
      if (!s.get('kv', a, 'sendFailed:' + d.id)) {
        const job = s.enqueue({
          type: 'sendDraft',
          accountId: a,
          draftId: d.id,
        });
        this.event(job);
      }
    }
  }
  importContacts(a: string) {
    const active = this.imports.get(a);
    if (active) return active;
    const task = (async () => {
      for await (const c of this.provider(a).contacts())
        this.store.contact(a, c.email, c);
      this.store.put('kv', a, 'peopleAt', Date.now());
    })().finally(() => this.imports.delete(a));
    this.imports.set(a, task);
    return task;
  }
  wake(a: string) {
    this.due.set(a, 0);
    if (this.running) this.tick();
  }
  private tick() {
    for (const { id: a } of this.store.all<Account>('accounts', '')) {
      if (this.disconnecting.has(a) || this.syncing.has(a)) continue;
      this.syncing.add(a);
      void (async () => {
        this.schedule(a);
        // Drain ready modifiers rather than one per second; replayOne returns false
        // once the queue is empty or its head is backing off.
        for (let n = 0; n < 25 && (await this.replayOne(a)); n++);
        if (Date.now() >= (this.due.get(a) ?? 0)) {
          const more = await this.syncPage(a);
          this.failures.delete(a);
          this.due.set(a, Date.now() + (more ? 0 : this.poll));
          if (
            !more &&
            Date.now() - (this.store.get<number>('kv', a, 'peopleAt') ?? 0) >
              86400000
          ) {
            this.store.put('kv', a, 'peopleAt', Date.now() - 86400000 + 300000);
            void this.importContacts(a).catch(() => {});
          }
        }
      })()
        .catch(() => {
          const failures = (this.failures.get(a) ?? 0) + 1;
          this.failures.set(a, failures);
          this.due.set(
            a,
            Date.now() + Math.min(300000, 1000 * 2 ** Math.min(failures, 8)),
          );
          this.report(a, {
            phase: 'error',
            error: 'Sync failed. Retrying automatically.',
          });
        })
        .finally(() => this.syncing.delete(a));
    }
  }
  start() {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => this.tick(), 1000);
    this.tick();
  }
  async stop() {
    this.running = false;
    clearInterval(this.timer);
    while (this.syncing.size) await new Promise((r) => setTimeout(r, 20));
    await Promise.allSettled([
      ...this.lanes.values(),
      ...this.downloads.values(),
      ...this.imports.values(),
    ]);
  }
}
