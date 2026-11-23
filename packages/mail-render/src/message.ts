import type { Message, EmailAddress } from '@ultrahuman/core';
import { escapeHtml as esc } from './tree.js';
import { sanitizeEmailHtml, sanitizeInline } from './sanitize.js';
import { textToHtml } from './text.js';
const label = (a: EmailAddress) =>
  a.name ? a.name + ' <' + a.email + '>' : a.email;
type Format = { locale?: string; tz?: string };
function date(m: Message, { locale = 'en-US', tz = 'UTC' }: Format) {
  const value = m.date ?? m.internalDate;
  return (
    new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: tz,
    }).format(value) +
    ' at ' +
    new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: tz,
    }).format(value)
  );
}
export function buildReplyQuote(m: Message, options: Format = {}) {
  return (
    '<div class="gmail_attr">On ' +
    esc(date(m, options)) +
    ' ' +
    esc(label(m.from)) +
    ' wrote:</div><blockquote class="gmail_quote">' +
    (m.bodyHtml ? sanitizeInline(m.bodyHtml) : textToHtml(m.bodyText ?? '')) +
    '</blockquote>'
  );
}
export function buildForwardHeader(m: Message, options: Format = {}) {
  return [
    '---------- Forwarded message ---------',
    'From: ' + label(m.from),
    'Date: ' + date(m, options),
    'Subject: ' + m.subject,
    'To: ' + m.to.map(label).join(', '),
  ]
    .map(esc)
    .join('<br>');
}
export function buildReplyRecipients(
  m: Message,
  mode: 'reply' | 'replyAll',
  ownAddresses: readonly string[],
) {
  const key = (s: string) => s.trim().toLowerCase();
  const own = new Set(ownAddresses.map(key)),
    seen = new Set(own);
  function unique(list: EmailAddress[]) {
    return list.filter((a) => {
      const k = key(a.email);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  const to = unique(m.replyTo.length ? m.replyTo : [m.from]);
  if (!to.length && own.has(key(m.from.email))) to.push(...unique(m.to));
  else if (mode === 'replyAll') to.push(...unique(m.to));
  return { to, cc: mode === 'replyAll' ? unique(m.cc) : [] };
}
export function findUnsubscribe(
  m: Pick<Message, 'listUnsubscribe' | 'bodyHtml'> & {
    listUnsubscribePost?: string;
    headers?: Record<string, string>;
  },
) {
  const headers = Object.fromEntries(
    Object.entries(m.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
  );
  const result: { oneClickUrl?: string; mailto?: string; url?: string } = {};
  const oneClick = /^List-Unsubscribe=One-Click$/i.test(
    (m.listUnsubscribePost ?? headers['list-unsubscribe-post'] ?? '').trim(),
  );
  for (const match of (
    m.listUnsubscribe ??
    headers['list-unsubscribe'] ??
    ''
  ).matchAll(/<([^<>]+)>/g)) {
    try {
      const u = new URL(match[1]!);
      if (u.protocol === 'mailto:') result.mailto ??= u.href;
      if (/^https?:$/.test(u.protocol)) result.url ??= u.href;
      if (oneClick && u.protocol === 'https:') result.oneClickUrl ??= u.href;
    } catch {
      continue;
    }
  }
  if (!result.url && m.bodyHtml)
    for (const a of sanitizeEmailHtml(m.bodyHtml).links) {
      if (!/unsubscribe|manage\s+preferences/i.test(a.text)) continue;
      if (/^https?:/.test(a.href)) result.url ??= a.href;
      if (/^mailto:/.test(a.href)) result.mailto ??= a.href;
    }
  return result;
}
