import MailComposer from 'nodemailer/lib/mail-composer/index.js';
import addressparser from 'nodemailer/lib/addressparser/index.js';
import { createHash } from 'node:crypto';
import type { Draft, EmailAddress, Message, ReplayContext } from './types.js';
export function addresses(value: string): EmailAddress[] {
  return addressparser(value, { flatten: true })
    .filter((v) => v.address)
    .map((v) => ({ email: v.address, name: v.name || undefined }));
}
export function messageId(key: string) {
  return (
    '<' + createHash('sha256').update(key).digest('hex') + '@ultrahuman.local>'
  );
}
export async function mime(d: Draft, ctx: ReplayContext) {
  const parent = ctx.parent,
    reply = parent?.rfc822MessageId;
  const attachments = await Promise.all(
    d.attachments.map(async (a) => ({
      filename: a.filename,
      contentType: a.mimeType,
      cid: a.contentId,
      path: await ctx.attachment(a.messageId, a.id),
    })),
  );
  const addr = (a: EmailAddress) => ({ address: a.email, name: a.name ?? '' });
  const mail = new MailComposer({
    from: addr(d.from),
    to: d.to.map(addr),
    cc: d.cc.map(addr),
    bcc: d.bcc.map(addr),
    subject: d.subject,
    html: d.bodyHtml,
    messageId: messageId(ctx.key),
    inReplyTo: reply,
    references: reply ? [...(parent?.references ?? []), reply] : undefined,
    attachments,
    disableUrlAccess: true,
  }).compile();
  mail.keepBcc = true;
  return (await mail.build()).toString('base64url');
}
export interface Part {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { attachmentId?: string; data?: string; size?: number };
  parts?: Part[];
}
export interface GmailMessage {
  id: string;
  threadId: string;
  historyId?: string;
  internalDate: string;
  labelIds?: string[];
  snippet?: string;
  payload?: Part;
  sizeEstimate?: number;
}
export function normalize(
  accountId: string,
  raw: GmailMessage,
  onInline: (id: string, data: Buffer) => void,
): Message {
  const header = (p: Part, n: string) =>
    p.headers?.find((h) => h.name.toLowerCase() === n)?.value ?? '';
  const root = raw.payload ?? {},
    h = (n: string) => header(root, n);
  const labels = raw.labelIds ?? [],
    date = Date.parse(h('date'));
  const m: Message = {
    id: raw.id,
    threadId: raw.threadId,
    accountId,
    historyId: raw.historyId,
    internalDate: Number(raw.internalDate),
    date: Number.isFinite(date) ? date : undefined,
    labelIds: labels,
    from: addresses(h('from'))[0] ?? { email: '' },
    to: addresses(h('to')),
    cc: addresses(h('cc')),
    bcc: addresses(h('bcc')),
    replyTo: addresses(h('reply-to')),
    subject: h('subject'),
    snippet: raw.snippet ?? '',
    rfc822MessageId: h('message-id') || undefined,
    inReplyTo: h('in-reply-to') || undefined,
    references: h('references').match(/<[^>]+>/g) ?? undefined,
    listUnsubscribe: h('list-unsubscribe') || undefined,
    listUnsubscribePost: h('list-unsubscribe-post') || undefined,
    listId: h('list-id') || undefined,
    attachments: [],
    hasAttachments: false,
    isUnread: labels.includes('UNREAD'),
    isStarred: labels.includes('STARRED'),
    isDraft: labels.includes('DRAFT'),
    isSent: labels.includes('SENT'),
    sizeEstimate: raw.sizeEstimate,
  };
  function visit(p: Part) {
    const body = p.body ?? {},
      type = p.mimeType ?? 'application/octet-stream',
      cid = header(p, 'content-id').replace(/^<|>$/g, '') || undefined;
    if (p.filename || cid || body.attachmentId) {
      const id = body.attachmentId ?? 'part-' + (p.partId ?? '0');
      if (!body.attachmentId && body.data !== undefined)
        onInline(id, Buffer.from(body.data, 'base64url'));
      m.attachments.push({
        id,
        messageId: m.id,
        filename: p.filename || cid || 'attachment',
        mimeType: type,
        size: body.size ?? 0,
        contentId: cid,
        isInline: !!cid || /^inline/i.test(header(p, 'content-disposition')),
        url:
          '/api/' +
          [accountId, 'attachments', m.id, id]
            .map(encodeURIComponent)
            .join('/'),
      });
    } else if (body.data && ['text/plain', 'text/html'].includes(type)) {
      const key = type === 'text/html' ? 'bodyHtml' : 'bodyText';
      const charset = /charset\s*=\s*"?([^;"\s]+)/i.exec(
        header(p, 'content-type'),
      )?.[1];
      const remaining = 256 * 1024 - Buffer.byteLength(m[key] ?? '');
      if (!remaining) return;
      const data = Buffer.from(
        body.data.slice(0, 4 * Math.ceil(remaining / 3)),
        'base64url',
      );
      let text: string;
      try {
        text = new TextDecoder(charset ?? 'utf-8').decode(data);
      } catch {
        text = data.toString();
      }
      const bounded = Buffer.from(text).subarray(0, remaining);
      m[key] =
        (m[key] ?? '') + new TextDecoder().decode(bounded, { stream: true });
    }
    p.parts?.forEach(visit);
  }
  visit(root);
  m.hasAttachments =
    !!m.attachments.length || /attachment/i.test(h('content-disposition'));
  return m;
}
