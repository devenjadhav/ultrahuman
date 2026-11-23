import {
  addDays,
  atMinute,
  browserZone,
  instantRange,
  overlaps,
  weekDays,
} from './dates'
import { expandEvent } from './recurrence'
import { RangeCache } from './provider'
import {
  responseOf,
  type CalendarProvider,
  type CalendarEvent,
  type EventDraft,
  type EventRef,
  type RSVP,
  type TimeRange,
} from './types'
export class FakeCalendarProvider
  extends RangeCache
  implements CalendarProvider
{
  private events = new Map<string, CalendarEvent>()
  private exceptions = new Set<string>()
  private serial = 0
  readonly calendars
  constructor(
    readonly anchor = '2026-11-23',
    readonly zone = browserZone,
    readonly email = 'alex@example.com',
  ) {
    super()
    this.calendars = [
      { id: 'primary', name: 'Alex Morgan', color: 'cobalt', primary: true },
      { id: 'studio', name: 'Design studio', color: 'moss' },
      { id: 'personal', name: 'Personal', color: 'sienna' },
    ].map((c) => ({ ...c, writable: true, timeZone: zone }))
    const monday = weekDays(anchor, 0)[1]!
    const seed = (
      id: string,
      summary: string,
      day: number,
      hour: number,
      length: number,
      calendarId: string,
      extra: Partial<EventDraft> = {},
    ) => {
      const date = addDays(monday, day)
      this.events.set(id, {
        id,
        summary,
        start: atMinute(date, hour * 60, zone),
        end: atMinute(date, hour * 60 + length, zone),
        allDay: false,
        calendarId,
        timeZone: zone,
        attendees: [],
        iCalUID: id + '@example.com',
        ...extra,
      })
    }
    const guests = [
      { email, self: true, responseStatus: 'needsAction' as const },
      {
        email: 'mina.patel@example.org',
        displayName: 'Mina Patel',
        organizer: true,
        responseStatus: 'accepted' as const,
      },
    ]
    seed('standup', 'Studio standup', 0, 9, 30, 'studio', {
      recurrence: 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
    })
    seed('review', 'Product design review', 0, 10, 90, 'primary', {
      attendees: guests,
      location: 'Studio · Room 2',
      conference: { kind: 'Meet', url: 'https://meet.google.com/' },
      description:
        'Review the latest prototypes and agree on the next round of research.',
    })
    seed('research', 'Research debrief', 0, 10.5, 45, 'studio')
    seed('coffee', 'Coffee with Jon', 1, 11, 45, 'personal')
    seed('focus', 'Focus time', 2, 13, 120, 'primary')
    seed('lunch', 'Team lunch', 3, 12, 60, 'personal')
    seed('retro', 'Weekly retrospective', 4, 14, 60, 'studio', {
      attendees: [{ email, self: true, responseStatus: 'tentative' }],
    })
    seed('declined', 'Partner roundtable', 1, 15, 60, 'primary', {
      attendees: [{ email, self: true, responseStatus: 'declined' }],
    })
    seed('release', 'Release week', 0, 0, 0, 'studio', {
      start: monday,
      end: addDays(monday, 5),
      allDay: true,
      transparent: true,
    })
  }
  async searchRooms(query: string) {
    return [
      { email: 'studio-2@example.com', name: 'Studio · Room 2', capacity: 6 },
      { email: 'library@example.com', name: 'Library', capacity: 10 },
    ].filter((room) =>
      (room.name + ' ' + room.email)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
  }
  async listCalendars() {
    return this.calendars
  }
  protected async readRange(range: TimeRange) {
    return [...this.events.values()].flatMap((e) =>
      expandEvent(e, range).filter(
        (instance) => !e.recurrence || !this.exceptions.has(instance.id),
      ),
    )
  }
  async getEvent(ref: EventRef) {
    const stored = this.events.get(ref.id)
    if (stored?.calendarId === ref.calendarId) return structuredClone(stored)
    const [master, start] = ref.id.split('@')
    const parent = this.events.get(master!)
    if (
      parent?.calendarId === ref.calendarId &&
      start &&
      !this.exceptions.has(ref.id)
    ) {
      const found = expandEvent(parent, {
        start: new Date(Date.parse(start) - 86400000).toISOString(),
        end: new Date(Date.parse(start) + 86400000).toISOString(),
      }).find((e) => e.id === ref.id)
      if (found) return found
    }
    throw Error('Event no longer available.')
  }
  async findInvite(uid: string, originalStart?: string) {
    const e = [...this.events.values()].find((e) => e.iCalUID === uid)
    if (e && originalStart && e.recurrence)
      return this.getEvent({ ...e, id: e.id + '@' + originalStart })
    return e
  }
  async createEvent(draft: EventDraft) {
    const event = { ...structuredClone(draft), id: 'local-' + ++this.serial }
    this.addConference(event)
    this.events.set(event.id, event)
    this.invalidate()
    return event
  }
  private addConference(event: CalendarEvent) {
    if (event.conference && !event.conference.url)
      event.conference = {
        ...event.conference,
        url:
          'https://' +
          event.conference.kind.toLowerCase() +
          '.example.test/' +
          encodeURIComponent(event.id),
      }
  }
  async updateEvent(ref: EventRef, changes: Partial<EventDraft>) {
    const original = await this.getEvent(ref)
    const current = this.events.get(ref.id)
    if (!current && this.exceptions.has(ref.id))
      throw Error('Event no longer available.')
    const event = { ...(current ?? original), ...structuredClone(changes) }
    this.addConference(event)
    if (event.recurringEventId) this.exceptions.add(event.id)
    this.events.set(event.id, event)
    this.invalidate()
    return event
  }
  async deleteEvent(ref: EventRef) {
    const event = await this.getEvent(ref)
    this.events.delete(event.id)
    this.exceptions.add(event.id)
    if (event.recurrence)
      for (const child of this.events.values())
        if (child.recurringEventId === ref.id) this.events.delete(child.id)
    this.invalidate()
  }
  async rsvp(ref: EventRef, response: RSVP) {
    const e = await this.getEvent(ref)
    const attendees = e.attendees.map((a) =>
      a.self || a.email === this.email
        ? { ...a, self: true, responseStatus: response }
        : a,
    )
    if (!attendees.some((a) => a.self))
      throw Error('No invitation for this account.')
    return this.updateEvent(ref, { attendees })
  }
  async freeBusy(range: TimeRange, ids: string[]) {
    const events = await this.listEvents(range)
    return Object.fromEntries(
      ids.map((id) => [
        id,
        events
          .filter(
            (e) =>
              !e.transparent &&
              (e.calendarId === id ||
                id === this.email ||
                e.attendees.some(
                  (a) => a.email === id && a.responseStatus !== 'declined',
                )) &&
              responseOf(e) !== 'declined',
          )
          .map((e) => instantRange(e))
          .filter((e) => overlaps(e, range)),
      ]),
    )
  }
}
