import {
  getSnoozePresets,
  getSendLaterPresets,
  parseNaturalDate,
} from '@ultrahuman/core/dates'
import type { Contact } from '@ultrahuman/core'
import type { AppCommand } from '../../commands/catalog'
import type { CommandArgument } from '../../commands/intents'
import { commandPreferences } from '../../commands/preferences'
import type { CommandMailbox } from '../../commands/mailbox'
import { commandScore } from './suggestions'

export interface PickerRow {
  id: string
  title: string
  side?: string
  keys?: string
  inUse?: boolean
  footer?: boolean
  inert?: boolean
  argument?: CommandArgument
  link?: string
  ranges?: [number, number][]
}
const reserved = new Set(
  'chat chatter chats done draft drafts important inbox other reminders sent snoozed star starred todo unread'.split(
    ' ',
  ),
)
const row = (title: string, value = title): PickerRow => ({
  id: value,
  title,
  argument: { value },
})
function filtered(rows: PickerRow[], q: string) {
  if (!q) return rows
  return rows
    .map((row) => ({ row, score: commandScore(row.title, q) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.row)
}
export function pickerRows(
  c: AppCommand,
  mail: CommandMailbox,
  query: string,
  contacts: Contact[],
  now: Date,
): PickerRow[] {
  const q = query.trim(),
    { threads, labels, accounts, accountId } = mail
  const sender = threads[0]?.participants.find(
    (p) => p.email !== accounts.find((a) => a.id === accountId)?.email,
  )?.email
  const domain = sender?.split('@')[1]
  const domainAllowed =
    domain &&
    ![
      'gmail.com',
      'outlook.com',
      'yahoo.com',
      'hotmail.com',
      'icloud.com',
    ].includes(domain)
  switch (c.picker) {
    case 'time': {
      const schedule = c.id === 'SEND_LATER',
        jump = c.id === 'JUMP_TO_DATE'
      const lastUsed =
        commandPreferences().lastTime[
          accountId + '/' + (schedule ? 'schedule' : 'reminder')
        ]
      const presets = jump
        ? ['next week', 'next month', 'in 3 months'].flatMap((label) => {
            const time = parseNaturalDate(label, { now })
            return time ? [{ label, date: time.date }] : []
          })
        : schedule
          ? getSendLaterPresets(now, { lastUsed })
          : getSnoozePresets(now, {
              lastUsed,
              mode: c.id === 'SNOOZE' ? 'snooze' : 'remind',
            })
      const parsed = q && parseNaturalDate(q, { now })
      if (q && !jump)
        for (const label of [
          'a few hours',
          'later today',
          'later',
          ...(schedule ? [] : ['forever']),
        ]) {
          const parsed = parseNaturalDate(label, { now })
          if (parsed && commandScore(label, q) > 0)
            (presets as { label: string; date: Date }[]).push({
              label,
              date: parsed.date,
            })
        }
      const dates = presets.filter((p) => !q || commandScore(p.label, q) > 0)
      if (parsed) dates.unshift({ label: q, date: parsed.date })
      const seen = new Set<number>()
      const rows: PickerRow[] = dates.flatMap(({ label, date }) => {
        const at = +date
        if (seen.has(at)) return []
        seen.add(at)
        const side =
          at >= 4e12
            ? '¯\\_(ツ)_/¯'
            : date
                .toLocaleString(undefined, {
                  ...(date.toDateString() === now.toDateString()
                    ? {}
                    : { weekday: 'short' }),
                  ...(at - +now >= 7 * 86400000
                    ? { month: 'short', day: 'numeric' }
                    : {}),
                  ...(date.getFullYear() !== now.getFullYear()
                    ? { year: 'numeric' }
                    : {}),
                  hour: 'numeric',
                  minute: '2-digit',
                })
                .toUpperCase()
        return [{ id: String(at), title: label, side, argument: { at } }]
      })
      if (schedule && mail.draft?.scheduledSendAt) {
        if (q && ['now', 'immediately'].some((s) => commandScore(s, q) > 0))
          rows.unshift({
            ...row('now'),
            argument: { at: null },
            side: 'Send now',
          })
        rows.push({
          ...row('Unschedule'),
          argument: { at: null },
          footer: true,
        })
      }
      if (
        !q &&
        threads.some((t) => t.meta.snoozedUntil || t.meta.reminder) &&
        c.id === 'SNOOZE'
      )
        rows.push({
          ...row('Remove Reminder & Move to Inbox', 'remove'),
          footer: true,
        })
      if (!rows.length)
        rows.push({
          id: 'empty',
          title: 'No matching date found',
          footer: true,
          inert: true,
        })
      return rows
    }
    case 'label': {
      const move = c.id === 'MOVE',
        usage = commandPreferences().labelUsage
      const options = labels.filter(
        (l) =>
          !l.id.startsWith('pending:') &&
          (l.type === 'user' ||
            (move && ['INBOX', 'TRASH', 'SPAM'].includes(l.id))),
      )
      if (move) {
        for (const [id, name] of [
          ['__done', 'Done'],
          ['SPAM', 'Spam'],
          ['TRASH', 'Trash'],
          ...(mail.splits.length
            ? [
                ['__important', 'Important'],
                ['__other', 'Other'],
              ]
            : []),
        ] as [string, string][]) {
          if (!options.some((l) => l.id === id) && mail.listId !== id.slice(2))
            options.push({ id, name, type: 'system', accountId })
        }
      }
      const used = (id: string) =>
        threads.length > 0 && threads.every((t) => t.labelIds.includes(id))
      const systemOrder = ['__other', '__important', '__done', 'TRASH', 'SPAM']
      const ranked = options.map((l) => {
        const title =
          l.type === 'system'
            ? l.name[0]!.toUpperCase() + l.name.slice(1).toLowerCase()
            : l.name
        const lastUsed = usage[accountId + '/' + l.id] ?? 0
        const match = q ? commandScore(title, q) : 1
        const score =
          match === 0
            ? 0
            : match +
              (move ? 0 : used(l.id) ? (q ? 3 : 2) : !q && lastUsed ? 1 : 0)
        return {
          item: {
            ...row(title, l.id),
            inUse: move
              ? !['TRASH', 'SPAM', '__done'].includes(l.id) &&
                (mail.listId === l.id.toLowerCase() ||
                  mail.listId === 'label:' + l.id)
              : used(l.id),
            keys: move
              ? (
                  { TRASH: '#', SPAM: '!', __done: 'e' } as Record<
                    string,
                    string
                  >
                )[l.id]
              : undefined,
          },
          score,
          lastUsed,
          order: move ? systemOrder.indexOf(l.id) : 0,
        }
      })
      const result: PickerRow[] = ranked
        .filter((r) => r.score > 0)
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.lastUsed - a.lastUsed ||
            b.order - a.order ||
            a.item.title.localeCompare(b.item.title, undefined, {
              numeric: true,
            }),
        )
        .map((r) => r.item)
      if (
        q &&
        !reserved.has(q.toLowerCase()) &&
        !labels.some((l) => l.name.toLowerCase() === q.toLowerCase())
      )
        result.push({
          id: 'new',
          title: `Create ${move && accounts[mail.accountIndex]?.provider === 'outlook' ? 'folder' : 'label'} “${q}”`,
          footer: true,
          argument: { value: q, create: true },
        })
      return result
    }
    case 'new-split': {
      const existing = mail.splits.find(
        (s) => s.name.toLowerCase() === q.toLowerCase(),
      )
      if (existing)
        return [
          {
            ...row('Go to “' + existing.name + '” Split Inbox', existing.id),
            footer: true,
          },
        ]
      return q
        ? [
            {
              ...row('Create Split Inbox “' + q + '”', q),
              argument: { value: q, create: true },
              footer: true,
            },
          ]
        : [
            {
              id: 'empty',
              title: 'Please try another name',
              footer: true,
              inert: true,
            },
          ]
    }
    case 'importance': {
      const name = c.id === 'MOVE_TO_IMPORTANT' ? 'Important' : 'Other'
      const rows = [row('Move conversation to ' + name, 'conversation')]
      if (sender)
        rows.push(
          row('Move all conversations from ' + sender + ' to ' + name, sender),
        )
      if (domainAllowed)
        rows.push(
          row('Move all conversations from ' + domain + ' to ' + name, domain),
        )
      return rows
    }
    case 'new-snippet':
      return filtered(
        [row('Private Snippet', 'private'), row('Team Snippet', 'team')],
        q,
      )
    case 'help':
      return [
        'Contact Support',
        'Talk to Sales',
        'Help Center',
        'Shortcuts',
      ].map((s) => row(s))
    case 'support':
      return [
        'Help Center',
        'Share Feedback',
        'How do I…?',
        'Billing Support',
        'Attend a Live Webinar',
        'Attend Calendar Webinar',
        'Attend Mobile Webinar',
      ].map((s) => row(s))
    case 'invite':
      return ['Add to Team', 'Refer to Superhuman Mail'].map((s) => row(s))
    case 'recover':
      return [
        ...(threads.some((t) => t.meta.scheduledSendAt)
          ? [row('Reschedule')]
          : []),
        row('Edit Message'),
        row('Discard'),
      ]
    case 'exclude':
      return sender
        ? [
            row('Exclude sender email (' + sender + ')', sender),
            row('Exclude sender domain (' + domain + ')', domain),
          ]
        : []
    case 'sensitivity':
      return filtered([row('None')], q)
    case 'token':
      return q
        ? [{ ...row('Generate token "' + q + '"', q), footer: true }]
        : [
            {
              id: 'empty',
              inert: true,
              title: 'Type a name for the token',
              footer: true,
            },
          ]
    case 'split':
      return filtered(
        mail.splits.map((s) => row(s.name, s.id)),
        q,
      )
    case 'contact':
      return contacts.map((s) => ({
        ...row(s.name ?? s.email, s.email),
        side: s.email,
      }))
    case 'account':
      return [
        ...filtered(
          accounts.map((a, i) => ({
            ...row(a.email, a.id),
            inUse: a.id === accountId,
            keys: i < 9 ? 'ctralt+' + (i + 1) : undefined,
            link: '/' + i + '/inbox',
          })),
          q,
        ),
        { ...row('Add Account', 'add'), footer: true },
      ]
    case 'snippet': {
      const usage = commandPreferences().snippetUsage
      const result = filtered(
        [...mail.snippets]
          .sort(
            (a, b) =>
              (usage[accountId + '/' + b.id] ?? 0) -
              (usage[accountId + '/' + a.id] ?? 0),
          )
          .map((s) => ({ ...row(s.name, s.id), side: 'Me' })),
        q,
      )
      if (q && !result.length)
        result.push({
          ...row(`Create Snippet “${q}”`, q),
          argument: { create: true, value: q },
          footer: true,
        })
      return result
    }
    case 'filter': {
      const names =
        accounts.find((a) => a.id === accountId)?.provider === 'outlook'
          ? ['Unread']
          : ['Unread', 'Starred', 'Important', 'No reply']
      const q = mail.route.kind === 'search' ? mail.route.q.split(/\s+/) : []
      const rows: PickerRow[] = names.map((s, i) => ({
        ...row(s, s.toLowerCase().replace(' ', '-')),
        keys: ['shift+u', 'shift+s', 'shift+i', 'shift+r'][i],
        inUse: q.includes(
          'is:' + ['unread', 'starred', 'important', 'sh_no_reply'][i],
        ),
      }))
      if (rows.some((r) => r.inUse))
        rows.push({ ...row('Clear filter', 'clear'), footer: true })
      return rows
    }
    case 'spam':
    case 'unsubscribe': {
      const spam = c.picker === 'spam'
      const rows = [
        row(spam ? 'Mark Spam' : 'Unsubscribe', spam ? 'spam' : 'unsubscribe'),
      ]
      if (sender)
        rows.push(
          ...(spam
            ? [
                row('Mark Spam, and block ' + sender, 'block-sender'),
                ...(domainAllowed
                  ? [row('Mark Spam, and block ' + domain, 'block-domain')]
                  : []),
              ]
            : [
                row('Unsubscribe, and Mark Done all from ' + sender, 'archive'),
                row('Unsubscribe, and Trash all from ' + sender, 'trash'),
                ...(domainAllowed
                  ? [row('Block Domain: ' + domain, 'block-domain')]
                  : []),
              ]),
        )
      return rows
    }
    case 'links': {
      const rows: PickerRow[] = []
      for (const m of threads[0]?.messages ?? []) {
        for (const a of m.attachments) rows.push(row(a.filename, a.id))
        const doc = new DOMParser().parseFromString(
          m.bodyHtml ?? '',
          'text/html',
        )
        for (const a of doc.querySelectorAll('a[href]')) {
          const url = a.getAttribute('href') ?? ''
          if (/^https?:\/\//i.test(url) && !rows.some((r) => r.id === url))
            rows.push({ ...row(a.textContent?.trim() || url, url), link: url })
        }
      }
      const result = filtered(rows, q)
      return result.length
        ? result
        : [
            {
              id: 'none',
              title: q
                ? 'No matching links or attachments'
                : 'No links or attachments',
              inert: true,
              footer: true,
            },
          ]
    }
    default:
      return []
  }
}
