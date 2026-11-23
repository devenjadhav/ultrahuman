export type RSVP = 'accepted' | 'tentative' | 'declined' | 'needsAction'
export interface Attendee {
  email: string
  displayName?: string
  responseStatus: RSVP
  self?: boolean
  optional?: boolean
  organizer?: boolean
  resource?: boolean
}
export interface Calendar {
  id: string
  name: string
  color: string
  busyOnly?: boolean
  writable: boolean
  timeZone: string
  primary?: boolean
}
export interface EventRef {
  calendarId: string
  id: string
}
export interface CalendarEvent extends EventRef {
  summary: string
  /** RFC3339 instants, or date-only strings for floating all-day events. End is exclusive. */
  start: string
  end: string
  allDay: boolean
  timeZone: string
  attendees: Attendee[]
  location?: string
  description?: string
  recurrence?: string
  recurringEventId?: string
  originalStart?: string
  iCalUID?: string
  htmlLink?: string
  conference?: {
    kind: 'Meet' | 'Zoom' | 'Video'
    url?: string
    inLocation?: boolean
  }
  visibility?: 'default' | 'public' | 'private' | 'confidential'
  reminderMinutes?: number
  transparent?: boolean
  color?: string
  organizer?: string
  canEdit?: boolean
}
export type EventDraft = Omit<CalendarEvent, 'id'>
export interface TimeRange {
  start: string
  end: string
}
export interface Availability extends TimeRange {}
export interface ConferenceRoom {
  email: string
  name: string
  capacity?: number
}
export interface CalendarProvider {
  searchRooms?: (query: string) => Promise<ConferenceRoom[]>
  readonly email: string
  listCalendars(): Promise<Calendar[]>
  listEvents(range: TimeRange): Promise<CalendarEvent[]>
  getEvent(ref: EventRef): Promise<CalendarEvent>
  findInvite(
    uid: string,
    originalStart?: string,
  ): Promise<CalendarEvent | undefined>
  createEvent(draft: EventDraft): Promise<CalendarEvent>
  updateEvent(
    ref: EventRef,
    changes: Partial<EventDraft>,
  ): Promise<CalendarEvent>
  deleteEvent(ref: EventRef): Promise<void>
  rsvp(ref: EventRef, response: RSVP): Promise<CalendarEvent>
  freeBusy(
    range: TimeRange,
    calendarIds: string[],
  ): Promise<Record<string, TimeRange[]>>
  subscribe(listener: () => void): () => void
  invalidate(): void
}
export function responseOf(event: CalendarEvent) {
  return event.attendees.find((a) => a.self)?.responseStatus ?? 'accepted'
}
