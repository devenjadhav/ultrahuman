import { eventColors, nearestColor } from './colors'
import { browserZone, wallInstant } from './dates'
import { RangeCache } from './provider'
import type {
  CalendarProvider,
  ConferenceRoom,
  Calendar,
  CalendarEvent,
  Attendee,
  EventDraft,
  EventRef,
  RSVP,
  TimeRange,
} from './types'
type Stamp = { date?: string; dateTime?: string; timeZone?: string }
interface GoogleEvent {
  id: string
  iCalUID?: string
  summary?: string
  start: Stamp
  end: Stamp
  status?: string
  description?: string
  location?: string
  htmlLink?: string
  originalStartTime?: Stamp
  recurringEventId?: string
  recurrence?: string[]
  visibility?: CalendarEvent['visibility']
  attendees?: Attendee[]
  colorId?: string
  organizer?: { email: string; self?: boolean }
  guestsCanModify?: boolean
  transparency?: string
  conferenceData?: {
    entryPoints?: { entryPointType: string; uri: string }[]
    conferenceSolution?: { name?: string }
  }
  reminders?: { useDefault: boolean; overrides?: { minutes: number }[] }
}
type GoogleCalendar = {
  id: string
  summary: string
  summaryOverride?: string
  accessRole: string
  backgroundColor?: string
  primary?: boolean
  timeZone?: string
}
const stamp = (s: Stamp) =>
  s.date ??
  (s.timeZone && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(s.dateTime!)
    ? wallInstant(s.dateTime!, s.timeZone)
    : new Date(s.dateTime!).toISOString())
const collection = (id: string) =>
  '/calendars/' + encodeURIComponent(id) + '/events'
const item = (r: EventRef) =>
  collection(r.calendarId) + '/' + encodeURIComponent(r.id)
const writeOptions = '?conferenceDataVersion=1&sendUpdates=all'
export class GoogleCalendarProvider
  extends RangeCache
  implements CalendarProvider
{
  constructor(
    readonly account: string,
    readonly email: string,
    readonly base: string,
    private fetcher: typeof fetch = fetch,
    private zoomLink?: () => Promise<string>,
    readonly searchRooms?: (query: string) => Promise<ConferenceRoom[]>,
  ) {
    super()
  }
  private async request<T>(
    path: string,
    method = 'GET',
    body?: unknown,
  ): Promise<T> {
    const url = new URL(
      '/api/' + encodeURIComponent(this.account) + '/gcal' + path,
      this.base,
    )
    const res = await this.fetcher(url, {
      method,
      signal: AbortSignal.timeout(15000),
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
    })
    if (!res.ok)
      throw Error(
        'Calendar request failed (' + res.status + '). ' + (await res.text()),
      )
    return res.status === 204 ? (undefined as T) : res.json()
  }
  private async pages<T>(path: string, params: Record<string, string> = {}) {
    const result: T[] = []
    let token: string | undefined
    do {
      const query = new URLSearchParams(params)
      if (token) query.set('pageToken', token)
      const page: { items?: T[]; nextPageToken?: string } = await this.request(
        path + '?' + query,
      )
      result.push(...(page.items ?? []))
      token = page.nextPageToken
    } while (token)
    return result
  }
  private calendarFlight?: Promise<Calendar[]>
  listCalendars() {
    if (!this.calendarFlight)
      this.calendarFlight = this.readCalendars().finally(() => {
        this.calendarFlight = undefined
      })
    return this.calendarFlight
  }
  private async readCalendars(): Promise<Calendar[]> {
    return (await this.pages<GoogleCalendar>('/users/me/calendarList')).map(
      (c) => ({
        id: c.id,
        name: c.summaryOverride ?? c.summary,
        color: nearestColor(c.backgroundColor),
        writable: ['writer', 'owner'].includes(c.accessRole),
        busyOnly: c.accessRole === 'freeBusyReader',
        generated: c.id.endsWith('@group.v.calendar.google.com'),
        timeZone: c.timeZone ?? browserZone,
        primary: c.primary,
      }),
    )
  }
  private convert(
    e: GoogleEvent,
    calendarId: string,
    zone = browserZone,
  ): CalendarEvent {
    const locationLines = e.location?.split('\n') ?? []
    const tail = locationLines.at(-1)
    const zoomInLocation =
      tail && /^https:\/\/([\w.-]+\.)?zoom\.(us|com)\//i.test(tail)
        ? tail
        : undefined
    const video = e.conferenceData?.entryPoints?.find(
      (p) => p.entryPointType === 'video',
    )?.uri
    const url = video ?? zoomInLocation
    const kind = url?.includes('meet.google.com')
      ? 'Meet'
      : url?.includes('zoom.')
        ? 'Zoom'
        : 'Video'
    return {
      id: e.id,
      calendarId,
      summary: e.summary ?? '',
      description: e.description,
      location:
        zoomInLocation && !video
          ? locationLines.slice(0, -1).join('\n')
          : e.location,
      allDay: !!e.start.date,
      start: stamp(e.start),
      end: stamp(e.end),
      timeZone: e.start.timeZone ?? zone,
      attendees: e.attendees ?? [],
      recurrence: e.recurrence?.find((x) => x.startsWith('RRULE:')),
      originalStart: e.originalStartTime && stamp(e.originalStartTime),
      recurringEventId: e.recurringEventId,
      iCalUID: e.iCalUID,
      htmlLink: e.htmlLink,
      conference: url
        ? { kind, url, inLocation: !!zoomInLocation && !video }
        : undefined,
      visibility: e.visibility,
      reminderMinutes: e.reminders?.overrides?.[0]?.minutes,
      color: eventColors[Number(e.colorId)],
      organizer: e.organizer?.email,
      canEdit: e.organizer?.self || e.guestsCanModify || !e.organizer,
      transparent: e.transparency === 'transparent',
    }
  }
  protected async readRange(range: TimeRange) {
    const calendars = await this.listCalendars()
    return (
      await Promise.all(
        calendars.map(async (c) => {
          if (c.busyOnly) {
            const busy = await this.freeBusy(range, [c.id])
            return busy[c.id]!.map((slot, i) => ({
              ...slot,
              id: 'busy-' + i + '-' + slot.start,
              calendarId: c.id,
              summary: 'Busy',
              timeZone: c.timeZone,
              allDay: false,
              attendees: [],
              canEdit: false,
            }))
          }
          const rows = await this.pages<GoogleEvent>(collection(c.id), {
            timeMin: range.start,
            timeMax: range.end,
            singleEvents: 'true',
          })
          return rows
            .filter((e) => e.status !== 'cancelled')
            .map((e) => this.convert(e, c.id, c.timeZone))
        }),
      )
    ).flat()
  }
  async getEvent(ref: EventRef) {
    return this.convert(await this.request(item(ref)), ref.calendarId)
  }
  async findInvite(uid: string, originalStart?: string) {
    const primary =
      (await this.listCalendars()).find((c) => c.primary)?.id ?? 'primary'
    const masters = await this.pages<GoogleEvent>(collection(primary), {
      iCalUID: uid,
    })
    const master = masters.find((e) => e.status !== 'cancelled')
    if (!master) return
    if (originalStart && master.recurrence) {
      const [instance] = await this.pages<GoogleEvent>(
        item({ calendarId: primary, id: master.id }) + '/instances',
        { originalStart },
      )
      return instance && this.convert(instance, primary)
    }
    return this.convert(master, primary)
  }
  private async payload(d: Partial<EventDraft>) {
    const toStamp = (value: string) =>
      value.length === 10
        ? { date: value }
        : { dateTime: value, timeZone: d.timeZone }
    const body: Record<string, unknown> = {}
    for (const key of [
      'summary',
      'description',
      'location',
      'visibility',
      'attendees',
    ] as const)
      if (key in d) body[key] = d[key]
    if (d.start) body.start = toStamp(d.start)
    if (d.end) body.end = toStamp(d.end)
    if ('recurrence' in d) body.recurrence = d.recurrence ? [d.recurrence] : []
    if ('reminderMinutes' in d)
      body.reminders =
        d.reminderMinutes === undefined
          ? { useDefault: true }
          : {
              useDefault: false,
              overrides: [{ method: 'popup', minutes: d.reminderMinutes }],
            }
    if ('conference' in d) {
      if (!d.conference) body.conferenceData = null
      else if (d.conference.kind === 'Meet' && !d.conference.url)
        body.conferenceData = {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        }
      else if (d.conference.kind === 'Zoom') {
        body.conferenceData = null
        const url = d.conference.url ?? (await this.zoomLink?.())
        if (!url) throw Error('Sign in to Zoom')
        if (!/^https:\/\/([\w.-]+\.)?zoom\.(us|com)\//i.test(url))
          throw Error('Invalid Zoom meeting URL.')
        body.location = [d.location, url].filter(Boolean).join('\n')
      }
    }
    return body
  }
  async createEvent(d: EventDraft) {
    const body = await this.payload(d)
    if (d.iCalUID) body.iCalUID = d.iCalUID
    const e = this.convert(
      await this.request(collection(d.calendarId) + writeOptions, 'POST', body),
      d.calendarId,
    )
    this.invalidate()
    return e
  }
  async updateEvent(ref: EventRef, d: Partial<EventDraft>) {
    let changes = d
    if ('conference' in d || 'location' in d) {
      const current =
        'summary' in ref ? (ref as CalendarEvent) : await this.getEvent(ref)
      if (current.conference?.inLocation || d.conference?.kind === 'Zoom')
        changes = {
          ...d,
          location: d.location ?? current.location ?? '',
          conference: 'conference' in d ? d.conference : current.conference,
        }
    }
    const e = this.convert(
      await this.request(
        item(ref) + writeOptions,
        'PATCH',
        await this.payload(changes),
      ),
      ref.calendarId,
    )
    this.invalidate()
    return e
  }
  async deleteEvent(ref: EventRef) {
    await this.request(item(ref) + '?sendUpdates=all', 'DELETE')
    this.invalidate()
  }
  async rsvp(ref: EventRef, responseStatus: RSVP) {
    const e = this.convert(
      await this.request(item(ref) + writeOptions, 'PATCH', {
        attendeesOmitted: true,
        attendees: [{ email: this.email, responseStatus }],
      }),
      ref.calendarId,
    )
    this.invalidate()
    return e
  }
  async freeBusy(range: TimeRange, ids: string[]) {
    const unique = [...new Set(ids)]
    const batches: Promise<Record<string, TimeRange[]>>[] = []
    for (let i = 0; i < unique.length; i += 50)
      batches.push(this.busyBatch(range, unique.slice(i, i + 50)))
    return Object.assign(
      {} as Record<string, TimeRange[]>,
      ...(await Promise.all(batches)),
    ) as Record<string, TimeRange[]>
  }
  private async busyBatch(range: TimeRange, ids: string[]) {
    const r = await this.request<{
      calendars: Record<string, { busy: TimeRange[]; errors?: unknown[] }>
    }>('/freeBusy', 'POST', {
      timeMin: range.start,
      timeMax: range.end,
      items: ids.map((id) => ({ id })),
    })
    return Object.fromEntries(
      ids.map((id) => {
        const cal = r.calendars[id]
        if (!cal || cal.errors?.length)
          throw Error('Availability unavailable for ' + id)
        return [id, cal.busy]
      }),
    )
  }
}
