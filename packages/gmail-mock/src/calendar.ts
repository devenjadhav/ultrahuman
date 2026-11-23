import { randomUUID } from 'node:crypto'
import { instances } from './recurrence.ts'
import { fail } from './query.ts'
import type { Box } from './model.ts'
type Json = Record<string, unknown>
export type MockStamp = { date?: string; dateTime?: string; timeZone?: string }
export type MockEvent = Json & {
  id: string
  start: MockStamp
  end: MockStamp
  attendees?: Json[]
}
export interface MockCalendar {
  entry: Json
  events: MockEvent[]
}
const millis = (s: MockStamp) => Date.parse(s?.dateTime ?? s?.date ?? '')
export function calendar(
  box: Box,
  now: number,
  method: string,
  url: URL,
  body: Json,
) {
  if (!box.calendar) {
    const start = new Date(now)
    start.setUTCHours(12, 0, 0, 0)
    box.calendar = {
      entry: {
        id: box.user,
        summary: 'Personal',
        timeZone: 'UTC',
        primary: true,
        accessRole: 'owner',
        selected: true,
        backgroundColor: '#4285f4',
      },
      events: [
        {
          id: 'mockcheckin',
          iCalUID: 'mockcheckin@ultrahuman.local',
          summary: 'Calendar check-in',
          start: { dateTime: start.toISOString() },
          end: { dateTime: new Date(+start + 1800000).toISOString() },
          attendees: [],
        },
      ],
    }
  }
  const { entry, events } = box.calendar
  const path = url.pathname
    .slice('/calendar/v3/'.length)
    .split('/')
    .map(decodeURIComponent)
  const [root, id, resource, eventId, action] = path
  const known = (id: unknown) => id === 'primary' || id === box.user
  const q = url.searchParams
  const page = (items: Json[]) => {
    const offset = Number(q.get('pageToken') ?? 0),
      limit = Number(q.get('maxResults') ?? 250)
    if (
      !Number.isInteger(offset) ||
      offset < 0 ||
      !Number.isInteger(limit) ||
      limit <= 0
    )
      return fail(400, 'Invalid page')
    return {
      items: items.slice(offset, offset + limit),
      nextPageToken:
        offset + limit < items.length ? String(offset + limit) : undefined,
    }
  }
  if (root === 'users' && id === 'me' && resource === 'calendarList') {
    if (!eventId && method === 'GET') return page([entry])
    if (!known(eventId)) return fail(404, 'Calendar not found')
    if (method === 'PATCH')
      for (const k of ['selected', 'backgroundColor', 'summaryOverride'])
        if (k in body) entry[k] = body[k]
    if (method === 'GET' || method === 'PATCH') return entry
  }
  const overlaps = (e: MockEvent, min: number, max: number) =>
    millis(e.start) < max && millis(e.end) > min
  const expanded = (min: number, max: number) => {
    const saved = new Map(events.map((e) => [e.id, e]))
    return events
      .flatMap((e) =>
        e.recurrence
          ? instances(e, min, max).filter((instance) => !saved.has(instance.id))
          : [e],
      )
      .filter((e) => e.status !== 'cancelled' && overlaps(e, min, max))
  }
  if (root === 'freeBusy' && method === 'POST') {
    if (!Array.isArray(body.items)) return fail(400, 'Expected calendars')
    const min = Date.parse(String(body.timeMin)),
      max = Date.parse(String(body.timeMax))
    if (!(min < max)) return fail(400, 'Invalid range')
    return {
      calendars: Object.fromEntries(
        body.items.map(({ id }) => [
          id,
          known(id)
            ? {
                busy: expanded(min, max)
                  .filter(
                    (e) =>
                      e.transparency !== 'transparent' && overlaps(e, min, max),
                  )
                  .map((e) => ({
                    start: new Date(
                      Math.max(min, millis(e.start)),
                    ).toISOString(),
                    end: new Date(Math.min(max, millis(e.end))).toISOString(),
                  })),
              }
            : { errors: [{ reason: 'notFound' }], busy: [] },
        ]),
      ),
    }
  }
  if (root !== 'calendars' || !known(id) || resource !== 'events')
    return fail(404, 'Calendar not found')
  let existing = events.find((e) => e.id === eventId)
  if (!existing && eventId) {
    const key = /^(.+)_([0-9]+)$/.exec(eventId)
    const series = key && events.find((e) => e.id === key[1])
    if (key && series)
      existing = instances(series, Number(key[2]), Number(key[2]) + 1).find(
        (e) => e.id === eventId,
      )
  }
  if (eventId && (!existing || existing.status === 'cancelled'))
    return fail(404, 'Event not found')
  if (action === 'instances' && method === 'GET') {
    const start = q.has('originalStart')
      ? Date.parse(q.get('originalStart')!)
      : undefined
    const min =
        start ?? (q.has('timeMin') ? Date.parse(q.get('timeMin')!) : -Infinity),
      max =
        start !== undefined
          ? start + 1
          : q.has('timeMax')
            ? Date.parse(q.get('timeMax')!)
            : Infinity
    const generated = instances(existing!, min, max)
    const exceptions = events.filter((e) => e.recurringEventId === eventId)
    const overridden = new Set(exceptions.map((e) => e.id))
    return page(
      [...generated.filter((e) => !overridden.has(e.id)), ...exceptions].filter(
        (e) =>
          e.status !== 'cancelled' &&
          (start === undefined
            ? overlaps(e, min, max)
            : millis(e.originalStartTime as MockStamp) === start),
      ),
    )
  }
  if (method === 'GET' && existing) return existing
  if (method === 'GET') {
    const min = q.has('timeMin') ? Date.parse(q.get('timeMin')!) : -Infinity
    const max = q.has('timeMax') ? Date.parse(q.get('timeMax')!) : Infinity
    return page(
      (q.get('singleEvents') === 'true'
        ? expanded(min, max)
        : events.filter((e) => e.status !== 'cancelled')
      )
        .filter(
          (e) =>
            overlaps(e, min, max) &&
            (!q.has('iCalUID') || e.iCalUID === q.get('iCalUID')),
        )
        .sort(
          (a, b) =>
            millis(a.start) - millis(b.start) || a.id.localeCompare(b.id),
        ),
    )
  }
  if (method === 'DELETE' && existing) {
    if (existing.recurringEventId) {
      const index = events.indexOf(existing),
        cancelled = { ...existing, status: 'cancelled' }
      if (index < 0) events.push(cancelled)
      else events.splice(index, 1, cancelled)
    } else
      for (let i = events.length - 1; i >= 0; i--)
        if (
          events[i] === existing ||
          events[i]?.recurringEventId === existing.id
        )
          events.splice(i, 1)
    return
  }
  if ((method === 'POST' && !eventId) || (method === 'PATCH' && existing)) {
    const id =
      existing?.id ?? String(body.id ?? randomUUID().replaceAll('-', ''))
    if (!existing && events.some((e) => e.id === id))
      return fail(409, 'Duplicate event')
    const next = {
      iCalUID: id + '@mock.local',
      organizer: { email: box.user, self: true },
      ...existing,
      ...body,
      id,
    } as MockEvent
    if (!(millis(next.start) < millis(next.end)))
      return fail(400, 'Invalid event range')
    if (body.attendeesOmitted && existing && Array.isArray(body.attendees)) {
      const guests = new Map(existing.attendees?.map((g) => [g.email, g]))
      for (const g of body.attendees)
        guests.set(g.email, { ...guests.get(g.email), ...g })
      next.attendees = [...guests.values()]
    }
    if ((body.conferenceData as Json)?.createRequest)
      next.conferenceData = {
        entryPoints: [
          { entryPointType: 'video', uri: 'https://meet.example.org/' + id },
        ],
      }
    if (existing && events.includes(existing))
      events.splice(events.indexOf(existing), 1, next)
    else events.push(next)
    return next
  }
  return fail(404, 'Unknown calendar operation')
}
