import { expect, it } from 'vitest'
import { moveNotice } from '../labels'

it('describes a move using its source, destination and provider', () => {
  expect(moveNotice('inbox', 'projects', 'Projects', false)).toBe('Moved and Marked Done.')
  expect(moveNotice('split:work', 'projects', 'Projects', true)).toBe('Moved.')
  expect(moveNotice('label:work', 'projects', 'Projects', false)).toBe('Moved to Projects.')
  expect(moveNotice('inbox', 'SPAM', 'Spam', false)).toBe('Marked as Spam.')
  expect(moveNotice('inbox', 'SPAM', 'Junk', true)).toBe('Marked as Junk.')
  expect(moveNotice('snoozed', 'INBOX', 'Inbox', false)).toBe('Reminder removed and moved to Inbox.')
  expect(moveNotice('done', '__important', 'Important', false)).toBe('Moved to Important.')
})
