import { randomUUID, createHash } from 'node:crypto';
import { createWriteStream, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { open, rename, rm } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import parser from 'stream-json';
import {
  mime,
  normalize,
  messageId,
  type GmailMessage,
  type Part,
} from './mime.js';
import { oneClick } from './unsubscribe.js';
import { labelChange, maxStoredBodyBytes } from './model.js';
import {
  Fault,
  type Account,
  type Contact,
  type Draft,
  type Label,
  type MailProvider,
  type Message,
  type Modifier,
  type ReplayContext,
  type ReplayResult,
} from './types.js';

import { googleEndpoints } from './endpoints.js';
const root = '/gmail/v1/users/me';
const query = (params: Record<string, string | undefined>) =>
  new URLSearchParams(
    Object.entries(params).filter(
      (e): e is [string, string] => e[1] !== undefined,
    ),
  ).toString();
export function cachePath(dir: string, a: string, m: string, id: string) {
  return join(
    dir,
    createHash('sha256')
      .update(JSON.stringify([a, m, id]))
      .digest('hex'),
  );
}
export const transient = (status: number) =>
  status === 429 || status === 408 || status >= 500;
type GoogleAlias = {
  sendAsEmail: string;
  displayName?: string;
  replyToAddress?: string;
  isDefault?: boolean;
  isPrimary?: boolean;
  verificationStatus?: string;
};
const alias = (a: GoogleAlias): import('@ultrahuman/core').Alias => ({
  email: a.sendAsEmail,
  name: a.displayName,
  replyTo: a.replyToAddress,
  isDefault: a.isDefault,
  isPrimary: a.isPrimary,
});
type GoogleLabel = {
  id: string;
  name: string;
  type: 'user' | 'system';
  color?: { backgroundColor: string; textColor: string };
  labelListVisibility?: Label['labelListVisibility'];
  messageListVisibility?: Label['messageListVisibility'];
};
type Change = {
  messages?: { threadId: string }[];
  messagesAdded?: Item[];
  messagesDeleted?: Item[];
  labelsAdded?: Item[];
  labelsRemoved?: Item[];
};
type Item = { message: { threadId: string } };
export function historyIds(history: Change[]) {
  const ids = new Set<string>();
  for (const h of history) {
    for (const item of h.messages ?? []) ids.add(item.threadId);
    for (const items of [
      h.messagesAdded,
      h.messagesDeleted,
      h.labelsAdded,
      h.labelsRemoved,
    ])
      for (const item of items ?? []) ids.add(item.message.threadId);
  }
  return [...ids];
}
export class Gmail implements MailProvider {
  private urls = googleEndpoints();
  private available = 0;
  constructor(
    readonly account: Account,
    readonly token: (force?: boolean) => Promise<string>,
    readonly cache: string,
  ) {}
  private async request(
    url: string,
    init: RequestInit = {},
    read = true,
    cost = 1,
  ) {
    let refresh = false;
    for (let attempt = 0; ; attempt++) {
      const start = Math.max(Date.now(), this.available);
      this.available = start + cost * 12;
      if (start > Date.now()) await delay(start - Date.now());
      const auth = await this.token(attempt === 1 && refresh);
      const res = await fetch(url, {
        ...init,
        headers: { ...init.headers, Authorization: 'Bearer ' + auth },
        signal: AbortSignal.timeout(60000),
      });
      if (res.ok) return res;
      const rate =
        res.status === 403 &&
        /rateLimitExceeded|userRateLimitExceeded/.test(await res.text());
      if (res.status === 401 && !attempt) {
        refresh = true;
        continue;
      }
      const status = rate ? 429 : res.status;
      if (!read || !transient(status) || attempt >= 4)
        throw new Fault(status, 'Google API request failed (' + status + ')');
      const seconds = Number(res.headers.get('retry-after'));
      await delay(
        Math.max(
          Number.isFinite(seconds) ? Math.min(seconds, 120) * 1000 : 0,
          500 * 2 ** attempt + Math.random() * 300,
        ),
      );
    }
  }
  private async get<T>(path: string): Promise<T> {
    return (
      await this.request(this.urls.gmail + root + path)
    ).json() as Promise<T>;
  }
  private async mutate<T>(
    path: string,
    method: string,
    body?: unknown,
  ): Promise<T> {
    const res = await this.request(
      this.urls.gmail + root + path,
      {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      false,
    );
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }
  async aliases() {
    const result = await this.get<{ sendAs?: GoogleAlias[] }>(
      '/settings/sendAs',
    );
    return (result.sendAs ?? [])
      .filter((a) => a.isPrimary || a.verificationStatus === 'accepted')
      .map(alias);
  }
  async patchAlias(
    email: string,
    patch: Partial<import('@ultrahuman/core').Alias>,
  ) {
    const owned = (await this.aliases()).find(
      (a) => a.email.toLowerCase() === email.toLowerCase(),
    );
    if (!owned) throw new Fault(404, 'Alias not found');
    return alias(
      await this.mutate<GoogleAlias>(
        '/settings/sendAs/' + encodeURIComponent(owned.email),
        'PATCH',
        {
          displayName: patch.name,
          replyToAddress: patch.replyTo,
          isDefault: patch.isDefault,
        },
      ),
    );
  }
  async vacation(value?: import('@ultrahuman/core').VacationSettings) {
    const millis = (day: string, end = false) => {
      const d = new Date(day + 'T00:00:00');
      if (end) d.setDate(d.getDate() + 1);
      return String(+d);
    };
    if (value)
      await this.mutate('/settings/vacation', 'PUT', {
        enableAutoReply: value.enabled,
        responseSubject: value.subject,
        responseBodyPlainText: value.messageText,
        restrictToContacts: value.contactsOnly,
        restrictToDomain: value.domainOnly,
        startTime: value.firstDay ? millis(value.firstDay) : undefined,
        endTime: value.lastDay ? millis(value.lastDay, true) : undefined,
      });
    const v = await this.get<{
      enableAutoReply?: boolean;
      responseSubject?: string;
      responseBodyPlainText?: string;
      restrictToContacts?: boolean;
      restrictToDomain?: boolean;
      startTime?: string;
      endTime?: string;
    }>('/settings/vacation');
    const day = (time?: string, end = false) => {
      if (!time) return null;
      const date = new Date(Number(time) - (end ? 1 : 0));
      return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-');
    };
    return {
      enabled: !!v.enableAutoReply,
      subject: v.responseSubject ?? '',
      messageText: v.responseBodyPlainText ?? '',
      contactsOnly: !!v.restrictToContacts,
      domainOnly: !!v.restrictToDomain,
      firstDay: day(v.startTime),
      lastDay: day(v.endTime, true),
    };
  }
  async renameLabel(id: string, name: string) {
    return this.label(
      await this.mutate<GoogleLabel>(
        '/labels/' + encodeURIComponent(id),
        'PATCH',
        { name },
      ),
    );
  }
  async profile() {
    return (await this.get<{ historyId: string }>('/profile')).historyId;
  }
  private label(l: GoogleLabel): Label {
    return {
      ...l,
      accountId: this.account.id,
      kind: 'label',
      color: l.color
        ? { background: l.color.backgroundColor, text: l.color.textColor }
        : undefined,
    };
  }
  async labels() {
    const labels = (
      await this.get<{ labels: GoogleLabel[] }>('/labels')
    ).labels.map((l) => this.label(l));
    const byName = new Map(labels.map((l) => [l.name, l.id]));
    for (const label of labels) {
      const slash = label.name.lastIndexOf('/');
      label.parentId =
        slash < 0 ? null : (byName.get(label.name.slice(0, slash)) ?? null);
    }
    return labels;
  }
  async list(page?: string, q?: string) {
    const res = await this.get<{
      threads?: { id: string }[];
      nextPageToken?: string;
    }>(
      '/threads?' +
        query({
          pageToken: page,
          q,
          maxResults: '40',
          includeSpamTrash: 'true',
        }),
    );
    return {
      ids: res.threads?.map((t) => t.id) ?? [],
      next: res.nextPageToken,
    };
  }
  async history(start: string, page?: string) {
    const res = await this.get<{
      history?: Change[];
      historyId: string;
      nextPageToken?: string;
    }>(
      '/history?' +
        query({ startHistoryId: start, pageToken: page, maxResults: '100' }),
    );
    return {
      historyId: res.historyId,
      ids: historyIds(res.history ?? []),
      next: res.nextPageToken,
    };
  }
  private async hydrateText(messageId: string, part: Part): Promise<void> {
    if (
      part.body?.attachmentId &&
      !part.filename &&
      ['text/plain', 'text/html'].includes(part.mimeType ?? '') &&
      !part.headers?.some((h) => h.name.toLowerCase() === 'content-id')
    ) {
      const id = part.body.attachmentId,
        path = cachePath(this.cache, this.account.id, messageId, id);
      const readPrefix = async (file: string) => {
        const handle = await open(file, 'r');
        try {
          const { buffer, bytesRead } = await handle.read(
            Buffer.alloc(maxStoredBodyBytes),
            0,
            maxStoredBodyBytes,
            0,
          );
          return buffer.subarray(0, bytesRead);
        } finally {
          await handle.close();
        }
      };
      let data: Buffer;
      try {
        data = await readPrefix(path);
      } catch {
        const tmp = path + '.' + randomUUID();
        try {
          await this.download(messageId, id, tmp);
          await rename(tmp, path);
          data = await readPrefix(path);
        } finally {
          await rm(tmp, { force: true });
        }
      }
      part.body = { size: data.length, data: data.toString('base64url') };
    }
    for (const child of part.parts ?? [])
      await this.hydrateText(messageId, child);
  }
  private async messages(raw: { messages: GmailMessage[] }, full: boolean) {
    if (full)
      for (const m of raw.messages)
        if (m.payload) await this.hydrateText(m.id, m.payload);
    return raw.messages.map((m) =>
      normalize(this.account.id, m, (id, b) => {
        const path = cachePath(this.cache, this.account.id, m.id, id),
          tmp = path + '.' + randomUUID();
        writeFileSync(tmp, b, { mode: 0o600 });
        renameSync(tmp, path);
      }),
    );
  }
  async threads(ids: string[], full = false) {
    const result = new Map<string, Message[]>();
    for (let offset = 0; offset < ids.length; offset += 40) {
      const group = ids.slice(offset, offset + 40);
      if (group.length === 1) {
        const id = group[0]!;
        try {
          result.set(
            id,
            await this.messages(
              await this.get(
                '/threads/' +
                  encodeURIComponent(id) +
                  '?format=' +
                  (full ? 'full' : 'metadata'),
              ),
              full,
            ),
          );
        } catch (e) {
          if (!(e instanceof Fault && e.statusCode === 404)) throw e;
        }
        continue;
      }
      const boundary = 'batch_' + randomUUID();
      const body =
        group
          .map(
            (id, i) =>
              '--' +
              boundary +
              '\r\nContent-Type: application/http\r\nContent-ID: <item-' +
              i +
              '>\r\n\r\nGET ' +
              root +
              '/threads/' +
              encodeURIComponent(id) +
              '?format=' +
              (full ? 'full' : 'metadata') +
              ' HTTP/1.1\r\n\r\n',
          )
          .join('') +
        '--' +
        boundary +
        '--\r\n';
      const res = await this.request(
        this.urls.batch + '/batch/gmail/v1',
        {
          method: 'POST',
          headers: { 'Content-Type': 'multipart/mixed; boundary=' + boundary },
          body,
        },
        true,
        group.length * 10,
      );
      const sep = /boundary="?([^";\s]+)/i.exec(
        res.headers.get('content-type') ?? '',
      )?.[1];
      if (!sep) throw new Fault(502, 'Missing batch boundary');
      const parts = (await res.text()).split('--' + sep).slice(1, -1);
      if (parts.length !== group.length)
        throw new Fault(502, 'Incomplete Gmail batch');
      for (const [i, p] of parts.entries()) {
        const status = Number(/HTTP\/1\.1 (\d{3})/.exec(p)?.[1]);
        if (status === 404) continue;
        if (status !== 200)
          throw new Fault(
            status === 403 && /rateLimitExceeded/i.test(p)
              ? 429
              : status || 502,
            'Google batch part failed',
          );
        const data = JSON.parse(p.slice(p.indexOf('{')).trim()) as {
          id: string;
          messages: GmailMessage[];
        };
        if (data.id !== group[i])
          throw new Fault(502, 'Unexpected batch thread');
        result.set(data.id, await this.messages(data, full));
      }
    }
    return result;
  }
  async *contacts() {
    type Person = {
      names?: { displayName: string }[];
      photos?: { url: string }[];
      emailAddresses?: { value: string }[];
    };
    for (const other of [false, true]) {
      let page: string | undefined;
      do {
        const url =
          this.urls.people +
          '/v1/' +
          (other ? 'otherContacts' : 'people/me/connections') +
          '?' +
          query({
            [other ? 'readMask' : 'personFields']:
              'names,emailAddresses,photos',
            pageToken: page,
            pageSize: '1000',
          });
        const res = (await (await this.request(url)).json()) as {
          otherContacts?: Person[];
          connections?: Person[];
          nextPageToken?: string;
        };
        for (const p of res.connections ?? res.otherContacts ?? [])
          for (const addr of p.emailAddresses ?? []) {
            const contact: Partial<Contact> & { email: string } = {
              email: addr.value,
            };
            if (p.names?.[0]) contact.name = p.names[0].displayName;
            if (p.photos?.[0]) contact.avatarUrl = p.photos[0].url;
            yield contact;
          }
        page = res.nextPageToken;
      } while (page);
    }
  }
  async download(mid: string, id: string, file: string) {
    const res = await this.request(
      this.urls.gmail +
        root +
        '/messages/' +
        encodeURIComponent(mid) +
        '/attachments/' +
        encodeURIComponent(id),
    );
    if (!res.body) throw new Fault(502, 'Empty attachment response');
    await pipeline(
      Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0]),
      parser.parser({ packStrings: false }),
      async function* (tokens) {
        let key = '',
          carry = '',
          seen = false;
        for await (const t of tokens) {
          if (t.name === 'keyValue') key = t.value;
          if (key !== 'data') continue;
          if (t.name === 'startString') seen = true;
          if (t.name === 'stringChunk') {
            const str = carry + t.value,
              n = str.length - (str.length % 4);
            if (n) yield Buffer.from(str.slice(0, n), 'base64url');
            carry = str.slice(n);
          }
          if (t.name === 'endString') {
            if (carry) yield Buffer.from(carry, 'base64url');
            carry = '';
            key = '';
          }
        }
        if (!seen) throw new Fault(502, 'Missing attachment data');
      },
      createWriteStream(file, { flags: 'wx', mode: 0o600 }),
    );
  }
  async draftId(message: Message) {
    let page: string | undefined;
    do {
      const result = await this.get<{
        drafts?: { id: string; message: { id: string } }[];
        nextPageToken?: string;
      }>(
        '/drafts?' +
          query({
            q:
              message.rfc822MessageId &&
              /^<?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+>?$/.test(
                message.rfc822MessageId,
              )
                ? 'rfc822msgid:' + message.rfc822MessageId
                : undefined,
            pageToken: page,
            maxResults: '500',
          }),
      );
      const hit = result.drafts?.find((d) => d.message.id === message.id);
      if (hit) return hit.id;
      page = result.nextPageToken;
    } while (page);
  }
  async replay(m: Modifier, ctx: ReplayContext): Promise<ReplayResult> {
    if (
      (m.type === 'remind' && !m.archive) ||
      (m.type === 'sendDraft' && m.sendAt)
    )
      return {};
    if (m.type === 'createLabel') {
      const existing = (await this.labels()).find((l) => l.name === m.name);
      if (existing) return { label: existing };
      const label = await this.mutate<GoogleLabel>('/labels', 'POST', {
        name: m.name,
        color: m.color
          ? { backgroundColor: m.color.background, textColor: m.color.text }
          : undefined,
      });
      return { label: this.label(label) };
    }
    if (
      m.type === 'saveDraft' ||
      m.type === 'sendDraft' ||
      m.type === 'discardDraft'
    ) {
      const d = m.type === 'saveDraft' ? m.draft : ctx.draft;
      if (!d) throw new Fault(409, 'Draft unavailable');
      let id = ctx.draft?.providerDraftId;
      if (m.type === 'discardDraft') {
        if (id)
          try {
            await this.mutate('/drafts/' + encodeURIComponent(id), 'DELETE');
          } catch (e) {
            if (!(e instanceof Fault && e.statusCode === 404)) throw e;
          }
        return {};
      }
      if (m.type === 'saveDraft' && !id && ctx.retry) {
        const previous = await this.get<{ drafts?: { id: string }[] }>(
          '/drafts?' + query({ q: 'rfc822msgid:' + messageId(ctx.key) }),
        );
        id = previous.drafts?.[0]?.id;
      }
      if (
        m.type === 'sendDraft' &&
        ctx.retry &&
        (
          await this.list(
            undefined,
            'in:sent rfc822msgid:' + messageId(ctx.key),
          )
        ).ids.length
      )
        return {};
      const message = { threadId: d.threadId, raw: await mime(d, ctx) };
      if (m.type === 'sendDraft') {
        await this.mutate(
          id ? '/drafts/send' : '/messages/send',
          'POST',
          id ? { id, message } : message,
        );
        return {};
      }
      const saved = await this.mutate<{
        id: string;
        message: { id: string; threadId: string };
      }>(
        id ? '/drafts/' + encodeURIComponent(id) : '/drafts',
        id ? 'PUT' : 'POST',
        { message },
      );
      return { providerDraftId: saved.id, message: saved.message };
    }
    if (m.type === 'unsubscribe') {
      if (
        ctx.retry &&
        (
          await this.list(
            undefined,
            'in:sent rfc822msgid:' + messageId(ctx.key),
          )
        ).ids.length
      )
        return {};
      const msg = ctx.parent;
      const headerUrl = /<(https?:\/\/[^<>\s]+)>/i.exec(
        msg?.listUnsubscribe ?? '',
      )?.[1];
      if (
        headerUrl?.toLowerCase().startsWith('https://') &&
        /^list-unsubscribe=one-click$/i.test(
          msg?.listUnsubscribePost?.trim() ?? '',
        )
      ) {
        await oneClick(new URL(headerUrl), () => ctx.beginOneClick?.());
        return {};
      }
      const mailto = /<mailto:([^>]+)>/i.exec(
        ctx.parent?.listUnsubscribe ?? '',
      )?.[1];
      if (!mailto) {
        const anchor = msg?.bodyHtml?.matchAll(
          /<a\b[^>]*?\shref\s*=\s*(["'])(https?:\/\/[^"'<>]+)\1[^>]*>([\s\S]*?)<\/a>/gi,
        );
        const bodyLink = Array.from(anchor ?? [])
          .find((match) =>
            /unsubscribe|manage\s+preferences/i.test(
              match[3]!.replace(/<[^>]*>/g, ''),
            ),
          )?.[2]
          ?.replaceAll('&amp;', '&');
        const actionUrl = headerUrl ?? bodyLink;
        if (actionUrl && URL.canParse(actionUrl))
          return { actionUrl: new URL(actionUrl).href };
        throw new Fault(422, 'No unsubscribe target');
      }
      const url = new URL('mailto:' + mailto);
      const d: Draft = {
        id: ctx.key,
        accountId: m.accountId,
        kind: 'new',
        from: { email: this.account.email },
        to: [{ email: decodeURIComponent(url.pathname) }],
        cc: [],
        bcc: [],
        subject: url.searchParams.get('subject') ?? 'unsubscribe',
        bodyHtml: 'Unsubscribe',
        attachments: [],
        updatedAt: Date.now(),
      };
      await this.mutate('/messages/send', 'POST', {
        raw: await mime(d, { ...ctx, parent: undefined }),
      });
      return {};
    }
    if (m.type === 'modifyLabels' && !m.add.length && !m.remove.length)
      return {};
    const message = 'messageIds' in m,
      ids = message ? m.messageIds : m.threadIds,
      [addLabelIds, removeLabelIds] = labelChange(m);
    for (const id of ids) {
      const path =
        '/' + (message ? 'messages' : 'threads') + '/' + encodeURIComponent(id);
      if (m.type === 'deleteForever') {
        try {
          await this.mutate(path, 'DELETE');
        } catch (e) {
          if (!(e instanceof Fault && e.statusCode === 404)) throw e;
        }
      } else if (m.type === 'trash' || m.type === 'untrash')
        await this.mutate(path + '/' + m.type, 'POST');
      else
        await this.mutate(path + '/modify', 'POST', {
          addLabelIds,
          removeLabelIds,
        });
    }
    return {};
  }
}
