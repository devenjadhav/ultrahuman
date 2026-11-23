import type {
  Label,
  ListId,
  Modifier,
  SystemLabel,
  Thread,
  ThreadMeta,
} from './types.js'
const names: Record<SystemLabel, string> = {
  INBOX: 'Inbox',
  SENT: 'Sent',
  DRAFT: 'Drafts',
  TRASH: 'Trash',
  SPAM: 'Spam',
  STARRED: 'Starred',
  IMPORTANT: 'Important',
  UNREAD: 'Unread',
  CHAT: 'Chats',
  CATEGORY_PERSONAL: 'Primary',
  CATEGORY_SOCIAL: 'Social',
  CATEGORY_PROMOTIONS: 'Promotions',
  CATEGORY_UPDATES: 'Updates',
  CATEGORY_FORUMS: 'Forums',
}
export function isSystemLabel(id: string): id is SystemLabel {
  return Object.hasOwn(names, id)
}
export function labelDisplayName(label: string | Pick<Label, 'id' | 'name'>) {
  const id = typeof label === 'string' ? label : label.id
  return isSystemLabel(id)
    ? names[id]
    : typeof label === 'string'
      ? id
      : label.name
}
export function labelIdsToListMembership(
  labelIds: readonly string[],
  meta: ThreadMeta = {},
  now = Date.now(),
): ListId[] {
  const labels = new Set(labelIds)
  const lists: ListId[] = [...labels].map<ListId>((id) => `label:${id}`)
  if (labels.has('TRASH')) lists.push('trash')
  if (labels.has('SPAM')) lists.push('spam')
  if (labels.has('TRASH') || labels.has('SPAM')) return lists
  lists.push('all')
  if (meta.snoozedUntil != null) lists.push('snoozed')
  else if (labels.has('INBOX')) {
    lists.push('inbox', labels.has('IMPORTANT') ? 'important' : 'other')
    if (meta.splitId) lists.push(`split:${meta.splitId}`)
  } else if (meta.isDone ?? true) lists.push('done')
  if (meta.reminder && meta.reminder.at <= now) lists.push('reminders')
  if (meta.scheduledSendAt != null) lists.push('scheduled')
  if (labels.has('STARRED')) lists.push('starred')
  if (labels.has('DRAFT')) lists.push('drafts')
  if (labels.has('SENT')) lists.push('sent')
  return lists
}
export function withinBulkCutoff(
  t: Pick<Thread, 'id' | 'lastMessageAt' | 'unreadCount' | 'isStarred'>,
  target: import('./types.js').BulkSelectionTarget,
) {
  if (
    (target.keepUnread && t.unreadCount) ||
    (target.keepStarred && t.isStarred)
  )
    return false
  const cutoff = target.cutoff
  return (
    !cutoff ||
    t.lastMessageAt < cutoff.lastMessageAt ||
    (t.lastMessageAt === cutoff.lastMessageAt && t.id <= cutoff.id)
  )
}
function change(ids: string[], add: string[], remove: string[]) {
  const set = new Set(ids)
  for (const id of remove) set.delete(id)
  for (const id of add) set.add(id)
  return [...set]
}
export function applyModifierLocally(t: Thread, m: Modifier): Thread | null {
  if (
    t.accountId !== m.accountId ||
    ('threadIds' in m && !m.threadIds.includes(t.id))
  )
    return t
  const meta = { ...t.meta }
  let add: string[] = [],
    remove: string[] = []
  switch (m.type) {
    case 'deleteForever':
      return null
    case 'remind':
      meta.autoReminder = !!m.at && !!m.automatic
      meta.reminder =
        m.at === null ? null : { at: m.at, onlyIfNoReply: m.onlyIfNoReply }
      if (m.archive) {
        remove = ['INBOX']
        meta.snoozedUntil = m.at
        meta.snoozeOnlyIfNoReply = m.onlyIfNoReply
      }
      break
    case 'snooze':
      meta.snoozeOnlyIfNoReply = m.onlyIfNoReply ?? true
      meta.snoozedUntil = m.until
      if (m.until !== null) {
        remove = ['INBOX']
      } else add = ['INBOX']
      break
    case 'trash':
      add = ['TRASH']
      remove = ['INBOX', 'SPAM']
      meta.snoozedUntil = null
      break
    case 'untrash':
      remove = ['TRASH']
      add = ['INBOX']
      break
    case 'modifyLabels':
      if (m.cancelReminder) {
        meta.reminder = null
        meta.snoozedUntil = null
      }
      if (m.assignSplit !== undefined)
        meta.splitId = meta.assignedSplit = m.assignSplit
    case 'modifyMessageLabels':
      add = m.add
      remove = m.remove
      break
    case 'markRead':
      if (m.read) remove = ['UNREAD']
      else add = ['UNREAD']
      break
    case 'star':
      if (m.starred) add = ['STARRED']
      else remove = ['STARRED']
      break
    default:
      return t
  }
  const targeted =
    m.type === 'modifyMessageLabels' ? new Set(m.messageIds) : null
  if (targeted && !t.messages?.some((msg) => targeted.has(msg.id))) return t
  const messages = t.messages?.map((msg) => {
    if (targeted && !targeted.has(msg.id)) return msg
    const labelIds = change(msg.labelIds, add, remove)
    return {
      ...msg,
      labelIds,
      isUnread: labelIds.includes('UNREAD'),
      isStarred: labelIds.includes('STARRED'),
      isSent: labelIds.includes('SENT'),
      isDraft: labelIds.includes('DRAFT'),
    }
  })
  const labelIds = targeted
    ? [...new Set(messages!.flatMap((msg) => msg.labelIds))]
    : change(t.labelIds, add, remove)
  const has = (id: string) => labelIds.includes(id)
  if (
    [...add, ...remove].some(
      (id) => id === 'INBOX' || id === 'SPAM' || id === 'TRASH',
    )
  )
    meta.isDone =
      !has('INBOX') &&
      meta.snoozedUntil == null &&
      !has('TRASH') &&
      !has('SPAM')
  const unreadCount = targeted
    ? messages!.filter((msg) => msg.isUnread).length
    : !has('UNREAD')
      ? 0
      : add.includes('UNREAD')
        ? t.messageCount
        : t.unreadCount
  return {
    ...t,
    meta,
    labelIds,
    messages,
    isInInbox: has('INBOX'),
    isInTrash: has('TRASH'),
    isInSpam: has('SPAM'),
    isStarred: has('STARRED'),
    hasDrafts: has('DRAFT'),
    isImportant: has('IMPORTANT'),
    unreadCount,
  }
}
