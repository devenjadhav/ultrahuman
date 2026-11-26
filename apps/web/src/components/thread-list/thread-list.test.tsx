// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { useState } from 'react'
import type { Account, Label, ListId, Thread } from '@ultrahuman/core'
import { formatListDate, formatSnoozeBadge } from '@ultrahuman/core/dates'
import { fakeServer } from '../../data/dev/fakeServer'
import { AccountContext, DataContext } from '../../data/hooks'
import { CheckBox } from './ListGlyph'
import { ListView } from './ListView'
import { ThreadListItem } from './ThreadListItem'
import {
  useThreadListController,
  type ThreadListController,
} from './controller'
import {
  rowLabelSelector,
  dateInfo,
  listDateFormatter,
  emptyMessage,
  reminderTooltip,
  fitNames,
  listEntries,
  senderLabels,
  senderInfo,
} from './model'
import { SplitTabs } from '../split-inbox/SplitTabs'
const now = +new Date(2026, 10, 23, 9, 5)
const user: Account = {
  id: 'demo',
  displayName: 'Alex',
  email: 'alex@example.com',
  provider: 'gmail',
  aliases: [{ email: 'alias@example.com' }],
  createdAt: 0,
  position: 0,
}
const person = { email: 'ana@example.org', name: 'Ana Lee' }
const thread: Thread = {
  id: 'a',
  accountId: 'demo',
  lastMessageAt: now,
  firstMessageAt: now,
  subject: 'Meeting notes',
  snippet: 'Here are the notes.',
  labelIds: ['Work'],
  unreadCount: 1,
  messageCount: 3,
  hasAttachments: false,
  hasDrafts: false,
  isStarred: false,
  isImportant: false,
  isInInbox: true,
  isInSpam: false,
  isInTrash: false,
  meta: {},
  participants: [person],
}
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 900,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => 360,
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    value: () => {},
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})
it('keeps catalog order and filters folder, hidden and system chips on recycled rows', () => {
  const labels = ['first', 'SPAM', 'hidden', 'TRASH', 'last', '[Superhuman]internal'].map(id => ({
    accountId: user.id, id, name: id,
    type: id === 'TRASH' || id === 'SPAM' ? 'system' as const : 'user' as const,
    messageListVisibility: id === 'hidden' ? 'hide' as const : 'show' as const,
  }))
  const row = { ...thread, labelIds: ['TRASH', 'last', 'last', 'hidden', 'SPAM', 'first', '[Superhuman]internal', 'gone'] }
  const search = rowLabelSelector(labels, 'search:notes')
  expect(search(row).map(l => l.id)).toEqual(['first', 'TRASH', 'last'])
  expect(search({ ...row, isInSpam: true }).map(l => l.id)).toEqual(['first', 'SPAM', 'TRASH', 'last'])
  expect(rowLabelSelector(labels, 'label:first')(row).map(l => l.id)).toEqual(['last'])
})
describe('sender column', () => {
  it.each([
    [[person], ['Ana Lee']],
    [[{ email: 'Alias@Example.com', name: 'Alex Smith' }], ['Me']],
    [[{ email: 'Ana@Example.org', name: '  ' }], ['ana@example.org']],
    [[{ email: 'Ana@Example.org' }], ['ana@example.org']],
    [[{ email: user.email }, { email: 'ALIAS@example.com' }], ['Me']],
    [[{ email: user.email }, person], ['Ana Lee']],
    [
      [person, person, { email: 'Lee@Example.com' }],
      ['Ana', 'lee'],
    ],
  ] as const)('formats %j', (contacts, expected) =>
    expect(senderLabels([...contacts], user).map((s) => s.name)).toEqual(
      expected,
    ),
  )
  it.each([
    ['IDFC First Bank', 'rajaram'],
    ['Costco Wholesale', 'costco'],
    ['Skill Development Updates', 'trainers'],
    ['Microsoft', 'me'],
  ])('uses the From summary for %s before detail arrives', (name, recipient) => {
    const sender = { name, email: 'updates@example.org' }
    const to = { email: recipient + '@example.net' }
    const summary = { ...thread, senders: [sender], recipients: [to], participants: [sender, to] }
    expect(senderInfo(summary, 'inbox').contacts).toEqual([sender])
    expect(senderInfo(summary, 'sent').contacts).toEqual([to])
    expect(senderInfo({ ...summary, hasDrafts: true }, 'drafts').contacts).toEqual([to])
    expect(senderInfo({ ...summary, senders: undefined }, 'inbox').contacts).toEqual(summary.participants)
  })
  it('keeps the display name when a later copy of the address has no name', () => {
    expect(senderLabels([person, { email: person.email.toUpperCase() }], user)).toEqual([
      { contact: person, name: 'Ana Lee' },
    ])
  })
  it('updates the Me label when the active account gains or loses an alias', () => {
    const runtime = fakeServer()
    const box = runtime.mailbox(user.id)
    box.ingest([thread])
    box.patch('all', { loaded: true, ids: [thread.id], total: 1 })
    runtime.accounts.setState({ items: [user] })
    const view = render(
      <DataContext.Provider value={runtime}>
        <ListView accountId={user.id} listId="all" />
      </DataContext.Provider>,
    )
    const label = view.container.querySelector('.ThreadListItem-from-label')
    expect(label?.textContent).toBe('Ana Lee')
    act(() => runtime.accounts.setState({
      items: [{ ...user, aliases: [{ email: person.email.toUpperCase() }] }],
    }))
    expect(label?.textContent).toBe('Me')
    act(() => runtime.accounts.setState({ items: [user] }))
    expect(label?.textContent).toBe('Ana Lee')
  })
  it('fits middle names starting at the end and preserves a search match', () => {
    const names = ['Ann', 'Bill', 'Chris', 'Di']
    expect(fitNames(names, 17, (s) => s.length)).toEqual([0, 2, 3])
    expect(fitNames(names, 9, (s) => s.length, new Set([1]))).toEqual([0, 1, 3])
  })
  it('uses last recipients for drafts and sent recipients in Sent', () => {
    const t = {
      ...thread,
      messages: [
        {
          to: [{ email: 'm@x', name: 'Morgan Red' }],
          from: person,
          isSent: true,
          isDraft: true,
        },
      ],
    } as Thread
    expect(senderInfo(t, 'sent').contacts.map((c) => c.name)).toEqual([
      'Morgan Red',
    ])
    expect(senderInfo({ ...t, hasDrafts: true }, 'drafts')).toEqual({
      prefix: 'Draft',
      contacts: [{ email: 'm@x', name: 'Morgan Red' }],
    })
  })
})
it('describes reminder date, non-default time and reply condition on the action bar', () => {
  const defaults = { hour: 8, minute: 0 }
  const when = (month: number, day: number, hour = 8) =>
    +new Date(2026, month, day, hour)
  expect(reminderTooltip(when(10, 23, 12), now, defaults, true)).toBe(
    'Returning: today at 12:00 PM if no reply',
  )
  expect(reminderTooltip(when(10, 24), now, defaults)).toBe(
    'Returning: tomorrow',
  )
  expect(reminderTooltip(when(10, 25), now, defaults)).toBe(
    'Returning: Wednesday',
  )
  expect(reminderTooltip(when(11, 11), now, defaults)).toBe(
    'Returning: December 11th',
  )
  expect(reminderTooltip(when(12, 21, 16), now, defaults)).toBe(
    'Returning: Jan 21st, 2027 at 4:00 PM',
  )
})
it('prioritizes scheduled send over reminder and snooze, then the standard date', () => {
  const meta = {
    scheduledSendAt: 4e12,
    reminder: { at: 5e12, onlyIfNoReply: true },
    snoozedUntil: now,
  }
  expect(dateInfo({ ...thread, meta }, 'scheduled', now).text).toBe(
    'Scheduled: Someday',
  )
  expect(
    dateInfo(
      { ...thread, meta: { ...meta, scheduledSendAt: null } },
      'reminders',
      now,
    ).text,
  ).toBe('Remind me: Never')
  expect(
    dateInfo({ ...thread, meta: { snoozedUntil: now } }, 'snoozed', now)
      .modifier,
  ).toBe('snoozed')
  expect(dateInfo(thread, 'inbox', now).text).toBe('9:05 AM')
  expect(
    dateInfo({ ...thread, lastMessageAt: +new Date(2025, 2, 21) }, 'sent', now)
      .text,
  ).toBe('3/21/2025')
})
it('reuses a bulk deadline across row types and refreshes it when the list clock changes', () => {
  const tomorrow = +new Date(2026, 10, 24, 9)
  const formatter = listDateFormatter(now)
  const reminder = { ...thread, meta: { snoozedUntil: tomorrow } }
  const scheduled = { ...thread, meta: { scheduledSendAt: tomorrow } }
  const first = formatter.formatDeadline(tomorrow)
  expect(dateInfo(reminder, 'inbox', now, formatter)).toEqual({
    text: 'Remind me: NOV 24', title: 'Tomorrow, 9:00 AM', modifier: 'snoozed',
  })
  expect(dateInfo(scheduled, 'scheduled', now, formatter)).toEqual({
    text: 'Scheduled: NOV 24', title: 'Tomorrow, 9:00 AM', modifier: 'scheduled',
  })
  expect(formatter.formatDeadline(tomorrow)).toBe(first)
  expect(formatter.formatDeadline(tomorrow + 60000).title).toBe('Tomorrow, 9:01 AM')
  expect(listDateFormatter(tomorrow).formatDeadline(tomorrow).title).toBe('Today, 9:00 AM')
})
it('keeps distinct deadline labels and exact local times across calendar boundaries', () => {
  const clocks = [
    new Date(2026, 2, 7, 12),
    new Date(2026, 9, 31, 12),
    new Date(2026, 11, 31, 12),
  ]
  for (const now of clocks) {
    const formatter = listDateFormatter(+now)
    const midnight = new Date(now).setHours(0, 0, 0, 0)
    for (const minutes of [-1, 0, 30, 1439, 1440, 1500, 1560, 2879, 2880, 2940, 4320]) {
      const at = midnight + minutes * 60000
      expect(formatter.formatDeadline(at)).toEqual({
        at,
        label: formatListDate(at, now),
        title: formatSnoozeBadge(at, now),
      })
    }
    for (const [at, label] of [[4e12, 'Someday'], [5e12, 'Never']] as const)
      expect(formatter.formatDeadline(at)).toEqual({ at, label, title: label })
  }
})
it('shares older day labels while keeping same-day times and exact tooltips per message', () => {
  const formatter = listDateFormatter(now)
  const { formatDate } = formatter
  const first = +new Date(2026, 10, 22, 0, 5)
  const last = +new Date(2026, 10, 22, 23, 55)
  for (const at of [first, last]) {
    const row = dateInfo({ ...thread, lastMessageAt: at }, 'search:', now, formatter)
    expect(row.text).toBe('NOV 22')
    expect(row.title).toBe(new Date(at).toLocaleString())
  }
  expect(formatDate(+new Date(2025, 10, 22))).toBe('11/22/2025')
  expect(formatDate(now)).toBe('9:05 AM')
  expect(formatDate(now + 60000)).toBe('9:06 AM')
  expect(formatDate(4e12)).toBe('Someday')
  expect(formatDate(5e12)).toBe('Never')
  expect(listDateFormatter(+new Date(2026, 10, 24)).formatDate(now)).toBe('NOV 23')
})
it('uses local midnight boundaries and a 12-hour clock on short and long days', () => {
  for (const [month, day] of [[2, 8], [10, 1]] as const) {
    const format = listDateFormatter(+new Date(2026, month, day, 12)).formatDate
    const start = +new Date(2026, month, day)
    const end = +new Date(2026, month, day + 1)
    for (let at = start; at < end; at += 15 * 60000) {
      expect(format(at)).toBe(new Date(at).toLocaleTimeString('en-US', {
        hour: 'numeric', minute: '2-digit', hour12: true,
      }))
    }
    expect(format(end)).toBe(month === 2 ? 'MAR 9' : 'NOV 2')
    expect(format(start - 1)).toBe(month === 2 ? 'MAR 7' : 'OCT 31')
  }
})
it('segments dated folders, drops leading headings and sizes search attachments', () => {
  const rows = [
    thread,
    { ...thread, id: 'b', lastMessageAt: now - 86400000, hasAttachments: true },
  ]
  expect(
    listEntries(['a', 'b'], (i) => rows[i], 'inbox', new Date(now)).map(
      (e) => e.heading ?? e.id,
    ),
  ).toEqual(['a', 'Yesterday', 'b'])
  expect(
    listEntries(['a', 'b'], (i) => rows[i], 'search:notes').map(
      (e) => e.height,
    ),
  ).toEqual([36, 68])
})
it('groups adjacent local dates across the month boundary and a repeated day', () => {
  const today = new Date(2026, 10, 3)
  const dates = [
    today,
    new Date(2026, 10, 2, 23),
    new Date(2026, 10, 2),
    new Date(2026, 10, 1),
    new Date(2026, 9, 31),
    new Date(2026, 9, 1),
    new Date(2025, 9, 1),
  ]
  const ids = dates.map((_, i) => String(i))
  const rows = dates.map((date) => ({ ...thread, lastMessageAt: +date }))
  const entries = listEntries(ids, (i) => rows[i], 'inbox', today)
  expect(entries.map((entry) => entry.heading ?? entry.id)).toEqual([
    '0', 'Last 7 days', '1', '2', '3', '4', 'Earlier in October', '5',
    'October 2025', '6',
  ])
})
it.each([
  ['inbox', false, undefined, "You've hit Inbox Zero!"],
  ['split:team', false, 'respond', 'Nothing to respond to yet.'],
  ['search:abc', false, undefined, 'No conversations found.'],
  ['trash', false, undefined, 'No conversations found here.'],
  ['drafts', true, undefined, 'This folder is not available offline.'],
] as const)('empty state %s', (list, offline, template, text) =>
  expect(emptyMessage(list, offline, template)).toBe(text),
)
it.each([
  'unread',
  'read',
  'selected',
  'highlighted',
  'departing',
  'draft',
  'scheduled',
] as const)('row structure – %s', (state) => {
  const r = fakeServer()
  r.mailbox('demo').ingest([
    {
      ...thread,
      unreadCount: state === 'read' ? 0 : 1,
      isStarred: state === 'selected',
      hasDrafts: state === 'draft',
      meta: state === 'scheduled' ? { scheduledSendAt: 4e12 } : {},
    },
  ])
  const { container } = render(
    <DataContext.Provider value={r}>
      <AccountContext.Provider value="demo">
        <ThreadListItem
          id="a"
          rank={2}
          account={user}
          listId="search:notes"
          labelsForRow={rowLabelSelector([], 'search:notes')}
          c={{} as ThreadListController}
          selected={state === 'selected'}
          highlighted={['highlighted', 'draft', 'selected'].includes(state)}
          departing={state === 'departing'}
          multi={false}
          unreadMode={false}
          now={now}
          senderWidth={180}
        />
      </AccountContext.Provider>
    </DataContext.Provider>,
  )
  // Keep snapshots independent of timezone and SVG asset revisions.
  container.querySelectorAll('svg').forEach((svg) => svg.replaceChildren())
  container.querySelector('.ThreadListItem-datetime')?.removeAttribute('title')
  expect(container.firstElementChild).toMatchSnapshot()
})
it('groups recycled read rows only while contrast is on and the row is inactive', () => {
  const runtime = fakeServer()
  const mailbox = runtime.mailbox('demo')
  mailbox.ingest([{ ...thread, unreadCount: 0 }])
  const row = (unreadMode: boolean, selected = false, highlighted = false) => (
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <ThreadListItem
          id={thread.id} rank={0} listId="inbox" labelsForRow={() => []}
          c={{} as ThreadListController} senderWidth={180} now={now}
          selected={selected} highlighted={highlighted} departing={false}
          multi={selected} unreadMode={unreadMode}
        />
      </AccountContext.Provider>
    </DataContext.Provider>
  )
  const view = render(row(false))
  const sender = view.container.querySelector('.ThreadListItem-from-label-font')!
  const subject = view.container.querySelector('.ThreadListItem-subject')!
  expect(sender.classList.contains('isReadSender')).toBe(true)
  expect(sender.classList.contains('isContrastSender')).toBe(false)
  const classes = view.getByRole('row').classList
  expect(classes.contains('isContrastRead')).toBe(false)
  view.rerender(row(true))
  expect(classes.contains('isContrastRead')).toBe(true)
  expect(sender.classList.contains('isContrastSender')).toBe(true)
  view.rerender(row(true, true))
  expect(sender.classList.contains('isContrastSender')).toBe(false)
  expect(classes.contains('isContrastRead')).toBe(false)
  view.rerender(row(true, false, true))
  expect(sender.classList.contains('isContrastSender')).toBe(true)
  expect(classes.contains('isContrastRead')).toBe(false)
  view.rerender(row(true))
  expect(classes.contains('isContrastRead')).toBe(true)
  expect(subject.classList.contains('isUnreadSubject')).toBe(false)
  act(() => mailbox.ingest([{ ...thread, unreadCount: 1 }]))
  expect(subject.classList.contains('isUnreadSubject')).toBe(true)
  expect(sender.classList.contains('isContrastSender')).toBe(false)
  expect(sender.classList.contains('isReadSender')).toBe(false)
  expect(classes.contains('isContrastRead')).toBe(false)
})
it('keeps checkbox masks local to each slot as selection changes', () => {
  const slots = (selected: boolean) => (
    <><CheckBox checked={selected} /><CheckBox checked={false} /></>
  )
  const view = render(slots(false))
  function maskIds() {
    return Array.from(view.container.querySelectorAll('svg'), (svg) => {
      const id = svg.querySelector('mask')!.id
      expect(svg.querySelector('use[mask]')?.getAttribute('mask')).toBe('url(#' + id + ')')
      return id
    })
  }
  const [first, second] = maskIds()
  expect(first).not.toBe(second)
  view.rerender(slots(true))
  expect(maskIds()).toEqual([expect.stringContaining('CheckmarkChecked'), second])
  view.rerender(slots(false))
  expect(maskIds()).toEqual([expect.stringContaining('CheckmarkUnchecked'), second])
})
it('recycles static status and keeps animated indicators scoped to the active conversation', () => {
  const runtime = fakeServer()
  const box = runtime.mailbox('demo')
  const read = { ...thread, unreadCount: 0 }
  const starred = { ...thread, id: 'starred', isStarred: true }
  const reminder = { ...read, id: 'reminder', meta: { reminder: { at: now, onlyIfNoReply: false } } }
  box.ingest([read, starred, reminder])
  const slot = (id: string, highlighted = false, selected = false) => (
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <ThreadListItem
          id={id} rank={0} listId="inbox" labelsForRow={() => []}
          c={{} as ThreadListController} senderWidth={180} now={now}
          selected={selected} highlighted={highlighted} departing={false}
          multi={selected} unreadMode={false}
        />
      </AccountContext.Provider>
    </DataContext.Provider>
  )
  const view = render(slot(read.id))
  const status = view.container.querySelector('.ThreadStatus')!
  expect(status.childElementCount).toBe(0)
  view.rerender(slot(starred.id))
  expect(view.container.querySelector('.ThreadStatus')).toBe(status)
  expect(status.querySelector('.ThreadStatus-starred.isUnreadAndStarred')).toBeTruthy()
  view.rerender(slot(reminder.id))
  expect(status.childElementCount).toBe(1)
  expect(status.querySelector('.ThreadStatus-snooze-unread')).toBeTruthy()
  view.rerender(slot(read.id, false, true))
  const sprite = view.container.querySelector('.ThreadStatus-star-frame')!
  expect(sprite).toBeTruthy()
  act(() => box.ingest([{ ...read, isStarred: true }]))
  expect(view.container.querySelector('.ThreadStatus-starred')).toBe(sprite)
  act(() => box.ingest([read]))
  expect(view.container.querySelector('.ThreadStatus-star-frame')).toBe(sprite)
  expect(sprite.classList.contains('ThreadStatus-starred')).toBe(false)
  view.rerender(slot(starred.id, true))
  expect(view.container.querySelector('.ThreadStatus-starred')).not.toBe(sprite)
})
it('updates the fitted sender text in place when a virtual slot changes thread', () => {
  const runtime = fakeServer()
  const contacts = ['Ann', 'Bill', 'Chris', 'Di'].map(name => ({ name, email: name + '@example.net' }))
  runtime.mailbox('demo').ingest([thread, { ...thread, id: 'group', senders: contacts }])
  const slot = (id: string, senderWidth: number, listId: ListId = 'inbox') => (
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <ThreadListItem
          id={id} rank={0} listId={listId} labelsForRow={() => []}
          c={{} as ThreadListController} senderWidth={senderWidth} now={now}
          selected={false} highlighted={false} departing={false} multi={false} unreadMode={false}
        />
      </AccountContext.Provider>
    </DataContext.Provider>
  )
  const view = render(slot(thread.id, 180))
  const label = view.container.querySelector('.ThreadListItem-from-label')!
  const text = label.firstChild
  expect(text?.textContent).toBe('Ana Lee')
  view.rerender(slot('group', 20))
  expect(text?.textContent).toBe('Ann .. Di')
  view.rerender(slot('group', 180))
  expect(label.firstChild).toBe(text)
  expect(label.childNodes).toHaveLength(1)
  expect(text?.textContent).toBe('Ann, Bill, Chris, Di')
  view.rerender(slot(thread.id, 20, 'search:from:ana@example.org'))
  expect(label.querySelector('.Snippet-highlight')?.textContent).toBe('Ana Lee')
  view.rerender(slot(thread.id, 20, 'search:notes'))
  expect(label.querySelector('.Snippet-highlight')).toBeNull()
  expect(label.textContent).toBe('Ana Lee')
})
it('switches a mounted row between plain copy and search hits', () => {
  const runtime = fakeServer()
  runtime.mailbox('demo').ingest([thread])
  const row = (listId: ListId) => (
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <ThreadListItem
          id={thread.id} rank={0} listId={listId} labelsForRow={() => []}
          c={{} as ThreadListController} senderWidth={180} now={now}
          selected={false} highlighted={false} departing={false} multi={false} unreadMode={false}
        />
      </AccountContext.Provider>
    </DataContext.Provider>
  )
  const view = render(row('inbox'))
  const subject = view.container.querySelector('.ThreadListItem-subject')!
  const snippet = view.container.querySelector('.ThreadListItem-snippet')!
  for (const listId of ['search:notes', 'search:in:inbox', 'inbox'] as const) {
    view.rerender(row(listId))
    expect(subject.textContent).toBe('Meeting notes')
    expect(snippet.textContent).toBe('Here are the notes.')
    for (const field of [subject, snippet]) {
      if (listId === 'search:notes') {
        expect(field.querySelector('.Snippet-highlight')?.textContent).toBe('notes')
      } else {
        expect(field.childElementCount).toBe(0)
      }
    }
  }
})
it('keeps label controls current when their row slot and catalog are reused', () => {
  const runtime = fakeServer()
  runtime.mailbox('demo').ingest([thread, { ...thread, id: 'second' }])
  const actions = { goToList: vi.fn(), toggleSelect: vi.fn(), focus: vi.fn() }
  const work: Label = { accountId: 'demo', id: 'Work', name: 'Work', type: 'user' }
  const slot = (id: string, label: Label, multi = false) => (
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <ThreadListItem
          id={id} rank={0} listId="inbox" labelsForRow={rowLabelSelector([label], 'inbox')}
          c={actions as unknown as ThreadListController} senderWidth={180} now={now}
          selected={false} highlighted={false} departing={false} multi={multi} unreadMode={false}
        />
      </AccountContext.Provider>
    </DataContext.Provider>
  )
  const view = render(slot(thread.id, work))
  const chip = screen.getByRole('button', { name: 'Work' })
  view.rerender(slot('second', work, true))
  fireEvent.click(chip)
  expect(actions.toggleSelect).toHaveBeenCalledWith('second')
  expect(actions.goToList).not.toHaveBeenCalled()

  view.rerender(slot('second', {
    ...work, name: 'Renamed', color: { background: '#4986E7', text: '#ffffff' },
  }))
  expect(screen.getByRole('button', { name: 'Renamed' })).toBe(chip)
  expect(chip.title).toBe('Renamed')
  expect(chip.firstElementChild?.classList.contains('text-4986e7')).toBe(true)
  fireEvent.click(chip)
  expect(actions.goToList).toHaveBeenCalledWith('label:Work')
})
it('exposes independent row controls and routes each click to its own action', () => {
  const runtime = fakeServer()
  runtime.mailbox('demo').ingest([thread])
  const actions = {
    open: vi.fn(),
    focus: vi.fn(),
    toggleSelect: vi.fn(),
    goToList: vi.fn(),
    archiveFocusedOrSelected: vi.fn(),
  }
  render(
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <ThreadListItem
          id={thread.id}
          rank={0}
          listId="inbox"
          labelsForRow={rowLabelSelector([
            {
              id: 'Work',
              name: 'Work',
              accountId: 'demo',
              type: 'user',
              color: { background: '#4986E7', text: '#ffffff' },
            },
          ], 'inbox')}
          c={actions as unknown as ThreadListController}
          highlighted
          selected={false}
          departing={false}
          multi={false}
          unreadMode={false}
          senderWidth={180}
          now={now}
        />
      </AccountContext.Provider>
    </DataContext.Provider>,
  )
  const row = screen.getByRole('row')
  expect(row.tabIndex).toBe(-1)
  expect(row.querySelector('button button')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Open conversation/ }))
  expect(actions.open).toHaveBeenCalledWith(thread.id)
  fireEvent.click(screen.getByRole('button', { name: 'Select conversation' }))
  expect(actions.toggleSelect).toHaveBeenCalledWith(thread.id)
  const chip = screen.getByRole('button', { name: 'Work' })
  expect(chip.firstElementChild?.classList.contains('text-4986e7')).toBe(true)
  fireEvent.click(chip)
  expect(actions.goToList).toHaveBeenCalledWith('label:Work')
  fireEvent.click(screen.getByRole('button', { name: 'Mark Done' }))
  expect(actions.archiveFocusedOrSelected).toHaveBeenCalledWith(thread.id, true)
  expect(actions.open).toHaveBeenCalledTimes(1)
})
it('keeps a selected zero-count folder visible and omits large counts', () => {
  const change = vi.fn()
  render(
    <SplitTabs
      active="important"
      folders={[
        {
          id: 'inbox',
          name: 'Inbox',
          tip: '',
          hideWhenEmpty: false,
          count: 1000,
        },
        {
          id: 'important',
          name: 'Important',
          tip: '',
          hideWhenEmpty: true,
          count: 0,
        },
        {
          id: 'other',
          name: 'Other',
          tip: '',
          hideWhenEmpty: true,
          hidden: true,
          count: 0,
        },
      ]}
      onChange={change}
    />,
  )
  expect(screen.getAllByRole('tab')).toHaveLength(2)
  expect(screen.queryByText('1000')).toBeNull()
  fireEvent.click(screen.getByRole('tab', { name: /Inbox/ }))
  expect(change).toHaveBeenCalledWith('inbox')
})
it.each(['Enter', ' '])(
  'preserves native split-tab activation with %j in the shell',
  async (key) => {
    const change = vi.fn()
    const windowShortcut = vi.fn((event: KeyboardEvent) =>
      event.preventDefault(),
    )
    render(
      <DataContext.Provider value={fakeServer()}>
        <ListView accountId="demo" listId="inbox" onListChange={change} />
      </DataContext.Provider>,
    )
    const tab = await screen.findByRole('tab', { name: /Important/ })
    act(() => tab.focus())
    window.addEventListener('keydown', windowShortcut)
    try {
      expect(fireEvent.keyDown(tab, { key })).toBe(true)
      expect(windowShortcut).not.toHaveBeenCalled()
      // jsdom does not synthesize the browser's click from a key press.
      fireEvent.click(tab)
      expect(change).toHaveBeenCalledWith('important')
      fireEvent.keyDown(await screen.findByRole('grid'), { key })
      expect(windowShortcut).toHaveBeenCalledTimes(1)
    } finally {
      window.removeEventListener('keydown', windowShortcut)
    }
  },
)
it('routes keyboard ranges, archive, fallback focus, opening and split wraparound', async () => {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo'),
    open = vi.fn()
  const dispatch = vi.spyOn(runtime.modifiers, 'dispatchModifier')
  function TestList() {
    const [id, go] = useState<ListId>('inbox')
    return (
      <ListView
        accountId="demo"
        listId={id}
        localKeys
        onOpenThread={open}
        onListChange={go}
      />
    )
  }
  render(
    <DataContext.Provider value={runtime}>
      <TestList />
    </DataContext.Provider>,
  )
  await waitFor(() =>
    expect(screen.getAllByRole('row').length).toBeGreaterThan(3),
  )
  function key(key: string, shiftKey = false) {
    fireEvent.keyDown(window, { key, shiftKey })
  }
  const ids = box.list('inbox').ids
  key('j')
  key('x')
  key('J', true)
  expect([...box.list('inbox').selected]).toEqual(ids.slice(1, 3))
  key('K', true)
  expect([...box.list('inbox').selected]).toEqual(ids.slice(1, 2))
  key('e')
  expect(dispatch).toHaveBeenCalledWith(
    {
      accountId: 'demo',
      type: 'modifyLabels',
      threadIds: [ids[1]],
      add: [],
      remove: ['INBOX'],
    },
    expect.any(Function),
  )
  expect(box.list('inbox').ids[box.list('inbox').focus]).toBe(ids[2])
  key('Enter')
  expect(open).toHaveBeenCalledWith(ids[2])
  key('Tab', true)
  await waitFor(() =>
    expect(screen.getByRole('tab', { selected: true }).textContent).toContain(
      'Team',
    ),
  )
  key('Tab')
  await waitFor(() =>
    expect(screen.getByRole('tab', { selected: true }).textContent).toContain(
      'Inbox',
    ),
  )
  await act(async () => {
    await box.load('inbox', 'more')
  })
  act(() => box.patch('inbox', { focus: box.list('inbox').ids.length - 1 }))
  const before = box.list('inbox')
  key('#', true)
  expect(box.list('inbox').ids[box.list('inbox').focus]).toBe(
    before.ids[before.ids.length - 2],
  )
})
it('mounts only the visible window plus overscan in a 5,000-row folder', async () => {
  const r = fakeServer(),
    box = r.mailbox('demo')
  const rows = Array.from({ length: 5000 }, (_, i) => ({
    ...thread,
    id: 'local-' + i,
    messages: [],
  }))
  box.ingest(rows)
  box.patch('all', { ids: rows.map((t) => t.id), loaded: true, total: 5000 })
  render(
    <DataContext.Provider value={r}>
      <ListView accountId="demo" listId="all" />
    </DataContext.Provider>,
  )
  await waitFor(() =>
    expect(screen.getAllByRole('row').length).toBeGreaterThan(5),
  )
  expect(screen.getAllByRole('row').length).toBeLessThan(25)
})
it('publishes one account-scoped controller and resolves select-all across every page', async () => {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo')
  let controller: ThreadListController | undefined
  function Commands() {
    controller = useThreadListController('inbox')
    return null
  }
  function Shell({ show }: { show: boolean }) {
    return (
      <DataContext.Provider value={runtime}>
        <AccountContext.Provider value="demo">
          <Commands />
          {show && <ListView accountId="demo" listId="inbox" />}
        </AccountContext.Provider>
      </DataContext.Provider>
    )
  }
  const root = render(<Shell show />)
  await waitFor(() =>
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1),
  )
  const count = box.list('inbox').total
  expect(box.list('inbox').ids.length).toBeLessThan(count)
  act(() => controller!.focus(3))
  await act(async () => controller!.selectAllFromHere())
  expect(box.list('inbox').selected.size).toBe(count - 3)
  expect(box.list('inbox').selected.has(box.list('inbox').ids[2]!)).toBe(false)
  await act(async () => controller!.selectAll())
  expect(box.list('inbox').selected.size).toBe(count)
  await act(async () => controller!.selectAll())
  expect(box.list('inbox').selected.size).toBe(0)
  root.rerender(<Shell show={false} />)
  expect(controller).toBeUndefined()
})

it('persists the last scroll offset on settle and when leaving before the debounce', async () => {
  const runtime = fakeServer()
  const box = runtime.mailbox('demo')
  const view = render(
    <DataContext.Provider value={runtime}>
      <ListView accountId="demo" listId="all" />
    </DataContext.Provider>,
  )
  const grid = await screen.findByRole('grid')
  const shadow = view.container.querySelector('.ThreadListView-header-gradient')!
  fireEvent.scroll(grid, { target: { scrollTop: 180 } })
  expect(shadow.classList.contains('show')).toBe(true)
  await waitFor(() => expect(box.list('all').anchor).toBe(180))
  fireEvent.scroll(grid, { target: { scrollTop: 0 } })
  expect(shadow.classList.contains('show')).toBe(false)
  fireEvent.scroll(grid, { target: { scrollTop: 72 } })
  view.unmount()
  expect(box.list('all').anchor).toBe(72)
})

it('offers new messages when mail arrives above a scrolled viewport', async () => {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo')
  render(
    <DataContext.Provider value={runtime}>
      <ListView accountId="demo" listId="all" localKeys />
    </DataContext.Provider>,
  )
  await waitFor(() =>
    expect(screen.getAllByRole('row').length).toBeGreaterThan(1),
  )
  const scroller = screen.getByRole('grid')
  fireEvent.scroll(scroller, { target: { scrollTop: 180 } })
  const old = box.list('all')
  act(() => {
    box.ingest([{ ...thread, id: 'arrived', lastMessageAt: Date.now() + 1000 }])
    box.patch('all', {
      ids: ['arrived', ...old.ids],
      total: old.total + 1,
      focus: old.focus + 1,
    })
  })
  fireEvent.click(
    await screen.findByRole('button', { name: 'Show New Messages' }),
  )
  expect(box.list('all').focus).toBe(0)
  expect(screen.queryByRole('button', { name: 'Show New Messages' })).toBeNull()
})

it('renders file-type cards for search hits and passes the attachment to the viewer', async () => {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo')
  const t = await box.detail('t1')
  const attachment = {
    id: 'pdf',
    messageId: 'm1',
    filename: 'Notes.pdf',
    mimeType: 'application/pdf',
    size: 3200,
    isInline: false,
  }
  const hydrated = {
    ...t,
    hasAttachments: true,
    messages: t.messages!.map((m) => ({
      ...m,
      hasAttachments: true,
      attachments: [attachment],
    })),
  }
  vi.spyOn(box, 'detail').mockResolvedValue(hydrated)
  box.ingest([hydrated])
  box.patch('search:Notes', { ids: [t.id], total: 1, loaded: true })
  const preview = vi.fn()
  render(
    <DataContext.Provider value={runtime}>
      <ListView
        accountId="demo"
        listId="search:Notes"
        onPreviewAttachment={preview}
      />
    </DataContext.Provider>,
  )
  const link = await screen.findByRole('link', { name: /pdf.*Notes/i })
  expect(link.closest('.ThreadListItem-with-attachments')).not.toBeNull()
  expect(link.querySelector('.isPdf')).not.toBeNull()
  fireEvent.click(link)
  expect(preview).toHaveBeenCalledWith(t.id, attachment)
})

describe('search row matches', () => {
  async function searchRow(
    query: string,
    matches?: import('@ultrahuman/core').SearchMatch,
  ) {
    const runtime = fakeServer(),
      box = runtime.mailbox('demo'),
      listId = `search:${query}` as const
    const fieldNotes = {
      name: 'Field Notes',
      email: 'letters@fieldnotes.example',
    }
    box.ingest([
      {
        ...thread,
        participants: [fieldNotes, person],
        senders: [fieldNotes, person],
        recipients: [{ email: 'lee@example.com', name: 'Lee Moss' }],
      },
    ])
    box.patch(listId, {
      loaded: true,
      ids: [thread.id],
      total: 1,
      matches: matches ? { [thread.id]: matches } : undefined,
    })
    const { container } = render(
      <DataContext.Provider value={runtime}>
        <ListView accountId={box.id} listId={listId} />
      </DataContext.Provider>,
    )
    await waitFor(() =>
      expect(container.querySelector('#ThreadListItem-a')).toBeTruthy(),
    )
    return (column: string) =>
      Array.from(
        container.querySelectorAll(
          '.ThreadListItem-' + column + ' .Snippet-highlight',
        ),
        (el) => el.textContent,
      )
  }
  it('maps address terms to the matching displayed names and free terms to the copy', async () => {
    const hits = await searchRow(
      'from:letters@fieldnotes.example to:lee@example.com notes -from:ana@example.org label:Meeting',
    )
    expect(hits('from')).toEqual(['Field', 'Lee'])
    expect(hits('subject')).toEqual(['notes'])
    expect(hits('snippet')).toEqual(['notes'])
  })
  it('does not highlight mailbox filters or negative terms', async () => {
    const hits = await searchRow(
      'label:notes in:inbox -from:letters@fieldnotes.example',
    )
    expect([...hits('subject'), ...hits('snippet'), ...hits('from')]).toEqual(
      [],
    )
  })
  it('keeps indexed text unmarked for operator-only filters outside from and to', async () => {
    const hits = await searchRow('subject:Meeting', {
      subject: [{ text: 'Meeting notes', matched: true }],
      snippet: [{ text: 'Here are the notes.', matched: true }],
    })
    expect([...hits('subject'), ...hits('snippet'), ...hits('from')]).toEqual(
      [],
    )
  })
  it('prefers field-specific page runs, including an indexed snippet and address hits', async () => {
    const hits = await searchRow('notes from:fieldnotes.example', {
      subject: [
        { text: 'Meeting', matched: true },
        { text: ' notes', matched: false },
      ],
      snippet: [
        { text: 'Earlier   message: ', matched: false },
        { text: 'selected passage', matched: true },
      ],
      from: [
        {
          text: 'Field Notes letters@fieldnotes.example Ana Lee ',
          matched: false,
        },
        { text: person.email, matched: true },
      ],
    })
    expect(hits('from')).toEqual(['Ana'])
    expect(hits('subject')).toEqual(['Meeting'])
    expect(hits('snippet')).toEqual(['selected passage'])
  })
})
