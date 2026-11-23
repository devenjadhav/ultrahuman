import { Avatar } from '@ultrahuman/ui'
import { useContext, useEffect, useId, useRef, useState } from 'react'
import { DescriptionEditor } from './description'
import { parseEventTime } from './natural'
import { DataContext, useContactsAutocomplete } from '../../data/hooks'
import {
  addDays,
  browserZone,
  civil,
  dayOf,
  wallInstant,
  overlaps,
  format,
} from './dates'
import { ruleParts, weekdays } from './recurrence'
import { Popup } from './popup'
import type {
  Calendar,
  CalendarEvent,
  ConferenceRoom,
  CalendarProvider,
  Attendee,
  EventDraft,
  TimeRange,
} from './types'
function Suggestions({ query, id }: { query: string; id: string }) {
  const contacts = useContactsAutocomplete(query)
  return (
    <datalist id={id}>
      {contacts.map((c) => (
        <option key={c.id} value={c.email}>
          {c.name}
        </option>
      ))}
    </datalist>
  )
}
export function CreateEventAttendeesField({
  attendees,
  onChange,
  query,
  setQuery,
  busy = [],
}: {
  busy?: string[]
  attendees: Attendee[]
  onChange: (a: Attendee[]) => void
  query: string
  setQuery: (q: string) => void
}) {
  const runtime = useContext(DataContext),
    id = useId()
  const add = () => {
    const email = query.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return
    if (!attendees.some((a) => a.email.toLowerCase() === email.toLowerCase()))
      onChange([...attendees, { email, responseStatus: 'needsAction' }])
    setQuery('')
  }
  return (
    <div className="CreateEventAttendeesField">
      <label>
        Who
        <input
          type="email"
          list={id}
          value={query}
          placeholder="Enter name or email"
          onChange={(e) => setQuery(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              add()
            }
          }}
        />
      </label>
      {runtime && <Suggestions query={query} id={id} />}
      {attendees
        .filter((a) => !a.resource)
        .map((a) => (
          <div className="CreateEventAttendeesField-attendee" key={a.email}>
            <Avatar
              small
              name={a.displayName}
              email={a.email}
              fallback={{ initial: { width: 20, fontSize: 12 } }}
            />
            <span>
              {a.displayName ?? a.email}
              {busy.includes(a.email) ? ' (busy)' : ''}
            </span>
            <button
              type="button"
              aria-label={a.optional ? 'Mark Required' : 'Mark Optional'}
              onClick={() =>
                onChange(
                  attendees.map((x) =>
                    x === a ? { ...x, optional: !x.optional } : x,
                  ),
                )
              }
            >
              {a.optional ? 'Optional' : 'Required'}
            </button>
            <button
              type="button"
              aria-label={'Remove ' + a.email}
              onClick={() => onChange(attendees.filter((x) => x !== a))}
            >
              ×
            </button>
          </div>
        ))}
    </div>
  )
}
export function CalendarEditDatetimesField({
  draft,
  onChange,
}: {
  draft: EventDraft
  onChange: (p: Partial<EventDraft>) => void
}) {
  const { allDay, timeZone } = draft,
    local = (s: string) => (allDay ? s : civil(s, timeZone).slice(0, 16))
  const [natural, setNatural] = useState('')
  const [err, setErr] = useState('')
  function parseWhen() {
    if (!natural) {
      setErr('')
      return
    }
    const result = parseEventTime(natural, timeZone)
    if (!result) {
      setErr('Please pick a date and time for your calendar event.')
      return
    }
    onChange(result)
    setNatural('')
    setErr('')
  }
  return (
    <div className="CalendarEditDatetimesField">
      <label>
        When
        <input
          aria-invalid={!!err}
          ref={(el) => el?.setCustomValidity(err)}
          placeholder="tomorrow 2 pm 30 min new york"
          value={natural}
          onChange={(e) => {
            setNatural(e.target.value)
            setErr('')
          }}
          onBlur={parseWhen}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              parseWhen()
            }
          }}
        />
      </label>
      <div className="CalendarEditDatetimesField-range">
        {(['start', 'end'] as const).map((k) => (
          <input
            required
            aria-label={k === 'start' ? 'Start' : 'End'}
            type={allDay ? 'date' : 'datetime-local'}
            key={k}
            value={
              allDay && k === 'end' ? addDays(draft.end, -1) : local(draft[k])
            }
            onChange={(e) => {
              if (!e.target.value) return
              const value = allDay
                ? k === 'end'
                  ? addDays(e.target.value, 1)
                  : e.target.value
                : wallInstant(e.target.value, timeZone)
              const p: Partial<EventDraft> = { [k]: value }
              if (k === 'start') {
                const duration = Math.max(
                  allDay ? 86400000 : 900000,
                  Date.parse(draft.end) - Date.parse(draft.start),
                )
                p.end = new Date(Date.parse(value) + duration).toISOString()
                if (allDay) p.end = p.end.slice(0, 10)
              }
              onChange(p)
            }}
          />
        ))}
      </div>
      <div className="CalendarEditDatetimesField-row">
        <label>
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => {
              const start = allDay ? draft.start : dayOf(draft.start, timeZone),
                end = allDay
                  ? draft.end
                  : dayOf(Date.parse(draft.end) - 1, timeZone)
              onChange(
                e.target.checked
                  ? { allDay: true, start, end: addDays(end, 1) }
                  : {
                      allDay: false,
                      start: wallInstant(start + 'T09:00', timeZone),
                      end: wallInstant(addDays(end, -1) + 'T09:30', timeZone),
                    },
              )
            }}
          />
          All day
        </label>
        <select
          aria-label="Timezone"
          value={timeZone}
          onChange={(e) => {
            const zone = e.target.value
            onChange(
              allDay
                ? { timeZone: zone }
                : {
                    timeZone: zone,
                    start: wallInstant(local(draft.start), zone),
                    end: wallInstant(local(draft.end), zone),
                  },
            )
          }}
        >
          {[
            ...new Set([
              timeZone,
              browserZone,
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
      </div>
      {err && <p role="alert">{err}</p>}
    </div>
  )
}
export function CalendarCreateEventRepeat({
  rule,
  date,
  onDone,
  onCancel,
}: {
  rule?: string
  date: string
  onDone: (rule?: string) => void
  onCancel: () => void
}) {
  const init = ruleParts(rule ?? ''),
    dow = weekdays[new Date(date).getUTCDay()]!
  const [freq, setFreq] = useState(init.FREQ ?? 'WEEKLY'),
    [interval, setInterval] = useState(Number(init.INTERVAL ?? 1)),
    [days, setDays] = useState(init.BYDAY?.split(',') ?? [dow]),
    [ends, setEnds] = useState(
      init.COUNT ? 'count' : init.UNTIL ? 'until' : 'never',
    ),
    [count, setCount] = useState(Number(init.COUNT ?? 13)),
    [until, setUntil] = useState(
      init.UNTIL?.slice(0, 8).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3') ??
        date,
    ),
    [monthly, setMonthly] = useState(init.BYDAY ?? '')
  const submit = () =>
    onDone(
      'RRULE:FREQ=' +
        freq +
        ';INTERVAL=' +
        interval +
        (freq === 'WEEKLY'
          ? ';BYDAY=' + days.join(',')
          : freq === 'MONTHLY' && monthly
            ? ';BYDAY=' + monthly
            : '') +
        (ends === 'count'
          ? ';COUNT=' + count
          : ends === 'until'
            ? ';UNTIL=' + until.replaceAll('-', '')
            : ''),
    )
  return (
    <Popup title="Repeat" onClose={onCancel}>
      <form
        className="CalendarCreateEventRepeat"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <h2>Repeat</h2>
        <label>
          Every
          <input
            type="number"
            value={interval}
            min={1}
            max={999}
            required
            onChange={(e) => setInterval(+e.target.value)}
          />
          <select
            aria-label="Frequency"
            value={freq}
            onChange={(e) => setFreq(e.target.value)}
          >
            {['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].map((f, i) => (
              <option key={f} value={f}>
                {['day', 'week', 'month', 'year'][i]}
              </option>
            ))}
          </select>
        </label>
        {freq === 'WEEKLY' && (
          <div className="Repeat-days" role="group" aria-label="Repeat on">
            {weekdays.map((d) => (
              <button
                type="button"
                key={d}
                aria-pressed={days.includes(d)}
                onClick={() =>
                  setDays(
                    days.includes(d)
                      ? days.filter((v) => v !== d)
                      : [...days, d],
                  )
                }
              >
                {d}
              </button>
            ))}
          </div>
        )}
        {freq === 'MONTHLY' && (
          <label>
            On
            <select
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
            >
              <option value="">Day {+date.slice(-2)}</option>
              <option value={Math.ceil(+date.slice(-2) / 7) + dow}>
                Week {Math.ceil(+date.slice(-2) / 7)} · {dow}
              </option>
              <option value={'-1' + dow}>Last {dow}</option>
            </select>
          </label>
        )}
        <label>
          Ends
          <select value={ends} onChange={(e) => setEnds(e.target.value)}>
            <option value="never">Never</option>
            <option value="until">On</option>
            <option value="count">After</option>
          </select>
        </label>
        {ends === 'until' && (
          <input
            required
            type="date"
            min={date}
            value={until}
            onChange={(e) => setUntil(e.target.value)}
          />
        )}{' '}
        {ends === 'count' && (
          <label>
            <input
              required
              type="number"
              min="1"
              max="999"
              value={count}
              onChange={(e) => setCount(+e.target.value)}
            />{' '}
            times
          </label>
        )}
        <footer>
          <button type="button" onClick={() => onDone(undefined)}>
            Does not repeat
          </button>
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="CalendarCreateEvent-save"
            disabled={freq === 'WEEKLY' && !days.length}
          >
            Done
          </button>
        </footer>
      </form>
    </Popup>
  )
}
function RepeatSelector({
  draft,
  onChange,
  onCustom,
}: {
  draft: EventDraft
  onChange: (rule?: string) => void
  onCustom: () => void
}) {
  const date = draft.allDay ? draft.start : dayOf(draft.start, draft.timeZone),
    day = new Date(date)
  const weekday = format(day, 'UTC', { weekday: 'long' }),
    code = weekdays[day.getUTCDay()]!,
    nth = Math.ceil(day.getUTCDate() / 7)
  const presets = [
    ['', 'Does not repeat'],
    ['RRULE:FREQ=DAILY', 'Daily'],
    ['RRULE:FREQ=WEEKLY;BYDAY=' + code, 'Weekly on ' + weekday],
    [
      'RRULE:FREQ=MONTHLY;BYDAY=' + nth + code,
      'Monthly on the ' +
        ['', 'first', 'second', 'third', 'fourth', 'fifth'][nth] +
        ' ' +
        weekday,
    ],
    ...(new Date(addDays(date, 7)).getUTCMonth() !== day.getUTCMonth()
      ? [
          [
            'RRULE:FREQ=MONTHLY;BYDAY=-1' + code,
            'Monthly on the last ' + weekday,
          ],
        ]
      : []),
    [
      'RRULE:FREQ=YEARLY',
      'Annually on ' + format(day, 'UTC', { month: 'short', day: 'numeric' }),
    ],
    ['RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', 'Every weekday (Mon to Fri)'],
  ]
  return (
    <select
      className="CalendarCreateEvent-repeat-trigger"
      aria-label="Repeat"
      value={draft.recurrence ?? ''}
      onChange={(e) => {
        if (e.target.value === 'custom') onCustom()
        else onChange(e.target.value || undefined)
      }}
    >
      {presets.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
      {draft.recurrence && !presets.some(([v]) => v === draft.recurrence) && (
        <option value={draft.recurrence}>
          Repeats · {ruleParts(draft.recurrence).FREQ?.toLowerCase()}
        </option>
      )}
      <option value="custom">Custom</option>
    </select>
  )
}
function RoomField({
  value,
  onChange,
  provider,
}: {
  value: string
  onChange: (s: string) => void
  provider?: CalendarProvider
}) {
  const id = useId(),
    [rooms, setRooms] = useState<ConferenceRoom[]>([])
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      void provider?.searchRooms?.(value.split(',').at(-1)?.trim() ?? '').then(
        (r) => {
          if (active) setRooms(r)
        },
        () => {
          if (active) setRooms([])
        },
      )
    }, 150)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [value, provider])
  return (
    <label>
      Rooms
      <input
        type="email"
        multiple
        list={id}
        placeholder="Room email address"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={id}>
        {rooms.map((r) => (
          <option key={r.email} value={r.email}>
            {r.name}
            {r.capacity ? ' · Capacity: ' + r.capacity : ''}
          </option>
        ))}
      </datalist>
    </label>
  )
}
export interface EditorProps {
  provider?: CalendarProvider
  guestCalendars?: Record<string, TimeRange[]>
  initial: EventDraft | CalendarEvent
  calendars: Calendar[]
  anchor?: HTMLElement | null
  onSave: (draft: EventDraft) => Promise<void>
  onCancel: () => void
  onDraft?: (draft: EventDraft) => void
}
export function CalendarCreateEvent({
  provider,
  initial,
  calendars,
  anchor,
  onSave,
  onCancel,
  onDraft,
  guestCalendars = {},
}: EditorProps) {
  const [draft, setDraft] = useState<EventDraft>(initial),
    [query, setQuery] = useState(''),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [repeat, setRepeat] = useState(false),
    [discard, setDiscard] = useState(false)
  const initialRooms = initial.attendees
    .filter((a) => a.resource)
    .map((a) => a.email)
    .join(', ')
  const [room, setRoom] = useState(initialRooms)
  const form = useRef<HTMLFormElement>(null)
  const update = (p: Partial<EventDraft>) => {
    const d = { ...draft, ...p }
    setDraft(d)
    onDraft?.(d)
  }
  const cancel = () => {
    if (pending) return
    if (draft !== initial || query || room !== initialRooms) setDiscard(true)
    else onCancel()
  }
  async function save() {
    if (pending) return
    if (!draft.summary.trim()) {
      setError('Please enter a title for your event.')
      return
    }
    if (Date.parse(draft.end) <= Date.parse(draft.start)) {
      setError('Please pick a date and time for your calendar event.')
      return
    }
    if (query.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query.trim())) {
      setError('Please enter a valid email address for each guest.')
      return
    }
    const rooms = room
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const attendees = draft.attendees.filter(
      (a) => !a.resource || rooms.includes(a.email),
    )
    for (const email of rooms)
      if (!attendees.some((a) => a.email === email))
        attendees.push({ email, resource: true, responseStatus: 'needsAction' })
    if (query.trim() && !attendees.some((a) => a.email === query.trim()))
      attendees.push({ email: query.trim(), responseStatus: 'needsAction' })
    setPending(true)
    try {
      await onSave({ ...draft, attendees })
    } catch (e) {
      setError(String(e))
      setPending(false)
    }
  }
  return (
    <Popup
      title={'id' in initial ? 'Edit event' : 'Create Event'}
      anchor={anchor}
      onClose={cancel}
    >
      <form
        ref={form}
        className="CalendarCreateEvent seeYourWeek"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault()
            form.current?.requestSubmit()
          }
        }}
      >
        <div className="CalendarCreateEvent-header">
          <i
            style={{
              background:
                'var(--origin-calendar-color-' +
                (calendars.find((c) => c.id === draft.calendarId)?.color ??
                  'blue') +
                '-swatch)',
            }}
          />
          <input
            className="CalendarCreateEvent-summary"
            autoFocus
            placeholder="Event title"
            aria-label="Event title"
            maxLength={200}
            value={draft.summary}
            onChange={(e) => update({ summary: e.target.value })}
          />
        </div>
        <div className="CalendarCreateEvent-MainContent CalendarCreateEvent-Form">
          <CreateEventAttendeesField
            busy={Object.keys(guestCalendars).filter((id) =>
              guestCalendars[id]!.some((r) =>
                overlaps(
                  r,
                  draft.allDay
                    ? {
                        start: wallInstant(draft.start, draft.timeZone),
                        end: wallInstant(draft.end, draft.timeZone),
                      }
                    : draft,
                ),
              ),
            )}
            attendees={draft.attendees}
            onChange={(attendees) => update({ attendees })}
            query={query}
            setQuery={setQuery}
          />
          <CalendarEditDatetimesField draft={draft} onChange={update} />
          {!draft.recurringEventId && (
            <RepeatSelector
              draft={draft}
              onChange={(recurrence) => update({ recurrence })}
              onCustom={() => setRepeat(true)}
            />
          )}
          <label>
            Conference
            <select
              value={draft.conference?.kind ?? ''}
              onChange={(e) =>
                update({
                  conference: e.target.value
                    ? { kind: e.target.value as 'Meet' | 'Zoom' }
                    : undefined,
                })
              }
            >
              <option value="">Add a meeting link</option>
              <option>Meet</option>
              <option>Zoom</option>
              {draft.conference?.kind === 'Video' && <option>Video</option>}
            </select>
          </label>
          <label>
            Where
            <input
              placeholder="Enter a location"
              value={draft.location ?? ''}
              onChange={(e) => update({ location: e.target.value })}
            />
          </label>
          <RoomField provider={provider} value={room} onChange={setRoom} />
          <div className="CalendarCreateEvent-description-wrapper">
            <span>About</span>
            <DescriptionEditor
              initial={initial.description}
              onChange={(description) => update({ description })}
            />
          </div>
          <label>
            Calendar
            <select
              disabled={'id' in initial}
              value={draft.calendarId}
              onChange={(e) => update({ calendarId: e.target.value })}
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
          <label>
            Notifications
            <select
              value={draft.reminderMinutes ?? ''}
              onChange={(e) =>
                update({
                  reminderMinutes:
                    e.target.value === '' ? undefined : +e.target.value,
                })
              }
            >
              <option value="">Calendar default</option>
              {[
                ...new Set([
                  0,
                  5,
                  10,
                  15,
                  30,
                  60,
                  ...(draft.reminderMinutes !== undefined
                    ? [draft.reminderMinutes]
                    : []),
                ]),
              ].map((m) => (
                <option key={m} value={m}>
                  {m} minutes before
                </option>
              ))}
            </select>
          </label>
          <label>
            Visibility
            <select
              value={draft.visibility ?? 'default'}
              onChange={(e) =>
                update({
                  visibility: e.target.value as EventDraft['visibility'],
                })
              }
            >
              {['default', 'public', 'private', 'confidential'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {error && <p role="alert">{error}</p>}
        </div>
        <footer className="CalendarCreateEvent-footer">
          <button className="CalendarCreateEvent-save" disabled={pending}>
            Save
          </button>
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        </footer>
      </form>
      {repeat && (
        <CalendarCreateEventRepeat
          rule={draft.recurrence}
          date={draft.allDay ? draft.start : dayOf(draft.start, draft.timeZone)}
          onCancel={() => setRepeat(false)}
          onDone={(recurrence) => {
            update({ recurrence })
            setRepeat(false)
          }}
        />
      )}
      {discard && (
        <Popup title="Discard changes?" onClose={() => setDiscard(false)}>
          <div className="Dialog">
            <h2>Discard changes?</h2>
            <p>Your changes will not be saved.</p>
            <footer>
              <button onClick={() => setDiscard(false)}>Cancel</button>
              <button onClick={onCancel}>Discard</button>
            </footer>
          </div>
        </Popup>
      )}
    </Popup>
  )
}
