import type {
  Account,
  EmailAddress,
  Label,
  ListId,
  Thread,
} from '@ultrahuman/core'
import { formatListDate, formatSnoozeBadge } from '@ultrahuman/core/dates'

export const inboxFamily = (id: ListId) =>
  ['inbox', 'important', 'other'].includes(id) || id.startsWith('split:')
export function listTitle(
  id: ListId,
  labels: Label[] = [],
  splits: { id: string; name: string }[] = [],
) {
  if (id.startsWith('search:')) return 'Results for ' + id.slice(7)
  if (id.startsWith('split:'))
    return splits.find((s) => s.id === id.slice(6))?.name ?? id.slice(6)
  if (id.startsWith('label:'))
    return labels.find((l) => l.id === id.slice(6))?.name ?? id.slice(6)
  return id[0]!.toUpperCase() + id.slice(1)
}

export function senderLabels(
  contacts: EmailAddress[],
  account?: Account,
  keep = new Set<string>(),
) {
  const me = new Set(
    [account?.email, ...(account?.aliases ?? []).map((a) => a.email)].map((s) =>
      s?.toLowerCase(),
    ),
  )
  const byEmail = new Map<string, EmailAddress>()
  for (const contact of contacts) {
    const key = contact.email.toLowerCase()
    if (!byEmail.get(key)?.name?.trim()) byEmail.set(key, contact)
  }
  const unique = [...byEmail.values()]
  const others = unique.filter((c) => !me.has(c.email.toLowerCase()))
  if (!others.length)
    return unique.length
      ? [
          {
            contact:
              unique.find((c) => keep.has(c.email.toLowerCase())) ?? unique[0]!,
            name: 'Me',
          },
        ]
      : []
  const visible = unique.filter(
    (c) => !me.has(c.email.toLowerCase()) || keep.has(c.email.toLowerCase()),
  )
  return visible.map((c) => {
    const name = c.name?.trim()
    const email = c.email.toLowerCase()
    const label = me.has(email)
      ? 'Me'
      : name
        ? visible.length === 1
          ? name
          : name.split(/\s+/)[0]!
        : visible.length === 1
          ? email
          : email.split('@')[0]!
    return { contact: c, name: label }
  })
}

export function fitNames(
  names: string[],
  width: number,
  measure: (s: string) => number,
  matched: ReadonlySet<number> = new Set(),
) {
  const all = names.map((_, i) => i)
  if (names.length < 3 || measure(names.join(', ')) <= width) return all
  const tail = [names.length - 1]
  let room = width - measure(names[0]! + ' .. ' + names.at(-1)!)
  for (let i = names.length - 2; i > 0; i--) {
    const size = measure(names[i]! + ', ')
    if (size <= room || matched.has(i)) {
      room -= size
      tail.unshift(i)
    }
  }
  return [0, ...tail]
}

export function senderInfo(t: Thread, listId: ListId) {
  const messages = t.messages ?? []
  const recipientView = t.hasDrafts || listId === 'sent'
  let contacts = (recipientView ? t.recipients : t.senders) ?? t.participants
  if (t.hasDrafts && messages.length) {
    const last = messages.at(-1)!
    contacts = [...last.to, ...(last.cc ?? []), ...(last.bcc ?? [])]
  } else if (listId === 'sent' && messages.some((m) => m.isSent))
    contacts = messages.filter((m) => m.isSent).flatMap((m) => m.to)
  else if (messages.length) contacts = messages.map((m) => m.from)
  return {
    contacts,
    prefix: t.hasDrafts
      ? (messages.length || t.messageCount) > 1
        ? 'Drafts'
        : 'Draft'
      : '',
  }
}

// Reminder dates in ThreadActions._getReminder (page.js 324127–324141).
export function reminderTooltip(
  at: number,
  now: number,
  defaults: { hour: number; minute: number },
  onlyIfNoReply?: boolean,
) {
  const date = new Date(at)
  const today = new Date(now)
  const tomorrow = new Date(now)
  tomorrow.setDate(today.getDate() + 1)
  const week = new Date(now)
  week.setDate(today.getDate() + 7)
  const defaultTime =
    date.getHours() === defaults.hour && date.getMinutes() === defaults.minute
  let day: string
  if (date.toDateString() === today.toDateString()) day = 'today'
  else if (date.toDateString() === tomorrow.toDateString()) day = 'tomorrow'
  else if (date < week) day = date.toLocaleString('en-US', { weekday: 'long' })
  else {
    const n = date.getDate()
    const suffix =
      n >= 11 && n <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
    day =
      date.toLocaleString('en-US', { month: defaultTime ? 'long' : 'short' }) +
      ' ' +
      n +
      suffix
    if (date.getFullYear() !== today.getFullYear())
      day += ', ' + date.getFullYear()
  }
  const time = defaultTime
    ? ''
    : ' at ' +
      date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return 'Returning: ' + day + time + (onlyIfNoReply ? ' if no reply' : '')
}

export function dateInfo(t: Thread, listId: ListId, now = Date.now()) {
  const { scheduledSendAt, reminder, snoozedUntil } = t.meta
  const at = scheduledSendAt ?? reminder?.at ?? snoozedUntil
  if (at != null)
    return {
      text:
        (scheduledSendAt != null ? 'Scheduled: ' : 'Remind me: ') +
        formatListDate(at, now),
      modifier: scheduledSendAt != null ? 'scheduled' : 'snoozed',
      title: formatSnoozeBadge(at, now),
    }
  const message = t.messages
    ?.filter((m) =>
      listId === 'sent'
        ? m.isSent
        : listId === 'drafts'
          ? m.isDraft
          : !m.isDraft && !m.isSent,
    )
    .at(-1)
  const date =
    (!listId.startsWith('search:') && message?.internalDate) || t.lastMessageAt
  return {
    text: date ? formatListDate(date, now) : '',
    modifier: '',
    title: date ? new Date(date).toLocaleString() : '',
  }
}

export function visibleLabels(t: Thread, list: ListId, labels: Label[]) {
  return labels.filter(
    (l) =>
      t.labelIds.includes(l.id) &&
      list !== 'label:' + l.id &&
      l.messageListVisibility !== 'hide' &&
      ((l.type === 'user' && !l.name.startsWith('[Superhuman]')) ||
        (l.id === 'TRASH' && list.startsWith('search:')) ||
        (l.id === 'SPAM' && list !== 'spam' && t.isInSpam)),
  )
}

export function emptyMessage(id: ListId, offline: boolean, template?: string) {
  if (offline) return 'This folder is not available offline.'
  if (template === 'respond') return 'Nothing to respond to yet.'
  if (template === 'fyi') return 'No new updates yet.'
  if (inboxFamily(id)) return "You've hit Inbox Zero!"
  return id.startsWith('search:')
    ? 'No conversations found.'
    : 'No conversations found here.'
}

export type ListEntry = {
  id: string
  rank: number
  height: number
  heading?: string
  date?: number
}
const civilDay = (d: Date) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
const months =
  'January February March April May June July August September October November December'.split(
    ' ',
  )
function dateGroup(at: number, now: Date) {
  const d = new Date(at),
    age = civilDay(now) - civilDay(d)
  const month = months[d.getMonth()]!
  if (age <= 0) return 'Today'
  if (age === 1) return 'Yesterday'
  if (age < 7) {
    const n = d.getDate(),
      suffix =
        n % 100 >= 11 && n % 100 <= 13
          ? 'th'
          : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')
    return month + ' ' + n + suffix
  }
  if (d.getFullYear() !== now.getFullYear())
    return month + ' ' + d.getFullYear()
  if (d.getMonth() === now.getMonth()) return 'Earlier this month'
  const week = new Date(now)
  week.setDate(week.getDate() - 7)
  return week.getMonth() === d.getMonth() ? 'Earlier in ' + month : month
}
export function listEntries(
  ids: string[],
  at: (i: number) => Thread | undefined,
  list: ListId,
  now = new Date(),
) {
  const search = list.startsWith('search:')
  const segmented =
    !search && !['snoozed', 'reminders', 'scheduled'].includes(list)
  const groups: {
    heading: string
    recent: boolean
    date: number
    entries: ListEntry[]
  }[] = []
  ids.forEach((id, rank) => {
    const t = at(rank),
      date = t?.lastMessageAt ?? 0
    const heading = segmented ? dateGroup(date, now) : ''
    const age = segmented ? civilDay(now) - civilDay(new Date(date)) : 0
    let group = groups.at(-1)
    if (!group || group.heading !== heading) {
      group = { heading, recent: age > 0 && age < 7, date, entries: [] }
      groups.push(group)
    }
    group.entries.push({
      id,
      rank,
      height: search && t?.hasAttachments ? 68 : 36,
    })
  })
  const entries: ListEntry[] = []
  const mergeFrom = groups.findIndex(
    (group, index) =>
      group.recent && group.entries.length <= 2 && groups[index + 1]?.recent,
  )
  groups.forEach((g, i) => {
    const merged = mergeFrom >= 0 && i >= mergeFrom && g.recent
    if (i && (!merged || i === mergeFrom))
      entries.push({
        id: 'group:' + g.date,
        rank: g.entries[0]!.rank,
        height: 48,
        heading: merged ? 'Last 7 days' : g.heading,
        date: g.date,
      })
    for (const entry of g.entries) entries.push(entry)
  })
  return entries
}

export function labelColor(label: Label) {
  const palette = [
    'default',
    'seoul',
    'pink',
    'green',
    'purple',
    'lavender',
    'orange',
    'graypink',
  ]
  let hash = 0
  for (const ch of label.name.toLowerCase())
    hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0
  const fallback =
    label.id === 'SPAM'
      ? 'watermelon'
      : label.id === 'TRASH'
        ? 'default'
        : palette[Math.abs(hash) % palette.length]!
  // Matching classes select the theme-specific foreground paired with this swatch.
  return (label.color?.background || fallback).replace(/^#/, '').toLowerCase()
}
