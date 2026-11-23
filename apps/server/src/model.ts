import type {
  Draft,
  EmailAddress,
  ListId,
  Message,
  Modifier,
  SplitInbox,
  SplitRule,
  Thread,
  ThreadMeta,
} from './types.js';

export const maxStoredBodyBytes = 256 * 1024;
export function limitBody(text: string, limit = maxStoredBodyBytes) {
  if (Buffer.byteLength(text) <= limit) return text;
  return new TextDecoder().decode(Buffer.from(text).subarray(0, limit), {
    stream: true,
  });
}
export function flags(m: Message): Message {
  const has = (label: string) => m.labelIds.includes(label);
  return {
    ...m,
    isUnread: has('UNREAD'),
    isDraft: has('DRAFT'),
    isStarred: has('STARRED'),
    isSent: has('SENT'),
  };
}
export function aggregate(messages: Message[], meta: ThreadMeta): Thread {
  const first = messages[0]!,
    last = messages.at(-1)!;
  const labels = [...new Set(messages.flatMap((m) => m.labelIds))];
  const people = new Map<string, EmailAddress>();
  for (const m of messages)
    for (const a of [m.from, ...m.to, ...m.cc])
      if (a.email) people.set(a.email.toLowerCase(), a);
  const unique = (arr: EmailAddress[]) => [
    ...new Map(
      arr.filter((p) => p.email).map((p) => [p.email.toLowerCase(), p]),
    ).values(),
  ];
  const attachments = messages.flatMap((m) => m.attachments);
  return {
    senders: unique(messages.map((m) => m.from)),
    recipients: unique(messages.flatMap((m) => [...m.to, ...m.cc, ...m.bcc])),
    lastReceivedAt: messages.filter((m) => !m.isDraft && !m.isSent).at(-1)
      ?.internalDate,
    lastSentAt: messages.filter((m) => m.isSent).at(-1)?.internalDate,
    lastDraftAt: messages.filter((m) => m.isDraft).at(-1)?.internalDate,
    attachments,
    hasCalendarInvite: attachments.some(
      (p) => p.mimeType === 'text/calendar' || /\.ics$/i.test(p.filename),
    ),
    id: last.threadId,
    accountId: last.accountId,
    historyId: last.historyId,
    subject: first.subject,
    snippet: last.snippet,
    participants: [...people.values()],
    labelIds: labels,
    lastMessageAt: last.internalDate,
    firstMessageAt: first.internalDate,
    messageCount: messages.length,
    unreadCount: messages.filter((m) => m.isUnread).length,
    hasDrafts: labels.includes('DRAFT'),
    hasAttachments: messages.some((m) => m.hasAttachments),
    isStarred: labels.includes('STARRED'),
    isImportant: labels.includes('IMPORTANT'),
    isInInbox: labels.includes('INBOX'),
    isInSpam: labels.includes('SPAM'),
    isInTrash: labels.includes('TRASH'),
    meta: {
      ...meta,
      // Matches core labelIdsToListMembership: a snoozed thread is neither in Inbox nor Done.
      isDone:
        meta.snoozedUntil == null &&
        !labels.some((l) => ['INBOX', 'TRASH', 'SPAM'].includes(l)),
    },
  };
}
export function labelChange(m: Modifier): [string[], string[]] {
  switch (m.type) {
    case 'modifyLabels':
    case 'modifyMessageLabels':
      return [m.add, m.remove];
    case 'trash':
      return [['TRASH'], ['INBOX', 'SPAM']];
    case 'untrash':
      return [['INBOX'], ['TRASH']];
    case 'markRead':
      return m.read ? [[], ['UNREAD']] : [['UNREAD'], []];
    case 'star':
      return m.starred ? [['STARRED'], []] : [[], ['STARRED']];
    case 'remind':
      return m.archive ? [[], ['INBOX']] : [[], []];
    case 'snooze':
      return m.until === null ? [['INBOX'], []] : [[], ['INBOX']];
    default:
      return [[], []];
  }
}
export function apply(
  messages: Message[],
  meta: ThreadMeta,
  m: Modifier,
): Message[] {
  if (m.type === 'deleteForever') return [];
  if (m.type === 'modifyLabels') {
    if (m.cancelReminder) {
      meta.reminder = null;
      meta.snoozedUntil = null;
    }
    if (m.assignSplit !== undefined) meta.assignedSplit = m.assignSplit;
  }
  if (m.type === 'remind' && m.archive) {
    meta.snoozedUntil = m.at;
    meta.snoozeOnlyIfNoReply = m.onlyIfNoReply;
  }
  if (m.type === 'remind' || m.type === 'snooze') delete meta.reminderError;
  if (m.type === 'remind') meta.autoReminder = !!m.at && !!m.automatic;
  if (m.type === 'remind')
    meta.reminder =
      m.at === null ? null : { at: m.at, onlyIfNoReply: m.onlyIfNoReply };
  if (m.type === 'snooze') {
    meta.snoozedUntil = m.until;
    meta.snoozeOnlyIfNoReply = m.onlyIfNoReply ?? true;
  }
  if (
    m.type === 'trash' ||
    (m.type === 'modifyLabels' && m.add.includes('INBOX'))
  )
    meta.snoozedUntil = null;
  const [add, remove] = labelChange(m);
  if (!add.length && !remove.length) return messages;
  return messages.map((msg) =>
    m.type === 'modifyMessageLabels' && !m.messageIds.includes(msg.id)
      ? msg
      : flags({
          ...msg,
          labelIds: [
            ...new Set([
              ...msg.labelIds.filter((l) => !remove.includes(l)),
              ...add,
            ]),
          ],
        }),
  );
}
export function draftMessage(d: Draft): Message {
  return flags({
    id: 'local:' + d.id,
    threadId: d.threadId || 'draft:' + d.id,
    accountId: d.accountId,
    internalDate: d.updatedAt,
    labelIds: ['DRAFT'],
    from: d.from,
    to: d.to,
    cc: d.cc,
    bcc: d.bcc,
    replyTo: [],
    subject: d.subject,
    snippet: d.bodyHtml.replace(/<[^>]+>/g, ' ').slice(0, 180),
    bodyHtml: d.bodyHtml,
    attachments: d.attachments,
    hasAttachments: !!d.attachments.length,
    isUnread: false,
    isSent: false,
    isDraft: true,
    isStarred: false,
  });
}
export function searchTerms(q: string) {
  return (q.match(/-?(?:[\w-]+:)?(?:"[^"]*"|[^\s]+)/g) ?? [])
    .map((term) => {
      const negative = term.startsWith('-');
      const text = negative ? term.slice(1) : term;
      const match =
        /^(from|to|cc|bcc|subject|label|list|filename|rfc822msgid|in|is|has|after|before|category):(.*)$/i.exec(
          text,
        );
      return {
        negative,
        field: match?.[1]?.toLowerCase() ?? '',
        value: (match?.[2] ?? text).replace(/^"|"$/g, '').toLowerCase(),
      };
    })
    .filter((t) => t.value);
}
export function fields(t: Thread, ms: Message[]) {
  const addresses = (arr: EmailAddress[]) =>
    arr.map((a) => [a.name, a.email].join(' ')).join(' ');
  return {
    subject: t.subject,
    content: ms
      .map((m) =>
        [m.snippet, m.bodyText, m.bodyHtml?.replace(/<[^>]+>/g, ' ')].join(' '),
      )
      .join(' '),
    from: addresses(ms.map((m) => m.from)),
    to: addresses(ms.flatMap((m) => m.to)),
    cc: addresses(ms.flatMap((m) => m.cc)),
    bcc: addresses(ms.flatMap((m) => m.bcc)),
    attachments: ms
      .flatMap((m) => m.attachments.map((a) => a.filename))
      .join(' '),
    labels: t.labelIds.join(' '),
    list: ms.map((m) => m.listId).join(' '),
    rfc822msgid: ms.map((m) => m.rfc822MessageId).join(' '),
  };
}
export const column = (field: string) =>
  ({
    filename: 'attachments',
    label: 'labels',
    is: 'labels',
    in: 'labels',
    has: 'attachments',
  })[field] ?? field;
export function matches(
  rule: SplitRule,
  t: Thread,
  ms: Message[],
  other: boolean,
): boolean {
  switch (rule.kind) {
    case 'all':
      return true;
    case 'important':
      return t.isImportant;
    case 'other':
      return other;
    case 'label':
      return rule.labelIds.some((l) => t.labelIds.includes(l));
    case 'from':
      return ms.some(
        (m) =>
          rule.addresses.some(
            (a) => a.toLowerCase() === m.from.email.toLowerCase(),
          ) ||
          rule.domains.some((d) =>
            m.from.email
              .toLowerCase()
              .endsWith('@' + d.toLowerCase().replace(/^@/, '')),
          ),
      );
    case 'query': {
      const data: Record<string, string> = fields(t, ms);
      return searchTerms(rule.query).every(({ field, value, negative }) => {
        let hit: boolean;
        if (field === 'has' && value === 'attachment') hit = t.hasAttachments;
        else if (field === 'is' && value === 'read') hit = !t.unreadCount;
        else if (field === 'in' && ['anywhere', 'all'].includes(value))
          hit = true;
        else if (field === 'after' || field === 'before') {
          const date = Date.parse(value.replaceAll('/', '-'));
          hit =
            field === 'after'
              ? t.lastMessageAt >= date
              : t.lastMessageAt < date;
        } else if (field === 'category')
          hit = t.labelIds.includes('CATEGORY_' + value.toUpperCase());
        else
          hit = (
            field ? (data[column(field)] ?? '') : Object.values(data).join(' ')
          )
            .toLowerCase()
            .includes(value);
        return negative ? !hit : hit;
      });
    }
    case 'and':
      return rule.rules.every((r) => matches(r, t, ms, other));
    case 'or':
      return rule.rules.some((r) => matches(r, t, ms, other));
    case 'not':
      return !matches(rule.rule, t, ms, other);
  }
}
export function membership(
  t: Thread,
  ms: Message[],
  splits: SplitInbox[],
  now = Date.now(),
): ListId[] {
  const ids: ListId[] = t.labelIds.map((l) => ('label:' + l) as ListId);
  if (t.isInTrash) ids.push('trash');
  if (t.isInSpam) ids.push('spam');
  if (t.isInTrash || t.isInSpam) return ids;
  ids.push('all');
  if (t.isInInbox && t.meta.snoozedUntil == null) {
    ids.push('inbox', t.isImportant ? 'important' : 'other');
    splits = splits.filter((s) => s.enabled !== false);
    const assigned = splits.find((s) => s.id === t.meta.assignedSplit);
    const claimed = splits.some(
      (s) => s.rule.kind !== 'other' && matches(s.rule, t, ms, false),
    );
    for (const s of splits)
      if (assigned ? s.id === assigned.id : matches(s.rule, t, ms, !claimed))
        ids.push(`split:${s.id}`);
  }
  if (
    splits.some(
      (s) =>
        s.alsoShowInImportantOther === false && ids.includes(`split:${s.id}`),
    )
  ) {
    const index = ids.indexOf(t.isImportant ? 'important' : 'other');
    if (index >= 0) ids.splice(index, 1);
  }
  if (t.isStarred) ids.push('starred');
  if (t.hasDrafts) ids.push('drafts');
  if (t.labelIds.includes('SENT')) ids.push('sent');
  if (t.meta.snoozedUntil != null) ids.push('snoozed');
  if (t.meta.reminder && t.meta.reminder.at <= now) ids.push('reminders');
  if (t.meta.scheduledSendAt != null) ids.push('scheduled');
  if (t.meta.isDone) ids.push('done');
  return ids;
}
