import { it, expect } from 'vitest'
import { parsePickerDate, getSendLaterPresets } from './dates/index.js'
import { formatKeysForDisplay, parseCombo } from './shortcuts/index.js'

it('uses the picker rounding, sentinel aliases, named times and configured morning', () => {
  const now = new Date('2026-11-23T10:14:00Z'),
    settings = {
      now,
      timeZone: 'UTC',
      defaults: { morningHour: 9, morningMinute: 20 },
    }
  expect(parsePickerDate('later today', settings)?.date.toISOString()).toBe(
    '2026-11-23T14:00:00.000Z',
  )
  expect(parsePickerDate('in 2 days', settings)?.date.toISOString()).toBe(
    '2026-11-25T09:20:00.000Z',
  )
  expect(
    parsePickerDate('in 2 weekdays', {
      ...settings,
      now: new Date('2026-11-27T18:00:00Z'),
    })?.date.toISOString(),
  ).toBe('2026-12-01T09:20:00.000Z')
  expect(parsePickerDate('4 December', settings)?.date.toISOString()).toBe(
    '2026-12-04T09:20:00.000Z',
  )
  expect(parsePickerDate('9 pm', settings)?.date.getUTCHours()).toBe(21)
  expect(
    parsePickerDate('friday afternoon', settings)?.date.getUTCHours(),
  ).toBe(13)
  expect(+parsePickerDate('shrug', settings)!.date).toBe(4e12)
  expect(parsePickerDate('dinner', settings)?.date.toISOString()).toBe(
    '2026-11-23T19:00:00.000Z',
  )
  expect(getSendLaterPresets(now, settings)[0]?.date.toISOString()).toBe(
    '2026-11-24T09:20:00.000Z',
  )
})
it('expands ctralt per platform and formats reference keycaps', () => {
  expect(parseCombo('ctralt+1', 'mac')).toEqual(['ctrl+1'])
  expect(parseCombo('ctralt+1', 'linux')).toEqual(['alt+1'])
  expect(
    formatKeysForDisplay('mod+backspace shift+i', 'mac', 'keycap'),
  ).toEqual(['⌘', 'delete', 'then', 'shift', 'i'])
})
