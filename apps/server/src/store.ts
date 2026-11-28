import { localSearch } from './search.js';
import { arrivalActions } from './automation.js';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import type {
  Account,
  Contact,
  Draft,
  DraftShareState,
  DraftShareResponse,
  ShareDraftRequest,
  ListId,
  ListPage,
  Message,
  Modifier,
  QueuedModifier,
  ReplayResult,
  SplitInbox,
  Thread,
  ThreadMeta,
} from './types.js';
import { Fault } from './types.js';
import {
  aggregate,
  maxStoredBodyBytes,
  limitBody,
  apply,
  draftMessage,
  fields,
  membership,
} from './model.js';

type Collection =
  | 'accounts'
  | 'labels'
  | 'base_drafts'
  | 'drafts'
  | 'snippets'
  | 'splits'
  | 'sync'
  | 'thread_meta'
  | 'kv';
const collections: Collection[] = [
  'accounts',
  'labels',
  'base_drafts',
  'drafts',
  'snippets',
  'splits',
  'sync',
  'thread_meta',
  'kv',
];
export type Job = QueuedModifier & {
  targets: string[];
  next: number;
  original?: Modifier;
  wakeAt?: number;
  scheduledAt?: number;
  bulkTotal?: number;
  digestArchive?: boolean;
  knownMessages?: Record<string, string[]>;
};
const unpack = <T>(row: unknown): T | undefined =>
  row ? JSON.parse((row as { json: string }).json) : undefined;
export function score(
  sent: number,
  received: number,
  last: number,
  now = Date.now(),
) {
  return (
    (4 * Math.log1p(sent) + Math.log1p(received)) /
    (1 + Math.max(0, now - last) / (30 * 86400000))
  );
}
export class Store {
  db: Database.Database;
  constructor(path: string) {
    this.db = new Database(path);
    this.db.pragma('journal_mode=WAL');
    this.db.function('frecency', (sent, received, last) =>
      score(Number(sent), Number(received), Number(last)),
    );
    this.db.transaction(() => {
      for (const t of collections)
        this.db.exec(
          'CREATE TABLE IF NOT EXISTS ' +
            t +
            '(account TEXT,id TEXT,json TEXT NOT NULL, PRIMARY KEY(account,id))',
        );
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS bulk_history(account TEXT,id TEXT PRIMARY KEY,expires INTEGER,messages TEXT,undo TEXT);
        CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY,applied_at INTEGER);
        INSERT OR IGNORE INTO migrations VALUES(1,unixepoch());
        CREATE TABLE IF NOT EXISTS threads(account TEXT,id TEXT,json TEXT,sort INTEGER,unread INTEGER,has_attachments INTEGER,PRIMARY KEY(account,id));
        CREATE TABLE IF NOT EXISTS messages(account TEXT,id TEXT,thread_id TEXT,timestamp INTEGER,json TEXT,full INTEGER,PRIMARY KEY(account,id));
        CREATE INDEX IF NOT EXISTS by_thread ON messages(account,thread_id,timestamp);
        CREATE TABLE IF NOT EXISTS draft_links(account TEXT,draft TEXT,message TEXT,thread TEXT,PRIMARY KEY(account,draft),UNIQUE(account,message));
        CREATE TABLE IF NOT EXISTS draft_shares(
          account TEXT NOT NULL, id TEXT NOT NULL, thread_id TEXT NOT NULL, json TEXT NOT NULL,
          PRIMARY KEY(account,id), UNIQUE(account,thread_id)
        );
        CREATE TABLE IF NOT EXISTS lists(account TEXT,id TEXT,PRIMARY KEY(account,id));
        CREATE TABLE IF NOT EXISTS list_ids(account TEXT,list TEXT,thread_id TEXT,sort INTEGER,PRIMARY KEY(account,thread_id,list));
        CREATE INDEX IF NOT EXISTS list_page ON list_ids(account,list,sort DESC,thread_id DESC);
        CREATE VIRTUAL TABLE IF NOT EXISTS thread_search USING fts5(subject,content,"from","to",cc,bcc,attachments,labels,list,rfc822msgid,tokenize='porter');
        CREATE TABLE IF NOT EXISTS modifiers(id TEXT PRIMARY KEY,account TEXT,status TEXT,next INTEGER,json TEXT);
        CREATE INDEX IF NOT EXISTS queue ON modifiers(account,status);
        CREATE TABLE IF NOT EXISTS contacts(account TEXT,id TEXT,json TEXT,score REAL,score_data TEXT,likely_non_person INTEGER,PRIMARY KEY(account,id));
        CREATE INDEX IF NOT EXISTS reminder_time ON threads(account,json_extract(json,'$.meta.reminder.at'));
        CREATE INDEX IF NOT EXISTS scheduled_time ON drafts(account,json_extract(json,'$.scheduledSendAt'));
        CREATE INDEX IF NOT EXISTS drafts_by_thread ON drafts(account,coalesce(json_extract(json,'$.threadId'),'draft:'||id));
        CREATE TABLE IF NOT EXISTS interactions(account TEXT,message TEXT,email TEXT,at INTEGER,sent INTEGER,PRIMARY KEY(account,message,email));
        CREATE INDEX IF NOT EXISTS by_email ON interactions(account,email);
      `);
      if (!this.db.prepare('SELECT 1 FROM migrations WHERE version=2').get()) {
        const threads = this.db
          .prepare('SELECT account,id FROM threads')
          .all() as { account: string; id: string }[];
        for (const { account, id } of threads) this.project(account, id);
        this.db.prepare('INSERT INTO migrations VALUES(2,unixepoch())').run();
      }
      if (!this.db.prepare('SELECT 1 FROM migrations WHERE version=3').get()) {
        const rows = this.db
          .prepare(
            `SELECT account,id,thread_id FROM messages
          WHERE length(CAST(json_extract(json,'$.bodyHtml') AS BLOB))>? OR length(CAST(json_extract(json,'$.bodyText') AS BLOB))>?`,
          )
          .all(maxStoredBodyBytes, maxStoredBodyBytes) as {
          account: string;
          id: string;
          thread_id: string;
        }[];
        const update = this.db.prepare(
          'UPDATE messages SET json=? WHERE account=? AND id=?',
        );
        const affected = new Map<string, Set<string>>();
        for (const row of rows) {
          const m = this.message(row.account, row.id)!;
          if (m.bodyHtml) m.bodyHtml = limitBody(m.bodyHtml);
          if (m.bodyText) m.bodyText = limitBody(m.bodyText);
          update.run(JSON.stringify(m), row.account, row.id);
          const ids = affected.get(row.account) ?? new Set<string>();
          ids.add(row.thread_id);
          affected.set(row.account, ids);
        }
        for (const [account, ids] of affected)
          for (const id of ids) this.project(account, id);
        this.db.prepare('INSERT INTO migrations VALUES(3,unixepoch())').run();
      }
      this.db.exec(
        "UPDATE modifiers SET status='pending',json=json_set(json,'$.status','pending') WHERE status='inflight'",
      );
    })();
  }
  get<T>(t: Collection, a: string, id: string) {
    return unpack<T>(
      this.db
        .prepare('SELECT json FROM ' + t + ' WHERE account=? AND id=?')
        .get(a, id),
    );
  }
  all<T>(t: Collection, a: string) {
    return this.db
      .prepare('SELECT json FROM ' + t + ' WHERE account=? ORDER BY rowid')
      .all(a)
      .map((r) => unpack<T>(r)!);
  }
  put(t: Collection, a: string, id: string, value: unknown) {
    this.db
      .prepare('INSERT OR REPLACE INTO ' + t + ' VALUES(?,?,?)')
      .run(a, id, JSON.stringify(value));
  }
  del(t: Collection | 'draft_shares', a: string, id: string) {
    this.db
      .prepare('DELETE FROM ' + t + ' WHERE account=? AND id=?')
      .run(a, id);
  }
  messages(a: string, id: string) {
    return this.db
      .prepare(
        'SELECT json FROM messages WHERE account=? AND thread_id=? ORDER BY timestamp,id',
      )
      .all(a, id)
      .map((r) => unpack<Message>(r)!);
  }
  message(a: string, id: string) {
    return unpack<Message>(
      this.db
        .prepare('SELECT json FROM messages WHERE account=? AND id=?')
        .get(a, id),
    );
  }
  full(a: string, id: string) {
    return !!this.db
      .prepare(
        'SELECT 1 FROM messages WHERE account=? AND thread_id=? GROUP BY thread_id HAVING min(full)=1',
      )
      .get(a, id);
  }
  contact(a: string, email: string, details: Partial<Contact> = {}) {
    email = email.toLowerCase();
    const old = unpack<Contact>(
      this.db
        .prepare('SELECT json FROM contacts WHERE account=? AND id=?')
        .get(a, email),
    );
    const counts = this.db
      .prepare(
        'SELECT count(*)-total(sent) received,total(sent) sent,max(at) last FROM interactions WHERE account=? AND email=?',
      )
      .get(a, email) as { sent: number; received: number; last: number | null };
    const c: Contact = {
      ...old,
      ...details,
      email,
      id: email,
      accountId: a,
      sentCount: counts.sent,
      receivedCount: counts.received,
      lastInteractionAt: counts.last ?? undefined,
      score: score(counts.sent, counts.received, counts.last ?? 0),
      likelyNonPerson:
        /no[._-]?reply|notifications?|mailer-daemon|postmaster|bounce/i.test(
          email.split('@')[0]!,
        ),
    };
    this.db
      .prepare('INSERT OR REPLACE INTO contacts VALUES(?,?,?,?,?,?)')
      .run(
        a,
        email,
        JSON.stringify(c),
        c.score,
        JSON.stringify(counts),
        Number(c.likelyNonPerson),
      );
    this.put('kv', a, 'contactUpdated:' + email, Date.now());
    return c;
  }
  profile(a: string, email: string): import('@ultrahuman/core').ContactProfile {
    const contact = unpack<Contact>(
      this.db
        .prepare('SELECT json FROM contacts WHERE account=? AND id=?')
        .get(a, email),
    );
    if (!contact) throw new Fault(404, 'Contact not found');
    const first = this.db
      .prepare(
        `SELECT min(m.timestamp) FROM list_ids l
      JOIN messages m ON m.account=l.account AND m.thread_id=l.thread_id
      WHERE l.account=? AND l.list=? AND NOT json_extract(m.json,'$.isDraft') AND
        (lower(json_extract(m.json,'$.from.email'))=? OR EXISTS (
          SELECT 1 FROM (SELECT value FROM json_each(m.json,'$.to') UNION ALL
                         SELECT value FROM json_each(m.json,'$.cc') UNION ALL
                         SELECT value FROM json_each(m.json,'$.bcc')) WHERE lower(json_extract(value,'$.email'))=?))
    `,
      )
      .pluck()
      .get(a, 'contact:' + email, email, email) as number | null;
    const page = this.page(a, `contact:${email}`, undefined, 5);
    return {
      contact,
      insights: {
        firstSeenAt: first ?? undefined,
        threadCount: page.totalEstimate ?? 0,
        topThreads: page.threads,
      },
      updatedAt:
        this.get<number>('kv', a, 'contactUpdated:' + email) ??
        contact.lastInteractionAt ??
        0,
    };
  }
  contacts(a: string, q: string) {
    return this.db
      .prepare(
        `SELECT json FROM contacts WHERE account=? AND (instr(id,lower(?)) OR instr(lower(json_extract(json,'$.name')),lower(?)))
      ORDER BY likely_non_person,frecency(json_extract(score_data,'$.sent'),json_extract(score_data,'$.received'),json_extract(score_data,'$.last')) DESC,id LIMIT 50`,
      )
      .all(a, q, q)
      .map((r) => {
        const c = unpack<Contact>(r)!;
        return {
          ...c,
          score: score(c.sentCount, c.receivedCount, c.lastInteractionAt ?? 0),
        };
      });
  }
  isReply(a: string, msg: Message, baseline: number | string[]) {
    if (msg.isSent || msg.isDraft) return false;
    if (
      Array.isArray(baseline)
        ? baseline.includes(msg.id)
        : msg.internalDate <= baseline
    )
      return false;
    const account = this.get<Account>('accounts', '', a);
    const from = msg.from.email.toLowerCase();
    return (
      !account ||
      ![account.email, ...account.aliases.map((alias) => alias.email)].some(
        (email) => email.toLowerCase() === from,
      )
    );
  }
  private unscheduleOnReply(a: string, d: Draft) {
    if (!d.threadId || !d.abortOnReply || !d.scheduledSendAt) return;
    const baseline =
      this.get<Record<string, string[]>>('kv', a, 'sendBaseline:' + d.id)?.[
        d.threadId
      ] ?? d.updatedAt;
    if (!this.messages(a, d.threadId).some((m) => this.isReply(a, m, baseline)))
      return;
    this.put('kv', a, 'abortedSchedule:' + d.id, d.scheduledSendAt);
    this.put('base_drafts', a, d.id, { ...d, scheduledSendAt: null });
    this.projectDraft(a, d.id);
  }
  update(a: string, id: string, incoming: Message[], full = false) {
    this.db.transaction(() => {
      const old = new Map(this.messages(a, id).map((m) => [m.id, m]));
      const missing = new Set(old.keys());
      const senders = new Set<string>();
      let arrival = false;
      let wake = false;
      for (const msg of incoming) {
        missing.delete(msg.id);
        const prev = old.get(msg.id);
        const cached =
          !full &&
          prev &&
          this.db
            .prepare(
              'SELECT 1 FROM messages WHERE account=? AND id=? AND full=1',
            )
            .get(a, msg.id);
        const m = cached
          ? {
              ...prev,
              ...msg,
              bodyText: prev!.bodyText,
              bodyHtml: prev!.bodyHtml,
              attachments: prev!.attachments,
              hasAttachments: prev!.hasAttachments,
            }
          : { ...msg };
        if (m.bodyHtml) m.bodyHtml = limitBody(m.bodyHtml);
        if (m.bodyText) m.bodyText = limitBody(m.bodyText);
        this.db
          .prepare('INSERT OR REPLACE INTO messages VALUES(?,?,?,?,?,?)')
          .run(
            a,
            m.id,
            id,
            m.internalDate,
            JSON.stringify(m),
            Number(Boolean(full || cached)),
          );
        if (prev) continue;
        if (!m.isSent && !m.isDraft) {
          const meta = this.get<ThreadMeta>('thread_meta', a, id);
          if (this.isReply(a, m, [])) {
            arrival = true;
            senders.add(m.from.email.toLowerCase());
            if (
              meta?.snoozedUntil != null &&
              meta.snoozeOnlyIfNoReply !== false
            ) {
              meta.snoozedUntil = null;
              this.put('thread_meta', a, id, meta);
              wake = true;
            }
          }
          const armed = this.get<number | string[]>('kv', a, 'armed:' + id);
          if (
            meta?.reminder?.onlyIfNoReply &&
            armed !== undefined &&
            this.isReply(a, m, armed)
          ) {
            meta.reminder = null;
            this.put('thread_meta', a, id, meta);
          }
        }
        if (!m.isDraft)
          for (const addr of m.isSent
            ? [...m.to, ...m.cc, ...m.bcc]
            : [m.from]) {
            if (!addr.email) continue;
            this.db
              .prepare('INSERT OR IGNORE INTO interactions VALUES(?,?,?,?,?)')
              .run(
                a,
                m.id,
                addr.email.toLowerCase(),
                m.internalDate,
                +m.isSent,
              );
            this.contact(a, addr.email, addr.name ? { name: addr.name } : {});
          }
      }
      for (const key of missing) {
        this.db
          .prepare('DELETE FROM messages WHERE account=? AND id=?')
          .run(a, key);
        const draft = this.db
          .prepare(
            'SELECT draft FROM draft_links WHERE account=? AND message=?',
          )
          .pluck()
          .get(a, key) as string | undefined;
        if (draft) {
          this.unlinkDraft(a, draft);
          this.del('base_drafts', a, draft);
          this.del('draft_shares', a, draft);
          this.projectDraft(a, draft);
        }
      }
      if (arrival) {
        const scheduled = this.db
          .prepare(
            "SELECT json FROM base_drafts WHERE account=? AND json_extract(json,'$.threadId')=? AND json_extract(json,'$.abortOnReply') AND json_extract(json,'$.scheduledSendAt') IS NOT NULL",
          )
          .all(a, id);
        for (const row of scheduled)
          this.unscheduleOnReply(a, unpack<Draft>(row)!);
        for (const rule of this.get<import('@ultrahuman/core').SenderRule[]>(
          'kv',
          a,
          'senderRules',
        ) ?? []) {
          const matches = [...senders].some((email) =>
            rule.kind === 'address'
              ? email === rule.value
              : email.endsWith('@' + rule.value),
          );
          if (matches)
            this.enqueue({
              type: 'modifyLabels',
              accountId: a,
              threadIds: [id],
              add: rule.add,
              remove: rule.remove,
              assignSplit: rule.assignSplit,
            });
        }
        const { add, remove, digest } = arrivalActions(
          incoming.filter((m) => !old.has(m.id) && this.isReply(a, m, [])),
          this.labels(a),
          this.get('kv', a, 'autoLabels') ?? [],
          this.get('kv', a, 'autoArchive'),
        );
        if (add.length || remove.length) {
          const action = this.enqueue({
            type: 'modifyLabels',
            accountId: a,
            threadIds: [id],
            add,
            remove,
          });
          if (digest) {
            action.digestArchive = true;
            this.write(action);
          }
        }
        const labels = new Set(incoming.flatMap((m) => m.labelIds));
        const muted = this.labels(a).some(
          (l) =>
            ['[Ultrahuman]/Muted', '[Superhuman]/Muted'].includes(l.name) &&
            labels.has(l.id),
        );
        const asleep =
          this.get<ThreadMeta>('thread_meta', a, id)?.snoozedUntil != null;
        if ((muted || asleep) && labels.has('INBOX'))
          this.enqueue({
            type: 'modifyLabels',
            accountId: a,
            threadIds: [id],
            add: [],
            remove: ['INBOX'],
          });
        else if (!muted && wake && !labels.has('INBOX'))
          this.enqueue({
            type: 'modifyLabels',
            accountId: a,
            threadIds: [id],
            add: ['INBOX'],
            remove: [],
          });
      }
      this.project(a, id);
    })();
  }
  jobs(a: string): Job[] {
    return this.db
      .prepare(
        "SELECT json FROM modifiers WHERE account=? AND status IN ('pending','inflight') ORDER BY rowid",
      )
      .all(a)
      .map((r) => unpack<Job>(r)!);
  }
  job(id: string) {
    return unpack<Job>(
      this.db.prepare('SELECT json FROM modifiers WHERE id=?').get(id),
    );
  }
  write(job: Job) {
    this.db
      .prepare(
        `INSERT INTO modifiers VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,next=excluded.next,json=excluded.json`,
      )
      .run(
        job.id,
        job.modifier.accountId,
        job.status,
        job.next,
        JSON.stringify(job),
      );
  }
  private draftsForThread(a: string, threadId: string) {
    return this.db
      .prepare(
        `
      SELECT d.json, s.json AS share FROM drafts d
      LEFT JOIN draft_shares s ON s.account=d.account AND s.id=d.id
      WHERE d.account=? AND coalesce(json_extract(d.json,'$.threadId'),'draft:'||d.id)=?
    `,
      )
      .all(a, threadId) as { json: string; share: string | null }[];
  }
  private privateDraft(draftId: string): DraftShareState {
    return {
      draftId,
      status: 'private',
      participants: [],
      link: null,
      sharedAt: null,
    };
  }
  setDraftShare(
    a: string,
    path: { accountId: string; threadId: string; draftId: string },
    share?: Pick<ShareDraftRequest, 'name' | 'add'>,
  ): DraftShareResponse {
    return this.db.transaction(() => {
      const { threadId, draftId } = path;
      const draft = this.get<Draft>('drafts', a, draftId);
      if (
        path.accountId !== a ||
        !draft ||
        (draft.threadId ?? 'draft:' + draftId) !== threadId
      )
        throw new Fault(404, 'Draft not found');
      let container = this.privateDraft(draftId);
      if (share) {
        if (
          this.db
            .prepare(
              'SELECT 1 FROM draft_shares WHERE account=? AND thread_id=?',
            )
            .get(a, threadId)
        )
          throw new Fault(409, 'Conversation is already shared');
        const participants = new Map(
          share.add.map((p) => [p.email.toLowerCase(), p]),
        );
        const link =
          'http://127.0.0.1:5173/teams/' +
          encodeURIComponent(a) +
          '/containers/cont_' +
          randomUUID();
        container = {
          status: 'team-shared',
          draftId,
          name: share.name,
          link,
          participants: [...participants.values()],
          sharedAt: Date.now(),
        };
        this.db
          .prepare(
            'INSERT INTO draft_shares(account,id,thread_id,json) VALUES(?,?,?,?)',
          )
          .run(a, draftId, threadId, JSON.stringify(container));
      } else {
        this.del('draft_shares', a, draftId);
      }
      this.project(a, threadId);
      return { link: container.link, container };
    })();
  }
  project(a: string, id: string, body = false): Thread | undefined {
    const row = this.db
      .prepare('SELECT rowid FROM threads WHERE account=? AND id=?')
      .get(a, id) as { rowid: number } | undefined;
    if (row)
      this.db.prepare('DELETE FROM thread_search WHERE rowid=?').run(row.rowid);
    this.db
      .prepare('DELETE FROM list_ids WHERE account=? AND thread_id=?')
      .run(a, id);
    const linked = new Set(
      this.db
        .prepare('SELECT message FROM draft_links WHERE account=? AND thread=?')
        .pluck()
        .all(a, id),
    );
    let ms = this.messages(a, id).filter((m) => !linked.has(m.id));
    const meta = this.get<ThreadMeta>('thread_meta', a, id) ?? {};
    for (const j of this.jobs(a))
      if (j.targets.includes(id)) {
        ms = apply(ms, meta, j.modifier);
        const action = j.modifier;
        if (
          (action.type === 'remind' || action.type === 'snooze') &&
          action.onlyIfNoReply !== false &&
          ms.some((msg) =>
            this.isReply(a, msg, j.knownMessages?.[id] ?? j.createdAt),
          )
        ) {
          if (action.type === 'remind') meta.reminder = null;
          if (action.type === 'snooze' || action.archive)
            ms = apply(ms, meta, {
              type: 'modifyLabels',
              accountId: a,
              threadIds: [id],
              add: ['INBOX'],
              remove: [],
            });
        }
      }
    for (const row of this.draftsForThread(a, id)) {
      const d = unpack<Draft>(row)!;
      const share: DraftShareState = row.share
        ? JSON.parse(row.share)
        : this.privateDraft(d.id);
      (meta.draftShares ??= []).push(share);
      if (share.status === 'team-shared') meta.sharedDraft = true;
      else meta.sharedDraft ??= false;
      if (d.scheduledSendAt) meta.scheduledSendAt = d.scheduledSendAt;
      const failed = this.get<string | boolean>('kv', a, 'sendFailed:' + d.id);
      if (failed)
        meta.sendError =
          typeof failed === 'string' ? failed : 'Delivery failed';
      const saving = this.jobs(a).find(
        (j) => j.modifier.type === 'saveDraft' && j.modifier.draft.id === d.id,
      );
      if (saving) meta.draftStatus = saving.lastError ? 'offline' : 'pending';
      ms.push(draftMessage(d));
    }
    if (!ms.length) {
      this.db
        .prepare('DELETE FROM threads WHERE account=? AND id=?')
        .run(a, id);
      return;
    }
    ms.sort(
      (l, r) => l.internalDate - r.internalDate || l.id.localeCompare(r.id),
    );
    const t = aggregate(ms, meta);
    const lists = membership(t, ms, this.all<SplitInbox>('splits', a));
    const addresses = new Set(
      ms
        .filter((m) => !m.isDraft)
        .flatMap((m) => [m.from, ...m.to, ...m.cc, ...m.bcc])
        .map((p) => p.email.trim().toLowerCase())
        .filter(Boolean),
    );
    for (const address of addresses) lists.push(`contact:${address}`);
    t.meta.splitId =
      lists.find((l) => l.startsWith('split:'))?.slice(6) ?? null;
    this.db
      .prepare(
        'INSERT INTO threads VALUES(?,?,?,?,?,?) ON CONFLICT(account,id) DO UPDATE SET json=excluded.json,sort=excluded.sort,unread=excluded.unread,has_attachments=excluded.has_attachments',
      )
      .run(
        a,
        id,
        JSON.stringify(t),
        t.lastMessageAt,
        +!!t.unreadCount,
        +t.hasAttachments,
      );
    const search = fields(t, ms);
    const names = this.all<import('./types.js').Label>('labels', a)
      .filter((l) => t.labelIds.includes(l.id))
      .map((l) => l.name);
    search.labels = [search.labels, ...lists, ...names].join(' ');
    const rid = this.db
      .prepare('SELECT rowid FROM threads WHERE account=? AND id=?')
      .pluck()
      .get(a, id) as number;
    this.db
      .prepare(
        'INSERT INTO thread_search(rowid,subject,content,"from","to",cc,bcc,attachments,labels,list,rfc822msgid) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
      )
      .run(rid, ...Object.values(search));
    for (const list of lists) {
      this.db.prepare('INSERT OR IGNORE INTO lists VALUES(?,?)').run(a, list);
      this.db
        .prepare('INSERT INTO list_ids VALUES(?,?,?,?)')
        .run(a, list, id, t.lastMessageAt);
    }
    return body ? { ...t, messages: ms } : t;
  }
  private unlinkDraft(a: string, id: string) {
    this.db
      .prepare(
        'DELETE FROM messages WHERE account=? AND id=(SELECT message FROM draft_links WHERE account=? AND draft=?)',
      )
      .run(a, a, id);
    this.db
      .prepare('DELETE FROM draft_links WHERE account=? AND draft=?')
      .run(a, id);
  }
  hasDraftLink(a: string, id: string) {
    return !!this.db
      .prepare('SELECT 1 FROM draft_links WHERE account=? AND message=?')
      .get(a, id);
  }
  importDraft(m: Message, providerDraftId: string) {
    const id = 'gmail:' + providerDraftId;
    const d: Draft = {
      id,
      providerDraftId,
      threadId: m.threadId,
      accountId: m.accountId,
      kind: m.inReplyTo ? 'reply' : 'new',
      from: m.from,
      to: m.to,
      cc: m.cc,
      bcc: m.bcc,
      subject: m.subject,
      bodyHtml:
        m.bodyHtml ??
        (m.bodyText ?? '')
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;')
          .replaceAll('\n', '<br>'),
      attachments: m.attachments,
      updatedAt: m.internalDate,
    };
    this.db.transaction(() => {
      this.db
        .prepare('INSERT OR REPLACE INTO draft_links VALUES(?,?,?,?)')
        .run(m.accountId, id, m.id, m.threadId);
      this.put('base_drafts', m.accountId, id, d);
      this.projectDraft(m.accountId, id);
      this.project(m.accountId, m.threadId);
    })();
  }
  projectDraft(a: string, id: string) {
    let d = this.get<Draft>('base_drafts', a, id);
    let retained = !!d;
    for (const { modifier: m } of this.jobs(a)) {
      if (m.type === 'saveDraft' && m.draft.id === id) {
        retained = true;
        d = {
          ...m.draft,
          threadId: m.draft.threadId ?? d?.threadId,
          providerDraftId: d?.providerDraftId,
        };
      }
      if ('draftId' in m && m.draftId === id)
        d =
          m.type === 'sendDraft' && m.sendAt && d
            ? {
                ...d,
                abortOnReply: m.abortOnReply ?? d.abortOnReply,
                scheduledSendAt: m.sendAt,
              }
            : undefined;
    }
    if (d) {
      this.put('drafts', a, id, d);
      // Follow the provider-assigned thread. If two drafts converge on a
      // conversation, keep the ACL already authorized for that conversation.
      const thread = d.threadId ?? 'draft:' + id;
      this.db
        .prepare(
          'UPDATE OR IGNORE draft_shares SET thread_id=? WHERE account=? AND id=? AND thread_id<>?',
        )
        .run(thread, a, id, thread);
      this.db
        .prepare(
          'DELETE FROM draft_shares WHERE account=? AND id=? AND thread_id<>?',
        )
        .run(a, id, thread);
    } else {
      this.del('drafts', a, id);
      // Pending sends/discards can roll back. Keep their ACL until settlement.
      if (!retained) this.del('draft_shares', a, id);
    }
  }
  refresh(job: Job) {
    const m = job.modifier;
    const did =
      m.type === 'saveDraft'
        ? m.draft.id
        : 'draftId' in m
          ? m.draftId
          : undefined;
    if (did) {
      const before = this.get<Draft>('drafts', m.accountId, did);
      this.projectDraft(m.accountId, did);
      const after = this.get<Draft>('drafts', m.accountId, did);
      for (const d of [before, after])
        if (d?.threadId && !job.targets.includes(d.threadId))
          job.targets.push(d.threadId);
    }
    for (const id of job.targets) this.project(m.accountId, id);
  }
  labels(a: string) {
    const labels = this.all<import('./types.js').Label>('labels', a);
    for (const j of this.jobs(a)) {
      const m = j.modifier;
      if (m.type === 'createLabel' && !labels.some((l) => l.name === m.name))
        labels.push({
          id: 'pending:' + j.id,
          accountId: a,
          name: m.name,
          color: m.color,
          type: 'user',
        });
    }
    return labels;
  }
  enqueue(m: Modifier, coalesce = true) {
    return this.db.transaction(() => {
      const a = m.accountId;
      const did =
        m.type === 'saveDraft'
          ? m.draft.id
          : 'draftId' in m
            ? m.draftId
            : undefined;
      const old = did ? this.get<Draft>('drafts', a, did) : undefined;
      if ('draftId' in m && !old) throw new Fault(404, 'Draft not found');
      const targets =
        'threadIds' in m
          ? m.threadIds
          : 'messageIds' in m
            ? m.messageIds.map((id) => {
                const msg = this.message(a, id);
                if (!msg) throw new Fault(404, 'Message not found');
                return msg.threadId;
              })
            : m.type === 'unsubscribe'
              ? [m.threadId]
              : did
                ? [
                    ...(old ? [old.threadId || 'draft:' + did] : []),
                    m.type === 'saveDraft'
                      ? m.draft.threadId || 'draft:' + did
                      : old!.threadId || 'draft:' + did,
                  ]
                : [];
      if (
        m.type === 'unsubscribe' &&
        this.message(a, m.messageId)?.threadId !== m.threadId
      )
        throw new Fault(404, 'Message not found');
      if (
        'threadIds' in m &&
        targets.some((id) => !this.messages(a, id).length)
      )
        throw new Fault(404, 'Thread not found');
      const job: Job = {
        id: randomUUID(),
        modifier: m,
        createdAt: Date.now(),
        attempts: 0,
        scheduledAt:
          m.type === 'sendDraft' && !m.sendAt
            ? (old?.scheduledSendAt ?? undefined)
            : undefined,
        status: 'pending',
        next:
          m.type === 'sendDraft' && m.undoUntil
            ? Math.min(m.undoUntil, Date.now() + 30000)
            : 0,
        targets: [...new Set(targets)],
      };
      if (
        (m.type === 'remind' && m.onlyIfNoReply) ||
        m.type === 'snooze' ||
        (m.type === 'sendDraft' && m.sendAt) ||
        (m.type === 'saveDraft' && m.draft.scheduledSendAt)
      )
        job.knownMessages = Object.fromEntries(
          job.targets.map((id) => [
            id,
            this.messages(a, id).map((msg) => msg.id),
          ]),
        );
      if (m.type === 'snooze' || (m.type === 'remind' && m.archive))
        for (const id of job.targets) this.del('kv', a, 'wakeAttempt:' + id);
      const tail = this.jobs(a).at(-1);
      const sameDraft =
        m.type === 'saveDraft' &&
        tail?.modifier.type === 'saveDraft' &&
        tail.modifier.draft.id === m.draft.id;
      const sameFlags =
        tail?.modifier.type === m.type &&
        ['markRead', 'star', 'remind', 'snooze'].includes(m.type) &&
        !(tail.modifier.type === 'remind' && tail.modifier.archive) &&
        JSON.stringify(tail.targets) === JSON.stringify(job.targets);
      if (
        coalesce &&
        tail?.status === 'pending' &&
        tail.bulkTotal === undefined &&
        !tail.attempts &&
        (sameDraft || sameFlags)
      ) {
        job.targets = [...new Set([...job.targets, ...tail.targets])];
        tail.status = 'done';
        this.write(tail);
      }
      if (m.type === 'remind')
        for (const id of job.targets) this.del('kv', a, 'notified:' + id);
      if (m.type === 'saveDraft') this.del('kv', a, 'sendFailed:' + m.draft.id);
      this.write(job);
      this.refresh(job);
      return job;
    })();
  }
  finish(j: Job, error?: string, result: ReplayResult = {}) {
    this.db.transaction(() => {
      const m = j.modifier,
        a = m.accountId;
      j.status = error ? 'failed' : 'done';
      j.lastError = error;
      this.write(j);
      if (error && j.wakeAt !== undefined) {
        for (const id of j.targets) {
          const meta = this.get<ThreadMeta>('thread_meta', a, id);
          if (meta?.snoozedUntil === j.wakeAt) {
            if (error === 'Cancelled') this.del('kv', a, 'wakeAttempt:' + id);
            else
              this.put('thread_meta', a, id, {
                ...meta,
                snoozedUntil: null,
                reminderError: error,
              });
          }
        }
      }
      if (result.label) j.createdLabelId = result.label.id;
      if (result.actionUrl) j.actionUrl = result.actionUrl;
      this.write(j);
      if (!error) {
        if (
          (m.type === 'saveDraft' && m.draft.scheduledSendAt) ||
          (m.type === 'sendDraft' && m.sendAt)
        ) {
          const did = m.type === 'saveDraft' ? m.draft.id : m.draftId;
          const old = this.get<Draft>('base_drafts', a, did);
          const at =
            m.type === 'saveDraft' ? m.draft.scheduledSendAt : m.sendAt;
          if (
            old?.scheduledSendAt !== at ||
            !this.get('kv', a, 'sendBaseline:' + did)
          ) {
            this.del('kv', a, 'abortedSchedule:' + did);
            this.put('kv', a, 'sendBaseline:' + did, j.knownMessages ?? {});
          }
        }
        if (m.type === 'saveDraft') {
          const previous = this.get<Draft>('base_drafts', a, m.draft.id);
          this.put('base_drafts', a, m.draft.id, {
            ...m.draft,
            threadId:
              result.message?.threadId ??
              m.draft.threadId ??
              previous?.threadId,
            providerDraftId:
              result.providerDraftId ?? previous?.providerDraftId,
          });
          if (result.message) {
            this.unlinkDraft(a, m.draft.id);
            this.db
              .prepare('INSERT OR REPLACE INTO draft_links VALUES(?,?,?,?)')
              .run(a, m.draft.id, result.message.id, result.message.threadId);
          }
        }
        if ('draftId' in m) {
          const d = this.get<Draft>('base_drafts', a, m.draftId);
          if (m.type === 'sendDraft' && m.sendAt && d)
            this.put('base_drafts', a, d.id, {
              ...d,
              abortOnReply: m.abortOnReply ?? d.abortOnReply,
              scheduledSendAt: m.sendAt,
            });
          else {
            this.del('base_drafts', a, m.draftId);
            this.del('draft_shares', a, m.draftId);
            this.unlinkDraft(a, m.draftId);
          }
        }
        const did =
          m.type === 'saveDraft'
            ? m.draft.id
            : m.type === 'sendDraft' && m.sendAt
              ? m.draftId
              : undefined;
        const saved = did && this.get<Draft>('base_drafts', a, did);
        if (saved) this.unscheduleOnReply(a, saved);
        if (result.label) {
          const label = result.label;
          this.put('labels', a, label.id, label);
          for (const queued of this.jobs(a)) {
            const action = queued.modifier;
            if (
              action.type === 'modifyLabels' ||
              action.type === 'modifyMessageLabels'
            ) {
              const resolve = (id: string) =>
                id === 'pending:' + j.id ? label.id : id;
              action.add = action.add.map(resolve);
              action.remove = action.remove.map(resolve);
              this.write(queued);
              this.refresh(queued);
            }
          }
        }
        for (const id of j.targets) {
          const meta = this.get<ThreadMeta>('thread_meta', a, id) ?? {};
          const previous = this.messages(a, id);
          if (
            m.type === 'modifyLabels' &&
            m.remove.includes('INBOX') &&
            previous.some((v) => v.labelIds.includes('INBOX'))
          ) {
            this.put(
              'kv',
              a,
              'markedDone',
              (this.get<number>('kv', a, 'markedDone') ?? 0) + 1,
            );
            if (j.digestArchive) {
              const due = new Date();
              due.setHours(17, 0, 0, 0);
              if (+due <= Date.now()) due.setDate(due.getDate() + 1);
              const digest = this.get<{
                due: number;
                threads: Record<string, string>;
              }>('kv', a, 'archiveDigest') ?? { due: +due, threads: {} };
              this.put('kv', a, 'archiveDigest', {
                ...digest,
                threads: {
                  ...digest.threads,
                  [id]: previous.at(-1)?.subject ?? '',
                },
              });
            }
          }
          const changed = apply(previous, meta, m);
          if (m.type === 'remind') {
            const baseline = j.knownMessages?.[id] ?? j.createdAt;
            this.put('kv', a, 'armed:' + id, baseline);

            if (
              meta.reminder?.onlyIfNoReply &&
              changed.some((msg) => this.isReply(a, msg, baseline))
            )
              meta.reminder = null;
          }
          this.put('thread_meta', a, id, meta);
          this.update(a, id, changed);
          if (
            ((m.type === 'snooze' &&
              m.until !== null &&
              m.onlyIfNoReply !== false) ||
              (m.type === 'remind' &&
                m.archive &&
                m.at !== null &&
                m.onlyIfNoReply)) &&
            changed.some((msg) =>
              this.isReply(a, msg, j.knownMessages?.[id] ?? j.createdAt),
            )
          )
            this.enqueue({
              type: 'modifyLabels',
              accountId: a,
              threadIds: [id],
              add: ['INBOX'],
              remove: [],
            });
        }
      }
      this.refresh(j);
    })();
  }
  recordInboxZero(a: string) {
    const cp = this.get<{ initial: boolean; lastSyncedAt?: number }>(
      'sync',
      a,
      'checkpoint',
    );
    if (
      !cp?.lastSyncedAt ||
      cp.initial ||
      this.db
        .prepare(
          "SELECT 1 FROM list_ids WHERE account=? AND list='inbox' LIMIT 1",
        )
        .get(a)
    )
      return;
    const day = new Date().toISOString().slice(0, 10),
      days = this.get<string[]>('kv', a, 'inboxZeroDays') ?? [];
    if (!days.includes(day)) this.put('kv', a, 'inboxZeroDays', [...days, day]);
  }
  page(
    a: string,
    list: ListId,
    cursor?: string,
    limit = 50,
    remote: string[] = [],
  ): ListPage & { unreadCount: number } {
    let highlight = '',
      join = '',
      predicate = 't.account=?';
    const args: (string | number)[] = [a];
    if (list.startsWith('search:')) {
      const plan = localSearch(list.slice(7));
      highlight = plan.highlight;
      for (const { sql, params } of plan.where) {
        predicate += ' AND (' + sql + ')';
        args.push(...params);
      }
      if (plan.match) {
        predicate +=
          ' AND t.rowid IN (SELECT rowid FROM thread_search WHERE thread_search MATCH ?)';
        args.push(plan.match);
      }
      if (remote.length) {
        predicate =
          '(' +
          predicate +
          ') OR (t.account=? AND t.id IN (SELECT value FROM json_each(?)))';
        args.push(a, JSON.stringify(remote));
        predicate = '(' + predicate + ')';
      }
    } else {
      join = 'JOIN list_ids l ON l.account=t.account AND l.thread_id=t.id';
      predicate += ' AND l.list=?';
      args.push(list);
    }
    const base = ' FROM threads t ' + join + ' WHERE ' + predicate;
    const totals = this.db
      .prepare(
        'SELECT count(*) totalEstimate,coalesce(sum(t.unread),0) unreadCount' +
          base,
      )
      .get(...args) as { totalEstimate: number; unreadCount: number };
    let after = '';
    if (cursor) {
      try {
        const [account, l, sort, id] = JSON.parse(
          Buffer.from(cursor, 'base64url').toString(),
        );
        if (
          account !== a ||
          l !== list ||
          !Number.isFinite(sort) ||
          typeof id !== 'string'
        )
          throw Error();
        after = ' AND (t.sort,t.id)<(?,?)';
        args.push(sort, id);
      } catch {
        throw new Fault(400, 'Invalid cursor');
      }
    }
    const threads = this.db
      .prepare(
        'SELECT t.json' +
          base +
          after +
          ' ORDER BY t.sort DESC,t.id DESC LIMIT ?',
      )
      .all(...args, limit + 1)
      .map((r) => unpack<Thread>(r)!);
    const more = threads.length > limit;
    if (more) threads.pop();
    const last = threads.at(-1);
    let matches: ListPage['matches'];
    if (highlight && threads.length) {
      const mark = randomUUID();
      const rows = this.db
        .prepare(
          `
          SELECT t.id,highlight(thread_search,0,?,?) subject,snippet(thread_search,1,?,?,'…',24) snippet,
            highlight(thread_search,2,?,?) sender,highlight(thread_search,3,?,?) recipient,
            highlight(thread_search,4,?,?) cc,highlight(thread_search,5,?,?) bcc
          FROM thread_search JOIN threads t ON t.rowid=thread_search.rowid
          WHERE thread_search MATCH ? AND t.account=? AND t.id IN (SELECT value FROM json_each(?))
        `,
        )
        .all(
          mark,
          mark,
          mark,
          mark,
          mark,
          mark,
          mark,
          mark,
          mark,
          mark,
          mark,
          mark,
          highlight,
          a,
          JSON.stringify(threads.map((t) => t.id)),
        ) as {
        id: string;
        subject: string;
        snippet: string;
        sender: string;
        recipient: string;
        cc: string;
        bcc: string;
      }[];
      const runs = (s: string) =>
        s
          .split(mark)
          .map((text, i) => ({ text, matched: i % 2 === 1 }))
          .filter((r) => r.text);
      matches = Object.fromEntries(
        rows.map((r) => [
          r.id,
          {
            subject: runs(r.subject),
            snippet: runs(r.snippet),
            from: runs(r.sender),
            to: runs(r.recipient),
            cc: runs(r.cc),
            bcc: runs(r.bcc),
          },
        ]),
      );
    }
    return {
      accountId: a,
      listId: list,
      threads,
      matches,
      ...totals,
      countComplete:
        this.get<{ initial: boolean }>('sync', a, 'checkpoint')?.initial ===
        false,
      countEstimated:
        this.get<{ initial: boolean }>('sync', a, 'checkpoint')?.initial !==
        false,
      nextCursor: more
        ? Buffer.from(
            JSON.stringify([a, list, last!.lastMessageAt, last!.id]),
          ).toString('base64url')
        : null,
    };
  }
}
