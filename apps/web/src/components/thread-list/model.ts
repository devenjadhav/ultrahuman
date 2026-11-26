import type {
  Account,
  EmailAddress,
  Label,
  ListId,
  Thread,
} from '@ultrahuman/core'
import { formatListDate } from '@ultrahuman/core/dates'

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

// Account refreshes replace the catalog objects. Share their address lookup
// across rows without retaining accounts that have been replaced.
const addressesByAccount = new WeakMap<Account, ReadonlySet<string>>()
const noAddresses: ReadonlySet<string> = new Set()

function accountAddresses(account?: Account) {
  if (!account) return noAddresses
  const cached = addressesByAccount.get(account)
  if (cached) return cached
  const addresses = new Set([account.email.toLowerCase()])
  for (const alias of account.aliases ?? []) addresses.add(alias.email.toLowerCase())
  addressesByAccount.set(account, addresses)
  return addresses
}

// Spec 03 §4.6: a single contact uses the full display name or address.
export function singleSenderName(contact: EmailAddress, account?: Account) {
  const email = contact.email.toLowerCase()
  return accountAddresses(account).has(email) ? 'Me' : contact.name?.trim() || email
}

export function senderLabels(
  contacts: EmailAddress[],
  account?: Account,
  keep = new Set<string>(),
) {
  const me = accountAddresses(account)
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
  if (visible.length === 1) {
    const contact = visible[0]!
    return [{ contact, name: singleSenderName(contact, account) }]
  }
  return visible.map((c) => {
    const name = c.name?.trim()
    const email = c.email.toLowerCase()
    const label = me.has(email)
      ? 'Me'
      : name
        ? name.split(/\s+/)[0]!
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

// Spec 03 §4.6: only today's ordinary dates include a time. Adjacent rows
// usually share a local calendar day, even across a daylight-saving change.
export function listDateFormatter(now: number) {
  const midnight = new Date(now).setHours(0, 0, 0, 0)
  const tomorrow = new Date(now).setHours(24, 0, 0, 0)
  const dayAfterTomorrow = new Date(now).setHours(48, 0, 0, 0)
  let cachedDay: number | undefined
  let label = ''
  function formatDate(date: number) {
    if (date === 4e12 || date === 5e12)
      return formatListDate(date, now)
    if (date >= midnight && date < tomorrow) {
      const local = new Date(date)
      const hours = local.getHours()
      const minutes = String(local.getMinutes()).padStart(2, '0')
      return (hours % 12 || 12) + ':' + minutes + (hours < 12 ? ' AM' : ' PM')
    }
    const day = new Date(date).setHours(0, 0, 0, 0)
    if (day !== cachedDay) {
      label = formatListDate(date, now)
      cachedDay = day
    }
    return label
  }

  // Distinct deadlines share the same display formats for this list clock.
  let monthDay: Intl.DateTimeFormat | undefined
  let time: Intl.DateTimeFormat | undefined
  function deadlineTitle(at: number, label: string) {
    if (at === 4e12 || at === 5e12) return label
    let day: string
    if (at >= midnight && at < tomorrow) day = 'Today'
    else if (at >= tomorrow && at < dayAfterTomorrow) day = 'Tomorrow'
    else {
      monthDay ??= new Intl.DateTimeFormat('en-US', {
        month: 'short', day: 'numeric',
      })
      day = monthDay.format(at)
    }
    time ??= new Intl.DateTimeFormat('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true,
    })
    return day + ', ' + time.format(at)
  }

  // Bulk reminders and scheduled sends can share the same instant. Keep just
  // the last formatted deadline for this list clock, independent of its prefix.
  let deadline: { at: number; label: string; title: string } | undefined
  function formatDeadline(at: number) {
    if (deadline?.at !== at) {
      const label = formatDate(at)
      deadline = { at, label, title: deadlineTitle(at, label) }
    }
    return deadline
  }
  return { formatDate, formatDeadline }
}

export function dateInfo(
  t: Thread,
  listId: ListId,
  now = Date.now(),
  formatter = listDateFormatter(now),
) {
  const { scheduledSendAt, reminder, snoozedUntil } = t.meta
  const at = scheduledSendAt ?? reminder?.at ?? snoozedUntil
  if (at != null) {
    const deadline = formatter.formatDeadline(at)
    return {
      text:
        (scheduledSendAt != null ? 'Scheduled: ' : 'Remind me: ') +
        deadline.label,
      modifier: scheduledSendAt != null ? 'scheduled' : 'snoozed',
      title: deadline.title,
    }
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
    text: date ? formatter.formatDate(date) : '',
    modifier: '',
    title: date ? new Date(date).toLocaleString() : '',
  }
}

// Spec 03, _computeLabels: hide the current folder and filter system labels.
export function rowLabelSelector(labels: Label[], list: ListId) {
  const visible = new Map<string, { label: Label; rank: number; spamOnly: boolean }>()
  for (const label of labels) {
    if (label.messageListVisibility === 'hide' || list === 'label:' + label.id)
      continue
    const userLabel = label.type === 'user' && !label.name.startsWith('[Superhuman]')
    const trash = label.id === 'TRASH' && list.startsWith('search:')
    const spam = label.id === 'SPAM' && list !== 'spam'
    if (userLabel || trash || spam) {
      visible.set(label.id, { label, rank: visible.size, spamOnly: spam && !userLabel })
    }
  }
  return (thread: Thread) => {
    const chips = []
    for (const id of new Set(thread.labelIds)) {
      const chip = visible.get(id)
      if (chip && (!chip.spamOnly || thread.isInSpam)) chips.push(chip)
    }
    return chips.sort((a, b) => a.rank - b.rank).map(chip => chip.label)
  }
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
function dateGroup(d: Date, age: number, now: Date, weekAgo: Date) {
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
  return weekAgo.getMonth() === d.getMonth() ? 'Earlier in ' + month : month
}
export function listEntries(
  ids: string[],
  at: (i: number) => Thread | undefined,
  list: ListId,
  now = new Date(),
): ListEntry[] {
  const search = list.startsWith('search:')
  if (search || ['snoozed', 'reminders', 'scheduled'].includes(list)) {
    return ids.map((id, rank) => ({
      id,
      rank,
      height: search && at(rank)?.hasAttachments ? 68 : 36,
    }))
  }
  const groups: {
    heading: string
    recent: boolean
    date: number
    entries: ListEntry[]
  }[] = []
  const today = civilDay(now)
  const weekAgo = new Date(now)
  weekAgo.setDate(weekAgo.getDate() - 7)
  let previousAge: number | undefined
  let heading = ''
  ids.forEach((id, rank) => {
    const date = at(rank)?.lastMessageAt ?? 0
    const day = new Date(date)
    const age = today - civilDay(day)
    if (age !== previousAge) heading = dateGroup(day, age, now, weekAgo)
    previousAge = age
    let group = groups.at(-1)
    if (!group || group.heading !== heading) {
      group = { heading, recent: age > 0 && age < 7, date, entries: [] }
      groups.push(group)
    }
    group.entries.push({ id, rank, height: 36 })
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
