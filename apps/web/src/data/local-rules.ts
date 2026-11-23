import type { ListId, Modifier, Thread, Message } from '@ultrahuman/core'
export function belongs(t: Thread, l: ListId): boolean {
  if (l.startsWith('label:')) return t.labelIds.includes(l.slice(6))
  if (l === 'trash') return t.isInTrash
  if (l === 'spam') return t.isInSpam
  if (t.isInTrash || t.isInSpam) return false
  switch (l) {
    case 'inbox':
      return t.isInInbox
    case 'done':
      return !!t.meta.isDone
    case 'all':
      return true
    case 'starred':
      return t.isStarred
    case 'important':
      return t.isInInbox && t.isImportant
    case 'other':
      return t.isInInbox && !t.isImportant
    case 'sent':
      return t.labelIds.includes('SENT')
    case 'snoozed':
      return !!t.meta.snoozedUntil
    case 'reminders':
      return !!t.meta.reminder && t.meta.reminder.at <= Date.now()
    case 'scheduled':
      return !!t.meta.scheduledSendAt
    case 'drafts':
      return t.hasDrafts
  }
  return l.startsWith('label:')
    ? t.labelIds.includes(l.slice(6))
    : l.startsWith('split:') && t.isInInbox && t.meta.splitId === l.slice(6)
}
function labels(old: string[], add: string[], remove: string[]) {
  return [...new Set([...old.filter((x) => !remove.includes(x)), ...add])]
}
export function apply(t: Thread, m: Modifier): Thread | undefined {
  if (t.accountId !== m.accountId) return t
  const meta = { ...t.meta }
  let ids = t.labelIds
  let unread = t.unreadCount
  let messages = t.messages
  if (m.type === 'modifyMessageLabels') {
    if (!messages?.some((x) => m.messageIds.includes(x.id))) return t
    messages = messages.map((x) =>
      m.messageIds.includes(x.id)
        ? withLabels(x, labels(x.labelIds, m.add, m.remove))
        : x,
    )
    ids = [...new Set(messages.flatMap((x) => x.labelIds))]
    unread = messages.filter((x) => x.isUnread).length
  } else {
    if (!('threadIds' in m) || !m.threadIds.includes(t.id)) return t
    let add: string[] = [],
      remove: string[] = []
    switch (m.type) {
      case 'deleteForever':
        return undefined
      case 'modifyLabels':
        if (m.cancelReminder) {
          meta.reminder = null
          meta.snoozedUntil = null
        }
        if (m.assignSplit !== undefined)
          meta.splitId = meta.assignedSplit = m.assignSplit
        add = m.add
        remove = m.remove
        break
      case 'star':
        ;(m.starred ? add : remove).push('STARRED')
        break
      case 'markRead':
        ;(m.read ? remove : add).push('UNREAD')
        break
      case 'trash':
        add = ['TRASH']
        remove = ['INBOX', 'SPAM']
        break
      case 'untrash':
        add = ['INBOX']
        remove = ['TRASH']
        break
      case 'snooze':
        meta.snoozeOnlyIfNoReply = m.onlyIfNoReply ?? true
        meta.snoozedUntil = m.until
        ;(m.until ? remove : add).push('INBOX')
        break
      case 'remind':
        meta.autoReminder = !!m.at && !!m.automatic
        if (m.archive) {
          remove.push('INBOX')
          meta.snoozedUntil = m.at
          meta.snoozeOnlyIfNoReply = m.onlyIfNoReply
        }
        meta.reminder = m.at
          ? { at: m.at, onlyIfNoReply: m.onlyIfNoReply }
          : null
        break
    }
    ids = labels(ids, add, remove)
    if (add.includes('UNREAD')) unread = t.messageCount
    if (remove.includes('UNREAD')) unread = 0
    if (add.length || remove.length)
      messages = messages?.map((x) =>
        withLabels(x, labels(x.labelIds, add, remove)),
      )
  }
  const has = (id: string) => ids.includes(id)
  if (
    m.type === 'trash' ||
    (m.type === 'modifyLabels' && m.add.includes('INBOX'))
  )
    meta.snoozedUntil = null
  meta.isDone =
    meta.snoozedUntil == null && !has('INBOX') && !has('SPAM') && !has('TRASH')
  return {
    ...t,
    labelIds: ids,
    meta,
    messages,
    unreadCount: unread,
    isInInbox: has('INBOX'),
    isStarred: has('STARRED'),
    isImportant: has('IMPORTANT'),
    isInTrash: has('TRASH'),
    isInSpam: has('SPAM'),
    hasDrafts: has('DRAFT'),
  }
}
function withLabels(x: Message, labelIds: string[]): Message {
  return {
    ...x,
    labelIds,
    isStarred: labelIds.includes('STARRED'),
    isUnread: labelIds.includes('UNREAD'),
    isDraft: labelIds.includes('DRAFT'),
    isSent: labelIds.includes('SENT'),
  }
}
