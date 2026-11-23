import { describe, it, expect } from 'vitest'
import * as d from '@ultrahuman/core/dates'
const settings = { now: new Date('2026-11-23T10:14Z'), timeZone: 'UTC' }
describe('English natural dates from Monday, November 23', () => {
  it.each([
    ['later today', '11-23T13:30'],
    ['tonight', '11-23T18:00'],
    ['tomorrow', '11-24T08:00'],
    ['tomorrow 9am', '11-24T09:00'],
    ['tmrw', '11-24T08:00'],
    ['this weekend', '11-28T08:00'],
    ['next week', '11-30T08:00'],
    ['next month', '12-01T08:00'],
    ['mon', '11-30T08:00'],
    ['monday', '11-30T08:00'],
    ['next monday', '11-30T08:00'],
    ['friday 2pm', '11-27T14:00'],
    ['thurdsay', '11-26T08:00'],
    ['in 3 hours', '11-23T13:14'],
    ['in 2 days', '11-25T10:14'],
    ['3d', '11-26T10:14'],
    ['2h', '11-23T12:14'],
    ['45m', '11-23T10:59'],
    ['dec 4', '12-04T08:00'],
    ['december 4 at 3:30pm', '12-04T15:30'],
    ['12/4', '12-04T08:00'],
    ['12/4 3:30pm', '12-04T15:30'],
    ['4pm', '11-23T16:00'],
    ['noon', '11-23T12:00'],
    ['midnight', '11-24T00:00'],
    ['end of day', '11-23T18:00'],
    ['eod', '11-23T18:00'],
    ['eow', '11-27T18:00'],
    ['in a week', '11-30T10:14'],
    ['2 weeks', '12-07T10:14'],
  ])('%s → %s', (input, expected) =>
    expect(d.parseNaturalDate(input, settings)?.date.toISOString()).toBe(
      '2026-' + expected + ':00.000Z',
    ),
  )
  it.each([
    ['Jan 5 2027', '2027-01-05T08:00'],
    ['next quarter', '2027-01-01T08:00'],
    ['2027-01-05T08:00:00+02:00', '2027-01-05T06:00'],
    ['2027-02-02', '2027-02-02T08:00'],
  ])('%s', (input, date) =>
    expect(d.parseNaturalDate(input, settings)?.date.toISOString()).toBe(
      date + ':00.000Z',
    ),
  )
  it.each([
    '',
    '12/32',
    '24:30',
    '25pm',
    'zzz',
    '2026-02-29',
    'tomorrow 15:70',
    '0h',
    '2020-01-01',
    '2/30',
  ])('rejects %s', (input) =>
    expect(d.parseNaturalDate(input, settings)).toBeNull(),
  )
  it.each([
    ['America/New_York', '2026-03-07T15:00Z', '1d', '2026-03-08T14:00Z'],
    ['America/New_York', '2026-03-07T15:00Z', '24h', '2026-03-08T15:00Z'],
    [
      'America/New_York',
      '2026-03-07T15:00Z',
      'tomorrow 2:30am',
      '2026-03-08T07:30Z',
    ],
    ['Europe/Berlin', '2026-10-25T00:45Z', '2:30', '2026-10-25T01:30Z'],
    ['Asia/Kathmandu', '2026-11-23T18:30Z', 'tomorrow', '2026-11-25T02:15Z'],
    ['UTC', '2026-11-23T20:30Z', 'later today', '2026-11-24T08:00Z'],
  ])('%s %s %s', (timeZone, n, input, expected) =>
    expect(
      +d.parseNaturalDate(input, { now: new Date(n), timeZone })!.date,
    ).toBe(Date.parse(expected)),
  )
  it('uses locale and settings', () =>
    expect(
      d
        .parseNaturalDate('4/12', {
          ...settings,
          locale: 'en-GB',
          defaults: { morningHour: 9, morningMinute: 15 },
        })
        ?.date.toISOString(),
    ).toBe('2026-12-04T09:15:00.000Z'))
})
it('reproduces visible preset labels and sentinel dates', () => {
  expect(
    d.getSnoozePresets(settings.now, settings).map((p) => p.label),
  ).toEqual(['tomorrow', 'next week', 'this weekend', 'someday', 'never'])
  expect(
    d
      .getSendLaterPresets(new Date('2026-11-22T02:00Z'), settings)
      .map((p) => p.label),
  ).toEqual(['this morning', 'this afternoon'])
  expect(
    d
      .getSendLaterPresets(settings.now, settings)
      .map((p) => p.date.toISOString()),
  ).toEqual([
    '2026-11-24T08:00:00.000Z',
    '2026-11-24T13:00:00.000Z',
    '2026-11-30T08:00:00.000Z',
  ])
})
it('formats calendar days and elapsed durations independently', () => {
  const fmt = (date: string) =>
    d.formatListDate(Date.parse(date), settings.now, settings)
  expect([
    fmt('2026-11-23T07:30Z'),
    fmt('2026-11-22'),
    fmt('2025-09-01'),
  ]).toEqual(['7:30 AM', 'NOV 22', '9/1/2025'])
  expect(
    d.formatSnoozeBadge(
      Date.parse('2026-11-24T09:00Z'),
      settings.now,
      settings,
    ),
  ).toBe('Tomorrow, 9:00 AM')
  expect(d.formatMessageDate(settings.now, settings)).toContain('UTC')
  expect(d.formatRelative(+settings.now - 10800000, settings.now)).toBe(
    '3h ago',
  )
  expect(d.formatDuration(125000)).toBe('2m')
})
it('schedules business-day reminders over a weekend and prepends a future last-used date', () => {
  const now = new Date('2026-11-27T19:00Z'),
    lastUsed = { label: 'custom', date: new Date('2026-12-31T08:00Z') }
  const rows = d.getSnoozePresets(now, {
    timeZone: 'UTC',
    mode: 'remind',
    businessDaysOnly: true,
    lastUsed,
  })
  expect(rows.map((r) => r.label)).toEqual([
    'last used',
    'in 2 weekdays',
    'tomorrow',
    'on Monday',
    'this weekend',
  ])
  expect(rows[1]?.date.toISOString()).toBe('2026-12-01T08:00:00.000Z')
  expect(
    d.getSendLaterPresets(now, {
      timeZone: 'UTC',
      lastUsed,
      scheduledFor: lastUsed.date,
    })[0]?.label,
  ).toBe('tomorrow morning')
})
it('relabels weekend and sentinel presets and uses their exact timestamps', () => {
  const settings = { timeZone: 'UTC' },
    now = new Date('2026-11-28T08:00Z')
  const rows = d.getSnoozePresets(now, settings)
  expect(rows[2]?.label).toBe('next weekend')
  for (const row of rows)
    expect(d.parseNaturalDate(row.label, { now, ...settings })?.date).toEqual(
      row.date,
    )
  expect(d.formatSnoozeBadge(4e12, now, settings)).toBe('Someday')
})
