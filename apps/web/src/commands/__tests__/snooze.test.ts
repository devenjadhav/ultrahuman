import { describe, expect, it } from 'vitest'
import { snoozeNotice } from '../snooze'

describe('snooze notification copy', () => {
  const now = new Date(2026, 11, 27, 12)

  it.each([
    [new Date(2026, 11, 27, 18, 30), '6:30 PM'],
    [new Date(2026, 11, 28, 8), 'Monday, December 28th'],
    [new Date(2026, 11, 31, 14), 'Thursday December 31st, 2:00 PM'],
    [new Date(2027, 0, 11, 8), 'January 11th, 2027'],
    [new Date(4e12), 'Someday'],
    [new Date(5e12), 'Never'],
  ] as const)('formats the trigger date %s', (date, expected) => {
    expect(snoozeNotice(+date, true, 1, now)).toBe(
      'Reminder set: ' + expected + ' if no reply.',
    )
    expect(snoozeNotice(+date, false, 1, now)).toBe('Reminder set: ' + expected + '.')
  })

  it('counts the conversations when a reminder is removed', () => {
    expect(snoozeNotice(null)).toBe('Reminder removed.')
    expect(snoozeNotice(null, true, 2)).toBe('Reminders removed.')
  })
})
