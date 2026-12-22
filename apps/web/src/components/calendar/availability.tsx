import { useEffect, useMemo, useState } from 'react'
import {
  addDays,
  atMinute,
  browserZone,
  clock,
  dayOf,
  format,
  overlaps,
  rangeFor,
  weekDays,
  zoneName,
  wallInstant,
} from './dates'
import type {
  Availability,
  Calendar,
  CalendarProvider,
  TimeRange,
} from './types'
import { safeUrl } from './Invite'
import { Chevron } from './CalendarGlyph'
export interface AvailabilityBlock {
  slots: Availability[]
  timeZone: string
  duration: number
  bookingUrl?: string
  now?: Date
  attendees?: { internal: boolean; organizer?: boolean }[]
}
const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  )
function groupedSlots(slots: Availability[], zone: string) {
  const merged: TimeRange[] = []
  for (const s of [...slots].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start),
  )) {
    if (!(Date.parse(s.end) > Date.parse(s.start))) continue
    const last = merged.at(-1)
    if (last && Date.parse(last.end) >= Date.parse(s.start)) {
      if (Date.parse(last.end) < Date.parse(s.end)) last.end = s.end
    } else merged.push({ ...s })
  }
  const groups = new Map<string, TimeRange[]>()
  for (const { start, end } of merged) {
    let cursor = start
    while (Date.parse(cursor) < Date.parse(end)) {
      const day = dayOf(cursor, zone),
        midnight = wallInstant(addDays(day, 1), zone)
      const next = Date.parse(midnight) < Date.parse(end) ? midnight : end
      groups.set(day, [
        ...(groups.get(day) ?? []),
        { start: cursor, end: next },
      ])
      cursor = next
    }
  }
  return groups
}
function renderAvailability(block: AvailabilityBlock, html: boolean) {
  const { timeZone, duration, now = new Date() } = block
  const groups = groupedSlots(block.slots, timeZone),
    slots = [...groups.values()].flat()
  if (!slots.length) return ''
  const tz = zoneName(slots[0]!.start, timeZone),
    today = dayOf(now, timeZone)
  const meetingLength = duration === 60 ? 'an hour' : duration + ' min'
  const exact = slots.every(
    (s) => Date.parse(s.end) - Date.parse(s.start) === duration * 60000,
  )
  const we =
    block.attendees?.some((a) => a.internal && !a.organizer) &&
    block.attendees?.some((a) => !a.internal)
  const semiRelative = (day: string) => {
    const date = format(day, 'UTC', {
      month: 'short',
      day: 'numeric',
      ...(day.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}),
    })
    if (day === today || day === addDays(today, 1))
      return (day === today ? 'today' : 'tomorrow') + ' (' + date + ')'
    return day < addDays(today, 8)
      ? format(day, 'UTC', { weekday: 'short' }) + ' ' + date
      : date
  }
  const span = ({ start, end }: TimeRange) => {
    const a = clock(start, timeZone),
      b = clock(end, timeZone)
    return (a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a) + ' – ' + b
  }
  const link = safeUrl(block.bookingUrl)
  const book = link
    ? ' You can ' +
      (html
        ? '<a href="' + escapeHtml(link) + '">book here</a>'
        : 'book here (' + link + ')') +
      ' or just let me know!'
    : ''
  const lines: string[] = []
  if (groups.size === 1 && slots.length < 4) {
    const day = semiRelative([...groups.keys()][0]!)
    const times = new Intl.ListFormat('en-US', {
      style: 'long',
      type: 'disjunction',
    }).format(slots.map(span))
    lines.push(
      'Does ' +
        (exact ? '' : meetingLength + (day.startsWith('to') ? ' ' : ' on ')) +
        day +
        ' work? ' +
        (we ? 'We' : 'I') +
        ' can do ' +
        times +
        ' ' +
        tz +
        '.' +
        book,
    )
  } else {
    lines.push(
      (exact ? 'Do' : 'Does ' + meetingLength + ' during') +
        ' any of these times (' +
        tz +
        ') work' +
        (we ? ' to meet with us' : '') +
        '?' +
        book,
    )
    for (const [day, ranges] of groups)
      lines.push('- ' + semiRelative(day) + ': ' + ranges.map(span).join(', '))
  }
  return html ? lines.join('<br>') + ' <br>' : lines.join('\n')
}
export const buildAvailabilityText = (block: AvailabilityBlock) =>
  renderAvailability(block, false)
export const buildAvailabilityHtml = (block: AvailabilityBlock) =>
  renderAvailability(block, true)
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e))
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)
const conflictIds = async (provider: CalendarProvider) =>
  (await provider.listCalendars()).filter((c) => !c.generated).map((c) => c.id)
function useFreeTimes(
  provider: CalendarProvider,
  day: string,
  zone: string,
  duration: number,
  guests: string[],
  now: number,
) {
  const [response, setResponse] = useState<{
    key: string
    busy: TimeRange[]
    error?: string
  }>()
  const days = useMemo(() => weekDays(day, 1).slice(0, 5), [day])
  const key = JSON.stringify([days[0], zone, guests, provider.email])
  const [revision, setRevision] = useState(0)
  useEffect(
    () => provider.subscribe(() => setRevision((v) => v + 1)),
    [provider],
  )
  useEffect(() => {
    let active = true
    setResponse(undefined)
    async function load() {
      const busy = await provider.freeBusy(rangeFor(days, zone), [
        ...new Set([...(await conflictIds(provider)), ...guests]),
      ])
      if (active) setResponse({ key, busy: Object.values(busy).flat() })
    }
    void load().catch((e) => {
      if (active) setResponse({ key, busy: [], error: reason(e) })
    })
    return () => {
      active = false
    }
  }, [provider, key, revision])
  const slots = useMemo(
    () =>
      days.flatMap((date) =>
        Array.from({ length: Math.floor(540 / duration) }, (_, i) => {
          const start = atMinute(date, 540 + i * duration, zone)
          return {
            start,
            end: new Date(Date.parse(start) + duration * 60000).toISOString(),
          }
        }),
      ),
    [days, zone, duration],
  )
  return {
    days,
    error: response?.error,
    loading: !response || response.key !== key,
    slots: slots.filter(
      (s) =>
        response?.key === key &&
        !response.error &&
        Date.parse(s.start) >= now &&
        !response.busy.some((b) => overlaps(b, s)),
    ),
  }
}
export function Duration({
  value,
  onChange,
}: {
  value: number
  onChange: (n: number) => void
}) {
  return (
    <select
      aria-label="Duration"
      value={value}
      onChange={(e) => onChange(+e.target.value)}
    >
      {[15, 30, 45, 60].map((d) => (
        <option key={d} value={d}>
          {d} mins
        </option>
      ))}
    </select>
  )
}
export interface ShareAvailabilityProps {
  provider: CalendarProvider
  timeZone?: string
  date?: string
  attendees?: string[]
  now?: Date
  onInsert: (html: string, text: string, block: AvailabilityBlock) => void
  onCancel?: () => void
  createBookingLink?: (
    block: AvailabilityBlock,
    details: {
      title: string
      attendees: string[]
      ignoreConflicts: string[]
      conferencing: string
      location: string
    },
  ) => Promise<string>
}
export function ShareAvailability({
  provider,
  timeZone = browserZone,
  date,
  attendees = [],
  onInsert,
  onCancel,
  now,
  createBookingLink,
}: ShareAvailabilityProps) {
  const [zone, setZone] = useState(timeZone),
    [day, setDay] = useState(date ?? dayOf(now ?? new Date(), zone)),
    [selected, setSelected] = useState<Availability[]>([]),
    [duration, setDuration] = useState(30),
    [guest, setGuest] = useState(attendees.join(', ')),
    [title, setTitle] = useState(''),
    [location, setLocation] = useState(''),
    [conferencing, setConferencing] = useState(''),
    [ignored, setIgnored] = useState<string[]>([]),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false)
  const guests = guest.split(/[,;\s]+/).filter(Boolean)
  const checkedGuests = guests.filter(
    (email) => isEmail(email) && !ignored.includes(email),
  )
  const free = useFreeTimes(
    provider,
    day,
    zone,
    duration,
    checkedGuests,
    +(now ?? new Date()),
  )
  const block = { slots: selected, timeZone: zone, duration, now }
  async function insert() {
    setPending(true)
    setError('')
    try {
      if (!guests.every(isEmail))
        throw Error('Enter a full email address for each guest.')
      if (createBookingLink && !navigator.onLine)
        throw Error('Sharing availability is not available when offline.')
      if (createBookingLink && !guests.length)
        throw Error('Include at least one attendee to share availability.')
      const ids = [
        ...(await conflictIds(provider)),
        ...checkedGuests,
      ]
      const sorted = [...selected].sort((a, b) =>
        a.start.localeCompare(b.start),
      )
      const busy = await provider.freeBusy(
        { start: sorted[0]!.start, end: sorted.at(-1)!.end },
        ids,
      )
      if (
        selected.some((s) =>
          Object.values(busy)
            .flat()
            .some((b) => overlaps(s, b)),
        )
      )
        throw Error('A selected time is no longer available.')
      const bookingUrl = await createBookingLink?.(block, {
        title,
        attendees: guests,
        location,
        conferencing,
        ignoreConflicts: ignored.filter((email) => guests.includes(email)),
      })
      if (createBookingLink && !safeUrl(bookingUrl))
        throw Error('Booking service did not return a meeting URL.')
      const output = { ...block, bookingUrl }
      onInsert(
        buildAvailabilityHtml(output),
        buildAvailabilityText(output),
        output,
      )
    } catch (e) {
      setError(reason(e))
    } finally {
      setPending(false)
    }
  }
  return (
    <div className="ShareAvailability CalendarSurface">
      <h2>Share Availability</h2>
      {createBookingLink && (
        <label>
          Event Title
          <input
            placeholder="Event title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
      )}
      <label>
        Who
        <input
          placeholder="Enter name or email"
          value={guest}
          onChange={(e) => {
            setGuest(e.target.value)
            setSelected([])
          }}
        />
      </label>
      {createBookingLink && (
        <>
          <label>
            Conferencing
            <select
              value={conferencing}
              onChange={(e) => setConferencing(e.target.value)}
            >
              <option value="">Add a meeting link</option>
              <option>Meet</option>
              <option>Zoom</option>
            </select>
          </label>
          <label>
            Where
            <input
              placeholder="Enter a location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </label>
          {guests.length > 0 && (
            <fieldset>
              <legend>Ignore conflicts</legend>
              {guests.map((email) => (
                <label key={email}>
                  <input
                    type="checkbox"
                    checked={ignored.includes(email)}
                    onChange={(e) => {
                      setIgnored(
                        e.target.checked
                          ? [...ignored, email]
                          : ignored.filter((v) => v !== email),
                      )
                      setSelected([])
                    }}
                  />
                  {email}
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
      <label>
        Duration
        <Duration
          value={duration}
          onChange={(d) => {
            setDuration(d)
            setSelected([])
          }}
        />
      </label>
      <label>
        Timezone
        <select
          value={zone}
          onChange={(e) => {
            setZone(e.target.value)
            setSelected([])
          }}
        >
          {[
            ...new Set([
              timeZone,
              'America/Los_Angeles',
              'America/New_York',
              'Europe/London',
              'Europe/Berlin',
              'Asia/Kolkata',
              'UTC',
            ]),
          ].map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </label>
      <div className="Availability-week-nav">
        <button
          aria-label="Previous week"
          onClick={() => setDay(addDays(day, -7))}
        >
          <Chevron />
        </button>
        {format(free.days[0]!, 'UTC', { month: 'short', day: 'numeric' })} –{' '}
        {format(free.days.at(-1)!, 'UTC', { month: 'short', day: 'numeric' })}
        <button aria-label="Next week" onClick={() => setDay(addDays(day, 7))}>
          <Chevron right />
        </button>
      </div>
      {free.error ? (
        <p role="alert">{free.error}</p>
      ) : free.loading ? (
        <p>Loading availability…</p>
      ) : (
        <div className="Availability-grid">
          {free.days.map((d) => (
            <div key={d}>
              <b>{format(d, 'UTC', { weekday: 'short' })}</b>
              {free.slots
                .filter((s) => dayOf(s.start, zone) === d)
                .map((s) => {
                  const active = selected.some((x) => x.start === s.start)
                  return (
                    <button
                      key={s.start}
                      aria-pressed={active}
                      onClick={() =>
                        setSelected(
                          active
                            ? selected.filter((x) => x.start !== s.start)
                            : [...selected, s],
                        )
                      }
                    >
                      {clock(s.start, zone)}
                    </button>
                  )
                })}
            </div>
          ))}
        </div>
      )}
      {selected.length > 0 && (
        <div className="ShareAvailabilitySidebar-template-preview">
          <b>Preview</b>
          <p>{buildAvailabilityText(block)}</p>
          <button onClick={() => setSelected([])}>Clear selection</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button
          className="CalendarCreateEvent-save"
          disabled={pending || !selected.length || free.loading || !!free.error}
          onClick={insert}
        >
          Insert
        </button>
        <button onClick={onCancel}>Cancel</button>
      </footer>
    </div>
  )
}
export function MeetWith({
  provider,
  date,
  zone,
  onPick,
  now,
  onSuggestions,
}: {
  onSuggestions?: (v: { slots: TimeRange[]; guest: string } | undefined) => void
  provider: CalendarProvider
  date: string
  zone: string
  now: Date
  onPick: (s: TimeRange, guest: string) => void
}) {
  const [guest, setGuest] = useState(''),
    [submitted, setSubmitted] = useState(''),
    [duration, setDuration] = useState(30)
  return (
    <section className="MeetWith">
      <h2>Meet</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setSubmitted(guest)
        }}
      >
        <input
          aria-label="Meet with"
          type="email"
          required
          placeholder="Enter name or email"
          value={guest}
          onChange={(e) => {
            setGuest(e.target.value)
            setSubmitted('')
          }}
        />
        <div className="MeetWith-findTimeContainer">
          {submitted ? (
            // Keyed so this node never becomes the submit button mid-click.
            <button
              key="cancel"
              type="button"
              onClick={() => {
                setGuest('')
                setSubmitted('')
              }}
            >
              Cancel
            </button>
          ) : (
            <button key="find" disabled={!guest} type="submit">
              Find Time
            </button>
          )}
          <Duration value={duration} onChange={setDuration} />
        </div>
      </form>
      {submitted && (
        <FindTimes
          onSuggestions={onSuggestions}
          provider={provider}
          day={date}
          zone={zone}
          now={now}
          guest={submitted}
          duration={duration}
          onPick={(s) => {
            onPick(s, guest)
            setSubmitted('')
          }}
        />
      )}
    </section>
  )
}
function FindTimes({
  provider,
  day,
  zone,
  duration,
  guest,
  onPick,
  now,
  onSuggestions,
}: {
  onSuggestions?: (v: { slots: TimeRange[]; guest: string } | undefined) => void
  provider: CalendarProvider
  day: string
  zone: string
  duration: number
  guest: string
  onPick: (s: TimeRange) => void
  now: Date
}) {
  const [offset, setOffset] = useState(0)
  const free = useFreeTimes(
    provider,
    addDays(day, offset),
    zone,
    duration,
    [guest],
    +now,
  )
  const suggestions = JSON.stringify(free.slots.slice(0, 6))
  useEffect(() => {
    onSuggestions?.({ slots: JSON.parse(suggestions), guest })
    return () => onSuggestions?.(undefined)
  }, [suggestions, guest, onSuggestions])
  return (
    <div className="MeetWith-results">
      {free.error ? (
        <p role="alert">{free.error}</p>
      ) : free.loading ? (
        'Loading availability…'
      ) : free.slots.length ? (
        free.slots.slice(0, 6).map((s) => (
          <button key={s.start} onClick={() => onPick(s)}>
            {format(s.start, zone, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}{' '}
            · {clock(s.start, zone)}
          </button>
        ))
      ) : (
        'No availability this week'
      )}
      {offset < 14 && !free.error && !free.loading && (
        <button onClick={() => setOffset(offset + 7)}>
          Show next availability
        </button>
      )}
    </div>
  )
}
export interface RecurringSettings {
  title: string
  duration: number
  minimumNotice: number
  daysAhead: number
  timeZone: string
  weekdays: number[]
  from: string
  to: string
  calendarId?: string
  conflictCalendars?: string[]
  cohosts?: string[]
  conferencing?: string
  location?: string
  description?: string
}
export function RecurringAvailability({
  initial,
  onSave,
  onCancel,
  calendars = [],
}: {
  calendars?: Calendar[]
  initial?: RecurringSettings
  onSave: (s: RecurringSettings) => void
  onCancel: () => void
}) {
  const [s, set] = useState<RecurringSettings>(
    initial ?? {
      title: '30 Min Meeting',
      duration: 30,
      minimumNotice: 4,
      daysAhead: 30,
      timeZone: browserZone,
      calendarId:
        calendars.find((c) => c.primary && c.writable)?.id ??
        calendars.find((c) => c.writable)?.id,
      conflictCalendars: calendars.map((c) => c.id),
      weekdays: [1, 2, 3, 4, 5],
      from: '09:00',
      to: '17:00',
    },
  )
  return (
    <form
      className="RecurringAvailability CalendarSurface"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(s)
      }}
    >
      <h2>{initial ? 'Edit' : 'New'} Booking Page</h2>
      <label>
        Event Title
        <input
          required
          value={s.title}
          onChange={(e) => set({ ...s, title: e.target.value })}
        />
      </label>
      <label>
        Duration
        <Duration
          value={s.duration}
          onChange={(duration) =>
            set({
              ...s,
              duration,
              title:
                s.title === s.duration + ' Min Meeting'
                  ? duration + ' Min Meeting'
                  : s.title,
            })
          }
        />
      </label>
      <label>
        Conferencing
        <select
          value={s.conferencing ?? 'None'}
          onChange={(e) => set({ ...s, conferencing: e.target.value })}
        >
          {['None', 'Meet', 'Zoom', 'Phone Call'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        Where
        <input
          value={s.location ?? ''}
          onChange={(e) => set({ ...s, location: e.target.value })}
          placeholder="Enter a location"
        />
      </label>
      <label>
        Description
        <textarea
          rows={2}
          value={s.description ?? ''}
          onChange={(e) => set({ ...s, description: e.target.value })}
        />
      </label>
      <fieldset>
        <legend>Scheduling Window</legend>
        <label className="RecurringAvailability-buffer">
          Require
          <input
            type="number"
            aria-label="Minimum notice (hours)"
            min="0"
            max="99"
            value={s.minimumNotice}
            onChange={(e) => set({ ...s, minimumNotice: +e.target.value })}
          />
          {s.minimumNotice === 1 ? 'hour' : 'hours'} minimum notice
        </label>
        <label className="RecurringAvailability-buffer">
          Book up to
          <input
            type="number"
            aria-label="Book ahead (days)"
            min="1"
            max="60"
            value={s.daysAhead}
            onChange={(e) => set({ ...s, daysAhead: +e.target.value })}
          />
          {s.daysAhead === 1 ? 'day' : 'days'} in the future
        </label>
      </fieldset>
      <div className="RecurringAvailability-field">
        <span aria-hidden="true">Days</span>
        <div className="Repeat-days" role="group" aria-label="Available days">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thur', 'Fri', 'Sat'].map((d, i) => (
            <button
              type="button"
              key={d}
              aria-pressed={s.weekdays.includes(i)}
              onClick={() =>
                set({
                  ...s,
                  weekdays: s.weekdays.includes(i)
                    ? s.weekdays.filter((n) => n !== i)
                    : [...s.weekdays, i],
                })
              }
            >
              {d}
            </button>
          ))}
        </div>
      </div>
      <label>
        From
        <input
          type="time"
          required
          value={s.from}
          onChange={(e) => set({ ...s, from: e.target.value })}
        />
      </label>
      <label>
        Until
        <input
          type="time"
          required
          value={s.to}
          onChange={(e) => set({ ...s, to: e.target.value })}
        />
      </label>
      <label>
        Calendar
        <select
          value={s.calendarId ?? ''}
          onChange={(e) => set({ ...s, calendarId: e.target.value })}
        >
          {calendars
            .filter((c) => c.writable)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
      </label>
      <fieldset>
        <legend>Check for Conflicts</legend>
        <label>
          Cohost Calendars
          <input
            type="email"
            multiple
            placeholder="Enter name or email"
            value={s.cohosts?.join(',') ?? ''}
            onChange={(e) => set({ ...s, cohosts: e.target.value.split(',') })}
          />
        </label>
        {calendars.length > 0 && (
          <div className="RecurringAvailability-field">
            <span aria-hidden="true">Your Calendars</span>
            <div
              className="RecurringAvailability-calendars"
              role="group"
              aria-label="Your Calendars"
            >
              {calendars.map((c) => (
                <label key={c.id} className="RecurringAvailability-calendar-row">
                  <input
                    type="checkbox"
                    checked={(s.conflictCalendars ?? []).includes(c.id)}
                    onChange={(e) =>
                      set({
                        ...s,
                        conflictCalendars: e.target.checked
                          ? [...(s.conflictCalendars ?? []), c.id]
                          : s.conflictCalendars?.filter((id) => id !== c.id),
                      })
                    }
                  />
                  <span>{c.name}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </fieldset>
      <footer>
        <button
          className="CalendarCreateEvent-save"
          disabled={
            !s.weekdays.length ||
            s.from >= s.to ||
            (!s.calendarId && !!calendars.length)
          }
        >
          Save
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </footer>
    </form>
  )
}
