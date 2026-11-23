import { expect, it } from 'vitest'
import {
  applyModifierLocally as apply,
  labelIdsToListMembership as lists,
  labelDisplayName,
  isSystemLabel,
} from '@ultrahuman/core/lists'
import type { Message, Thread, Modifier } from '../src/types'
const thread: Thread = {
  id: 't',
  accountId: 'a',
  subject: '',
  snippet: '',
  labelIds: ['INBOX', 'UNREAD'],
  participants: [],
  lastMessageAt: 0,
  firstMessageAt: 0,
  messageCount: 2,
  unreadCount: 2,
  hasAttachments: false,
  hasDrafts: false,
  isStarred: false,
  isImportant: false,
  isInInbox: true,
  isInSpam: false,
  isInTrash: false,
  meta: {},
}
const target = { threadIds: ['t'], accountId: 'a' }
it('assigns physical and virtual lists including metadata', () => {
  expect(
    lists(['INBOX', 'IMPORTANT', 'STARRED', 'Label_4'], { splitId: 'team' }),
  ).toEqual(
    expect.arrayContaining([
      'inbox',
      'important',
      'starred',
      'label:Label_4',
      'split:team',
      'all',
    ]),
  )
  expect(lists(['TRASH', 'INBOX'])).not.toContain('inbox')
  expect(lists(['SPAM'])).toContain('spam')
  expect(lists(['DRAFT', 'SENT'], { scheduledSendAt: 42 })).toEqual(
    expect.arrayContaining(['drafts', 'sent', 'scheduled']),
  )
  expect(
    lists(
      [],
      { snoozedUntil: 10, reminder: { at: 3, onlyIfNoReply: true } },
      2,
    ),
  ).not.toContain('reminders')
  expect(
    lists(
      [],
      { snoozedUntil: 10, reminder: { at: 3, onlyIfNoReply: true } },
      3,
    ),
  ).toEqual(expect.arrayContaining(['snoozed', 'reminders']))
  expect(lists([], {})).toContain('done')
})
it.each([
  [{ type: 'markRead', read: true }, { unreadCount: 0 }],
  [{ type: 'star', starred: true }, { isStarred: true }],
  [{ type: 'trash' }, { isInInbox: false, isInTrash: true }],
  [{ type: 'untrash' }, { isInInbox: true, isInTrash: false }],
  [
    { type: 'snooze', until: 3 },
    { isInInbox: false, meta: { snoozedUntil: 3 } },
  ],
  [
    { type: 'remind', at: 4, onlyIfNoReply: false },
    { meta: { reminder: { at: 4, onlyIfNoReply: false } } },
  ],
  [
    { type: 'modifyLabels', add: ['IMPORTANT'], remove: ['INBOX'] },
    { isInInbox: false, isImportant: true, meta: { isDone: true } },
  ],
] as const)('applies %o idempotently and immutably', (action, expected) => {
  const m = { ...target, ...action } as Modifier,
    result = apply(thread, m)!
  expect(result).toMatchObject(expected)
  expect(apply(result, m)).toEqual(result)
  expect(thread.labelIds).toEqual(['INBOX', 'UNREAD'])
})
it('changes only targeted messages and derives remaining summary labels', () => {
  const msg = { labelIds: ['INBOX', 'UNREAD'], isUnread: true } as Message
  const t = {
    ...thread,
    messages: [
      { ...msg, id: '1' },
      { ...msg, id: '2' },
    ],
  }
  const result = apply(t, {
    type: 'modifyMessageLabels',
    accountId: 'a',
    messageIds: ['1'],
    remove: ['UNREAD'],
    add: ['STARRED'],
  })!
  expect(result).toMatchObject({ unreadCount: 1, isStarred: true })
  expect(result.messages![1]).toBe(t.messages[1])
  expect(result.messages![0]!.isUnread).toBe(false)
  expect(result.labelIds).toContain('UNREAD')
})
it('targets account and thread before removing a deleted row', () => {
  expect(apply(thread, { ...target, type: 'deleteForever' })).toBeNull()
  expect(
    apply(thread, { ...target, type: 'deleteForever', accountId: 'else' }),
  ).toBe(thread)
  expect(
    apply(thread, { ...target, type: 'deleteForever', threadIds: ['else'] }),
  ).toBe(thread)
})
it('displays user names and canonical system names', () => {
  expect(isSystemLabel('CATEGORY_SOCIAL')).toBe(true)
  expect(isSystemLabel('toString')).toBe(false)
  expect(labelDisplayName({ id: 'Label_5', name: 'Work/Clients' })).toBe(
    'Work/Clients',
  )
  expect(labelDisplayName('DRAFT')).toBe('Drafts')
})
