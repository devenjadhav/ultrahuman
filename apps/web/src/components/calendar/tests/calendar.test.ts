import { describe, expect, it, vi } from 'vitest'
import { dayLayout } from '../layout'
import { expandEvent } from '../recurrence'
import { civil, rangeFor, wallInstant, weekDays } from '../dates'
import { FakeCalendarProvider } from '../fake'
import { GoogleCalendarProvider } from '../google'
import { CalendarController } from '../controller'
import { parseCalendarInvite } from '../ics'
import { buildAvailabilityHtml, buildAvailabilityText } from '../availability'
import type { CalendarEvent } from '../types'
import google from './fixtures/google.ics?raw'
import outlook from './fixtures/outlook.ics?raw'
import apple from './fixtures/apple.ics?raw'
const zone = 'America/New_York'
const recurring: CalendarEvent = {
  id: 'team',
  calendarId: 'primary',
  start: '2026-03-02T14:00:00.000Z',
  end: '2026-03-02T14:30:00.000Z',
  summary: 'Team',
  allDay: false,
  attendees: [],
  timeZone: zone,
}
describe('Superhuman overlap tree and geometry', () => {
  it.each([
    { times: [[60, 90]], expected: [[0, 100]] },
    {
      times: [
        [60, 90],
        [90, 110],
      ],
      expected: [
        [0, 100],
        [0, 100],
      ],
    },
    {
      times: [
        [60, 120],
        [60, 90],
      ],
      expected: [
        [0, 85],
        [50, 50],
      ],
    },
    {
      times: [
        [60, 150],
        [90, 120],
      ],
      expected: [
        [0, 85],
        [5, 95],
      ],
    },
    {
      times: [
        [60, 80],
        [70, 140],
      ],
      expected: [
        [0, 85],
        [50, 50],
      ],
    },
  ])('lays out $times', ({ times, expected }) => {
    expect(
      dayLayout(
        times.map(([start, end]) => ({ start: start!, end: end! })),
      ).map((n) => [n.left, n.width]),
    ).toEqual(expected)
  })
  it('promotes the longer child and clamps tiny and midnight blocks', () => {
    expect(
      dayLayout([
        { start: 60, end: 76 },
        { start: 70, end: 180 },
      ])[0]!.item.start,
    ).toBe(70)
    expect(dayLayout([{ start: 60, end: 61 }])[0]).toMatchObject({
      top: 44,
      height: 11,
    })
    expect(dayLayout([{ start: 1430, end: 1500 }])[0]!.height).toBe(5)
  })
})
describe('civil calendar dates', () => {
  it('spans the 167-hour spring week and resolves both DST transitions', () => {
    const range = rangeFor(weekDays('2026-03-08', 1), zone)
    expect((Date.parse(range.end) - Date.parse(range.start)) / 3600000).toBe(
      167,
    )
    expect(civil(wallInstant('2026-03-08T02:30', zone), zone)).toBe(
      '2026-03-08T03:30:00',
    )
    expect(wallInstant('2026-11-01T01:30', zone)).toBe(
      '2026-11-01T05:30:00.000Z',
    )
  })
  it.each([
    ['FREQ=DAILY;COUNT=3', ['03-02', '03-03', '03-04']],
    ['FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4', ['03-02', '03-04', '03-09', '03-11']],
    ['FREQ=WEEKLY;INTERVAL=2;UNTIL=20260329', ['03-02', '03-16']],
    ['FREQ=MONTHLY;BYDAY=1MO;COUNT=3', ['03-02', '04-06', '05-04']],
    ['FREQ=MONTHLY;BYDAY=-1MO;COUNT=2', ['03-30', '04-27']],
    ['FREQ=YEARLY;COUNT=2', ['03-02', '03-02']],
  ] as [string, string[]][])(
    'expands %s in the series zone',
    (rule, expected) => {
      const instances = expandEvent(
        { ...recurring, recurrence: rule },
        { start: '2026-03-01', end: '2028-01-01' },
      )
      expect(instances.map((e) => civil(e.start, zone).slice(5, 10))).toEqual(
        expected,
      )
      expect(
        instances.every((e) => civil(e.start, zone).endsWith('09:00:00')),
      ).toBe(true)
    },
  )
})
describe('iCalendar input', () => {
  it('unfolds lines, ignores nested alarms and decodes parameters', () => {
    const i = parseCalendarInvite(google, 'alex@example.com')
    expect(i.event.start).toBe('2026-11-23T15:00:00.000Z')
    expect(i.event.description).toBe(
      'Review the latest prototypes, research\nand a final decision.',
    )
    expect(i.event.attendees[0]).toMatchObject({
      self: true,
      displayName: 'Morgan, Alex',
    })
    expect(i.event.recurrence).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO')
  })
  it('handles Outlook replies with Windows zones and quoted colons', () => {
    const i = parseCalendarInvite(outlook)
    expect(i.method).toBe('REPLY')
    expect(i.event.start).toBe('2026-03-09T14:30:00.000Z')
    expect(i.event.attendees[0]).toMatchObject({
      displayName: 'Avery: Design',
      responseStatus: 'tentative',
    })
  })
  it('preserves Apple cancelled all-day ranges', () => {
    expect(parseCalendarInvite(apple)).toMatchObject({
      method: 'CANCEL',
      event: { allDay: true, start: '2026-12-24', end: '2026-12-27' },
    })
  })
})
it('navigates across month boundaries and restores routes', () => {
  const nav = vi.fn(),
    c = new CalendarController(zone, () => new Date('2026-03-07T00:00Z'), nav)
  expect(c.snapshot().date).toBe('2026-03-06')
  c.prev()
  expect(nav).toHaveBeenLastCalledWith({ date: '2026-02-27', view: 'week' })
  c.setView('day')
  c.next()
  expect(c.snapshot().date).toBe('2026-02-28')
  c.syncRoute('http://localhost/0/calendar/week?date=2026-03-12')
  c.openCreate('instant')
  expect(c.snapshot()).toMatchObject({
    view: 'week',
    date: '2026-03-12',
    create: 'instant',
  })
})
it('invalidates range caches and retains moved and cancelled recurrence exceptions', async () => {
  const p = new FakeCalendarProvider('2026-03-02', zone)
  const r = rangeFor(weekDays('2026-03-04', 1), zone)
  const first = p.listEvents(r)
  expect(p.listEvents(r)).toBe(first)
  const standup = (await first).find((e) => e.recurringEventId === 'standup')!
  await p.updateEvent(standup, {
    start: '2026-04-01T16:00:00Z',
    end: '2026-04-01T16:30:00Z',
  })
  expect((await p.listEvents(r)).some((e) => e.id === standup.id)).toBe(false)
  expect(
    (await p.listEvents({ start: '2026-04-01', end: '2026-04-02' })).filter(
      (e) => e.id === standup.id,
    ),
  ).toHaveLength(1)
  await p.deleteEvent(standup)
  expect((await p.listEvents(r)).some((e) => e.id === standup.id)).toBe(false)
})
it('emits a zoned availability block and escapes the booking href', () => {
  const b = {
    duration: 30,
    timeZone: zone,
    slots: [{ start: '2026-11-24T14:00Z', end: '2026-11-24T14:30Z' }],
    now: new Date('2026-11-23T15:00Z'),
  }
  expect(buildAvailabilityText(b)).toBe(
    'Does tomorrow (Nov 24) work? I can do 9:00 – 9:30 AM EST.',
  )
  expect(
    buildAvailabilityHtml({ ...b, bookingUrl: 'https://example.org/?a=1&b=2' }),
  ).toContain('a=1&amp;b=2')
  expect(
    buildAvailabilityHtml({ ...b, bookingUrl: 'javascript:alert(1)' }),
  ).not.toContain('href')
  expect(
    buildAvailabilityHtml({
      ...b,
      slots: [
        ...b.slots,
        { start: '2026-11-25T15:00Z', end: '2026-11-25T15:30Z' },
      ],
    }),
  ).toContain('<br>- Wed Nov 25: 10:00 – 10:30 AM <br>')
})
it('pages the Google proxy, expands instances and patches only the responding attendee', async () => {
  const raw = {
    id: 'event',
    summary: 'Meet',
    start: { dateTime: recurring.start },
    end: { dateTime: recurring.end },
    attendees: [],
  }
  const fetcher = vi.fn(
    async (input: URL | RequestInfo, init?: RequestInit) => {
      const u = new URL(String(input))
      expect(u.pathname.startsWith('/api/user%2F42/gcal/')).toBe(true)
      let data: unknown
      if (u.pathname.endsWith('/calendarList'))
        data = {
          items: [
            {
              id: 'a/b',
              summary: 'Personal',
              accessRole: 'owner',
              primary: true,
            },
          ],
        }
      else if (init?.method === 'PATCH') data = raw
      else {
        expect(u.searchParams.get('singleEvents')).toBe('true')
        data = u.searchParams.get('pageToken')
          ? { items: [raw] }
          : { items: [], nextPageToken: 'p2' }
      }
      return Response.json(data)
    },
  )
  const p = new GoogleCalendarProvider(
    'user/42',
    'alex@example.com',
    'http://localhost',
    fetcher,
  )
  const [e] = await p.listEvents({ start: recurring.start, end: recurring.end })
  await p.rsvp(e!, 'accepted')
  const [url, init] = fetcher.mock.calls.at(-1)!
  expect(String(url)).toContain('calendars/a%2Fb/events/event?')
  expect(JSON.parse(String(init!.body))).toEqual({
    attendeesOmitted: true,
    attendees: [{ email: 'alex@example.com', responseStatus: 'accepted' }],
  })
})

it('merges consecutive selections and splits overnight availability at local midnight', () => {
  const block = {
    timeZone: 'UTC',
    duration: 30,
    now: new Date('2026-11-23T09:00Z'),
    slots: [
      { start: '2026-11-24T23:00Z', end: '2026-11-24T23:30Z' },
      { start: '2026-11-24T23:30Z', end: '2026-11-25T01:00Z' },
    ],
  }
  expect(buildAvailabilityText(block)).toBe(
    'Does 30 min during any of these times (UTC) work?\n- tomorrow (Nov 24): 11:00 PM – 12:00 AM\n- Wed Nov 25: 12:00 – 1:00 AM',
  )
})

it('reads a cancellation or attendee reply carrying only the UID', () => {
  for (const method of ['REPLY', 'CANCEL']) {
    const parsed = parseCalendarInvite(
      [
        'BEGIN:VCALENDAR',
        'METHOD:' + method,
        'BEGIN:VEVENT',
        'UID:uid-1',
        'ATTENDEE;PARTSTAT=ACCEPTED:mailto:jo@example.com',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\n'),
    )
    expect(parsed).toMatchObject({
      method,
      event: { iCalUID: 'uid-1', start: undefined, end: undefined },
    })
  }
})
it('keeps fractional seconds when resolving a zoned provider timestamp', () => {
  expect(wallInstant('2026-11-01T01:30:00.123', zone)).toBe(
    '2026-11-01T05:30:00.123Z',
  )
})

it('parses the event field example with duration and a foreign zone', async () => {
  const { parseEventTime } = await import('../natural')
  expect(
    parseEventTime(
      'tomorrow 2 pm 30 min new york',
      'Europe/Berlin',
      new Date('2026-11-23T12:00Z'),
    ),
  ).toMatchObject({
    start: '2026-11-24T19:00:00.000Z',
    end: '2026-11-24T19:30:00.000Z',
    timeZone: 'America/New_York',
  })
})
it('keeps unknown availability distinct from a free calendar', async () => {
  const fetcher = vi.fn(async () =>
    Response.json({
      calendars: { guest: { busy: [], errors: [{ reason: 'notFound' }] } },
    }),
  )
  const p = new GoogleCalendarProvider(
    'local',
    'me@example.com',
    'http://localhost',
    fetcher,
  )
  await expect(
    p.freeBusy({ start: recurring.start, end: recurring.end }, ['guest']),
  ).rejects.toThrow('Availability unavailable for guest')
})
it('keeps a Zoom meeting link and a physical room across location edits', async () => {
  let location = ''
  const fetcher = vi.fn(async (_: URL | RequestInfo, init?: RequestInit) => {
    location = JSON.parse(String(init?.body)).location
    return Response.json({
      id: 'g',
      summary: 'Hybrid meeting',
      location,
      start: { dateTime: recurring.start },
      end: { dateTime: recurring.end },
    })
  })
  const zoom = vi.fn(async () => 'https://example.zoom.us/j/123')
  const p = new GoogleCalendarProvider(
    'local',
    'me@example.com',
    'http://localhost',
    fetcher,
    zoom,
  )
  const e = await p.createEvent({
    ...recurring,
    location: 'Library',
    conference: { kind: 'Zoom' },
  })
  expect(location).toBe('Library\nhttps://example.zoom.us/j/123')
  expect(e).toMatchObject({
    location: 'Library',
    conference: { kind: 'Zoom', url: 'https://example.zoom.us/j/123' },
  })
  await p.updateEvent(e, { location: 'Studio' })
  expect(location).toBe('Studio\nhttps://example.zoom.us/j/123')
  expect(zoom).toHaveBeenCalledTimes(1)
})
