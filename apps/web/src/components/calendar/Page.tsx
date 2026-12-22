import { calendarSwatch } from './colors'
import { ActionMenu, QueuedMessage } from '@ultrahuman/ui'
import { hues } from './colors'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  addDays,
  atMinute,
  browserZone,
  dayOf,
  format,
  rangeFor,
  weekDays,
} from './dates'
import {
  CalendarController,
  useCalendarController,
  type CreateMode,
} from './controller'
import { CalendarCreateEvent } from './Editor'
import { useGuestCalendars } from './guest-calendars'
import { EventDetails } from './Details'
import {
  MeetWith,
  RecurringAvailability,
  ShareAvailability,
  type RecurringSettings,
  type ShareAvailabilityProps,
} from './availability'
import { SYWCalendar, minuteOf } from './Grid'
import { Chevron, Icon } from './CalendarGlyph'
import { Popup } from './popup'
import {
  responseOf,
  type Calendar,
  type CalendarEvent,
  type CalendarProvider,
  type EventDraft,
  type TimeRange,
} from './types'
import './calendar.css'
type Settings = {
  weekStart: 0 | 1
  weekends: boolean
  declined: boolean
  secondary: string
  colors: Record<string, string>
  hidden: string[]
  bookings: RecurringSettings[]
}
const defaults: Settings = {
  weekStart: 0,
  weekends: true,
  declined: false,
  secondary: '',
  colors: {},
  hidden: [],
  bookings: [],
}
function loadSettings(key: string): Settings {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(key) ?? '{}') }
  } catch {
    return defaults
  }
}
type CalendarData = { events: CalendarEvent[]; calendars: Calendar[] }
/** Last loaded weeks, so leaving the calendar and coming back never blanks it. */
const loaded = new WeakMap<CalendarProvider, Map<string, CalendarData>>()
function remember(provider: CalendarProvider, key: string, data: CalendarData) {
  const weeks = loaded.get(provider) ?? new Map<string, CalendarData>()
  loaded.set(provider, weeks)
  weeks.delete(key)
  weeks.set(key, data)
  if (weeks.size > 12) weeks.delete(weeks.keys().next().value!)
}
function useCalendarData(
  provider: CalendarProvider,
  start: string,
  end: string,
) {
  const key = start + '/' + end
  const initial = () => {
    const last = loaded.get(provider)?.get(key)
    return last
      ? { ...last, loading: false }
      : { events: [], calendars: [], loading: true }
  }
  const [data, set] = useState<
    CalendarData & { error?: string; loading: boolean }
  >(initial)
  useEffect(() => {
    let generation = 0
    const refresh = () => {
      const g = ++generation
      Promise.all([
        provider.listCalendars(),
        provider.listEvents({ start, end }),
      ]).then(
        ([calendars, events]) => {
          if (g !== generation) return
          remember(provider, key, { events, calendars })
          set({ events, calendars, loading: false })
        },
        (e) => {
          if (g === generation)
            set((p) => ({ ...p, error: String(e), loading: false }))
        },
      )
    }
    set(initial())
    refresh()
    const off = provider.subscribe(refresh)
    window.addEventListener('focus', provider.invalidate)
    window.addEventListener('online', provider.invalidate)
    return () => {
      generation++
      off()
      window.removeEventListener('focus', provider.invalidate)
      window.removeEventListener('online', provider.invalidate)
    }
  }, [provider, start, end])
  return data
}
function monthTitle(days: string[], dayView: boolean) {
  const a = days[0]!,
    b = days.at(-1)!
  if (dayView)
    return format(a, 'UTC', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  if (a.slice(0, 7) === b.slice(0, 7))
    return format(a, 'UTC', { month: 'long', year: 'numeric' })
  return (
    format(a, 'UTC', {
      month: 'short',
      ...(a.slice(0, 4) !== b.slice(0, 4) ? { year: 'numeric' } : {}),
    }) +
    ' – ' +
    format(b, 'UTC', { month: 'short', year: 'numeric' })
  )
}
function MiniMonth({
  date,
  weekStart,
  today,
  onPick,
}: {
  date: string
  today: string
  weekStart: number
  onPick: (s: string) => void
}) {
  const [month, setMonth] = useState(date.slice(0, 7) + '-01')
  useEffect(() => setMonth(date.slice(0, 7) + '-01'), [date])
  const move = (n: number) => {
    const d = new Date(month)
    d.setUTCMonth(d.getUTCMonth() + n)
    setMonth(d.toISOString().slice(0, 10))
  }
  const start = weekDays(month, weekStart)[0]!,
    monthEnd = new Date(month)
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1)
  monthEnd.setUTCDate(0)
  const count =
    Math.ceil(((+monthEnd - Date.parse(start)) / 86400000 + 1) / 7) * 7
  return (
    <section className="Calendar-month-view">
      <header>
        <b>{format(month, 'UTC', { month: 'long', year: 'numeric' })}</b>
        <button aria-label="Previous month" onClick={() => move(-1)}>
          <Chevron />
        </button>
        <button aria-label="Next month" onClick={() => move(1)}>
          <Chevron right />
        </button>
      </header>
      <div>
        {weekDays(start, weekStart).map((d) => (
          <span key={d}>{format(d, 'UTC', { weekday: 'narrow' })}</span>
        ))}
        {Array.from({ length: count }, (_, i) => addDays(start, i)).map((d) => (
          <button
            type="button"
            key={d}
            aria-label={d}
            aria-current={d === today ? 'date' : undefined}
            aria-pressed={d === date}
            className={d.slice(0, 7) !== month.slice(0, 7) ? 'outside' : ''}
            onClick={() => onPick(d)}
          >
            {+d.slice(-2)}
          </button>
        ))}
      </div>
    </section>
  )
}
export interface CalendarPageProps {
  /** Off until a booking service can publish the pages and give them a link. */
  bookingPages?: boolean
  provider: CalendarProvider
  controller?: CalendarController
  onClose?: () => void
  /** Used by instant event entry points from a selected message or text. */
  instantDraft?: Partial<EventDraft>
  onRequestAI?: () => void
  onInsert?: ShareAvailabilityProps['onInsert']
  dayBackground?: ReactNode
}
export function SeeYourWeekPage({
  provider,
  controller: supplied,
  onClose,
  instantDraft,
  onRequestAI,
  onInsert,
  dayBackground,
  bookingPages = false,
}: CalendarPageProps) {
  const { controller, date, view, create, todayRequest } =
      useCalendarController(supplied),
    zone = controller.zone
  const [now, setNow] = useState(controller.now)
  useEffect(() => {
    const t = setInterval(() => setNow(controller.now()), 30000)
    return () => clearInterval(t)
  }, [controller])
  const today = dayOf(now, zone),
    storeKey = 'ultrahuman.calendar.' + provider.email
  const [settings, setSettings] = useState(() => loadSettings(storeKey))
  const change = (patch: Partial<Settings>) =>
    setSettings((s) => ({ ...s, ...patch }))
  useEffect(() => {
    localStorage.setItem(storeKey, JSON.stringify(settings))
  }, [settings, storeKey])
  const days = useMemo(
    () =>
      view === 'day'
        ? [date]
        : weekDays(date, settings.weekStart).filter(
            (d) =>
              settings.weekends || ![6, 0].includes(new Date(d).getUTCDay()),
          ),
    [date, settings.weekStart, settings.weekends, view],
  )
  const range = rangeFor(days, zone),
    data = useCalendarData(provider, range.start, range.end)
  const calendars = data.calendars.map((c) =>
    settings.colors[c.id] ? { ...c, color: settings.colors[c.id]! } : c,
  )
  const [palette, setPalette] = useState<Calendar>()
  const [menu, setMenu] = useState(false),
    [tool, setTool] = useState<
      'settings' | 'share' | 'booking' | 'ai' | 'jump' | undefined
    >(),
    [booking, setBooking] = useState<number>()
  const [editing, setEditing] = useState<EventDraft | CalendarEvent>(),
    [draft, setDraft] = useState<EventDraft>(),
    [selected, setSelected] = useState<CalendarEvent>(),
    [anchor, setAnchor] = useState<HTMLElement | null>(null),
    [notice, setNotice] = useState('')
  const [find, setFind] = useState<{ slots: TimeRange[]; guest: string }>()
  const page = useRef<HTMLDivElement>(null)
  const [jump, setJump] = useState(date)
  const [showSidebar, setShowSidebar] = useState(false)
  useEffect(() => {
    setSelected(undefined)
    setMenu(false)
  }, [date, view])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(t)
  }, [notice])
  const startEdit = (
    event: EventDraft | CalendarEvent,
    el: HTMLElement | null,
  ) => {
    setSelected(undefined)
    setAnchor(el)
    setEditing(event)
    setDraft(event)
    setFind(undefined)
    setTool(undefined)
    setMenu(false)
  }
  const writable =
    calendars.find((c) => c.primary && c.writable) ??
    calendars.find((c) => c.writable)
  const newDraft = (
    r: TimeRange,
    allDay: boolean,
    el: HTMLElement | null,
    extra: Partial<EventDraft> = {},
  ) => {
    if (!writable) {
      setNotice('You do not have permission to edit this event.')
      return
    }
    startEdit(
      {
        calendarId: writable.id,
        summary: '',
        attendees: [],
        timeZone: zone,
        allDay,
        ...r,
        ...extra,
      },
      el,
    )
  }
  function openCreate(mode: CreateMode) {
    if (mode === 'ai') {
      setMenu(false)
      if (onRequestAI) onRequestAI()
      else setTool('ai')
      return
    }
    const start = atMinute(
      date,
      mode === 'instant'
        ? minuteOf(now, zone)
        : 30 * (Math.floor(minuteOf(now, zone) / 30) + 1),
      zone,
    )
    newDraft(
      { start, end: new Date(Date.parse(start) + 1800000).toISOString() },
      false,
      null,
      mode === 'instant' ? instantDraft : {},
    )
  }
  useEffect(() => {
    if (create && !data.loading) {
      if (!editing) openCreate(create)
      controller.closeCreate()
    }
  }, [create, data.loading, controller])
  const closeEditor = () => {
    setEditing(undefined)
    setDraft(undefined)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        editing ||
        selected ||
        tool ||
        document.querySelector('.SYWPopup') ||
        e.isComposing
      )
        return
      const t = e.target as HTMLElement
      if (t?.matches('input,textarea,select,[contenteditable=true]')) return
      if (e.altKey || e.metaKey || e.ctrlKey) {
        if (
          (e.metaKey || e.ctrlKey) &&
          e.shiftKey &&
          e.key.toLowerCase() === 'a'
        ) {
          e.preventDefault()
          setTool('share')
        }
        return
      }
      const k = e.key.toLowerCase()
      if (menu && k === 'escape') setMenu(false)
      else if (['j', 'n', 'arrowright', '=', '+'].includes(k)) controller.next()
      else if (['k', 'p', 'arrowleft', '-', '_'].includes(k)) controller.prev()
      else if (k === 't' || (k === ' ' && t.tagName !== 'BUTTON'))
        controller.today()
      else if (k === 'b') controller.openCreate()
      else if (k === '2') controller.setView('week')
      else if (k === '0') controller.setView('day')
      else if (k === '1' || k === 'escape') onClose?.()
      else if (k === 'm') {
        setShowSidebar(true)
        page.current
          ?.querySelector<HTMLInputElement>('[aria-label="Meet with"]')
          ?.focus()
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [controller, selected, editing, tool, menu, onClose])
  const [inserted, setInserted] = useState('')
  const settingsContent = (
    <div className="CalendarSettings Dialog">
      <h2>Calendar</h2>
      <h3>Options</h3>
      {(
        [
          ['Start week on Monday', 'weekStart'],
          ['Show weekends', 'weekends'],
          ['Show declined events', 'declined'],
        ] as const
      ).map(([label, key]) => (
        <label key={key}>
          <input
            type="checkbox"
            checked={!!settings[key]}
            onChange={(e) =>
              change(
                key === 'weekStart'
                  ? { weekStart: e.target.checked ? 1 : 0 }
                  : { [key]: e.target.checked },
              )
            }
          />
          {label}
        </label>
      ))}
      <label>
        Secondary timezone
        <select
          value={settings.secondary}
          onChange={(e) => change({ secondary: e.target.value })}
        >
          <option value="">Off</option>
          {[
            'UTC',
            'America/New_York',
            'America/Los_Angeles',
            'Europe/Berlin',
            'Asia/Kolkata',
            'Asia/Tokyo',
          ].map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </label>
      <footer>
        <button onClick={() => setTool(undefined)}>Done</button>
      </footer>
    </div>
  )
  const guests = useGuestCalendars(
    provider,
    draft?.attendees
      .filter((a) => !a.self && a.email !== provider.email)
      .map((a) => a.email) ?? [],
    range,
  )
  const dayView = view === 'day'
  const events = data.events.filter(
    (e) =>
      !settings.hidden.includes(e.calendarId) &&
      (settings.declined || responseOf(e) !== 'declined') &&
      !(
        editing &&
        'id' in editing &&
        editing.id === e.id &&
        editing.calendarId === e.calendarId
      ),
  )
  if (draft) events.push({ ...draft, id: '__draft' })
  const detail =
    selected &&
    (data.events.find(
      (e) => e.id === selected.id && e.calendarId === selected.calendarId,
    ) ??
      selected)
  const cal = calendars.find((c) => c.id === detail?.calendarId)
  const share = () => {
    setMenu(false)
    setTool('share')
  }
  return (
    <div
      className={
        'SeeYourWeekPage CalendarSurface' + (dayView ? ' showingDay' : '')
      }
      ref={page}
    >
      {dayView && (
        <div className="Calendar-day-background">{dayBackground}</div>
      )}
      <div
        className={
          'SeeYourWeekPage-calendar-container ' +
          (dayView ? 'SidebarCalendar' : 'SYWCreateEventPage')
        }
      >
        <div className="SeeYourWeekPage-calendar-content">
          <section className="SeeYourWeekTopBar-container">
            <div className="SeeYourWeekTopBar-heading">
              <button
                className="SeeYourWeekTopBar-origin-button todayHoverTrigger"
                onClick={controller.today}
              >
                Today
              </button>
              <span className="SeeYourWeekTopBar-navigation">
                <button
                  aria-label={'View previous ' + view}
                  onClick={controller.prev}
                >
                  <Chevron />
                </button>
                <button
                  aria-label={'View next ' + view}
                  onClick={controller.next}
                >
                  <Chevron right />
                </button>
              </span>
              <h2 className="SeeYourWeekTopBar-date">
                {monthTitle(days, dayView)}
              </h2>
              <div className="CreateEventHoverTrigger">
                <button
                  className="SeeYourWeekTopBar-origin-button"
                  disabled={!writable}
                  onClick={() => controller.openCreate()}
                >
                  <Icon name="plus" />
                  Create
                </button>
                <ActionMenu
                  label="Calendar options"
                  trigger="•••"
                  open={menu}
                  onOpenChange={setMenu}
                  layer="see-your-week-tethered"
                  actions={[
                    {
                      label: 'Jump to Date',
                      run: () => {
                        setJump(date)
                        setTool('jump')
                      },
                    },
                    {
                      label: dayView ? 'Open Week' : 'Open Day',
                      run: () => controller.toggleView(),
                    },
                    {
                      label:
                        (settings.weekends ? 'Hide' : 'Show') + ' Weekends',
                      keepOpen: true,
                      run: () => change({ weekends: !settings.weekends }),
                    },
                    {
                      label:
                        (settings.declined ? 'Hide' : 'Show') +
                        ' Declined Events',
                      keepOpen: true,
                      run: () => change({ declined: !settings.declined }),
                    },
                    {
                      label: 'Create Instant Event',
                      run: () => controller.openCreate('instant'),
                    },
                    {
                      label: 'Create Event with AI',
                      run: () => controller.openCreate('ai'),
                    },
                    { label: 'Share Availability', run: share },
                    {
                      label: 'Calendar settings',
                      run: () => setTool('settings'),
                    },
                    {
                      label: 'Calendars',
                      run: () => setShowSidebar(!showSidebar),
                    },
                  ]}
                />
              </div>
            </div>
          </section>
          <SYWCalendar
            {...{ days, events, now, zone, dayView, todayRequest }}
            calendars={calendars}
            secondary={settings.secondary}
            blocked={!!editing || !!selected || !!tool}
            guestCalendars={guests}
            suggestions={find?.slots}
            onChoose={(r) => {
              if (find)
                newDraft(r, false, null, {
                  summary:
                    provider.email.split('@')[0] +
                    ' / ' +
                    find.guest.split('@')[0],
                  attendees: [
                    { email: find.guest, responseStatus: 'needsAction' },
                  ],
                })
            }}
            onSettings={() => setTool('settings')}
            onCreate={newDraft}
            onOpen={(e, el) => {
              setAnchor(el)
              setSelected(e)
            }}
            onMove={(e, r) => {
              void provider.updateEvent(e, r).then(
                () => setNotice('Event updated.'),
                (error) => setNotice(String(error)),
              )
            }}
          />
          {data.loading && (
            <div className="Calendar-feedback" role="status">
              Loading events…
            </div>
          )}
          {data.error && (
            <div className="Calendar-feedback" role="alert">
              {data.error} <button onClick={provider.invalidate}>Retry</button>
            </div>
          )}
        </div>
        <aside
          className={
            'SeeYourWeekPage-sidebar' + (showSidebar ? ' expanded' : '')
          }
        >
          <div className="SeeYourWeekPage-sidebar-content">
            <button
              className="Calendar-hide-sidebar"
              onClick={() => setShowSidebar(false)}
            >
              Close
            </button>
            <MiniMonth
              date={date}
              today={today}
              weekStart={settings.weekStart}
              onPick={controller.goToDate}
            />
            <MeetWith
              key={date + String(!!editing)}
              onSuggestions={setFind}
              provider={provider}
              date={date}
              zone={zone}
              now={now}
              onPick={(s, email) =>
                newDraft(s, false, null, {
                  summary:
                    provider.email.split('@')[0] + ' / ' + email.split('@')[0],
                  attendees: [{ email, responseStatus: 'needsAction' }],
                })
              }
            />
            {bookingPages && (
              <section>
                <header className="CalendarAccountList-header">
                  <Icon name="link" />
                  <h2>Booking Pages</h2>
                  <button
                    aria-label="Add booking page"
                    onClick={() => {
                      setBooking(undefined)
                      setTool('booking')
                    }}
                  >
                    <Icon name="plus" />
                  </button>
                </header>
                {settings.bookings.map((b, i) => (
                  <button
                    className="CalendarRow"
                    key={i}
                    onClick={() => {
                      setBooking(i)
                      setTool('booking')
                    }}
                  >
                    {b.title}
                  </button>
                ))}
              </section>
            )}
            <section>
              <header className="CalendarAccountList-header">
                <Icon name="calendar" />
                <h2>Calendars</h2>
              </header>
              <details open>
                <summary>{provider.email}</summary>
                {calendars.map((c) => (
                  <div className="CalendarRow" key={c.id}>
                    <label>
                      <input
                        type="checkbox"
                        style={{
                          accentColor: calendarSwatch(c.color),
                        }}
                        checked={!settings.hidden.includes(c.id)}
                        onChange={() =>
                          change({
                            hidden: settings.hidden.includes(c.id)
                              ? settings.hidden.filter((id) => id !== c.id)
                              : [...settings.hidden, c.id],
                          })
                        }
                      />
                      {c.name}
                    </label>
                    <button
                      className="CalendarRow-menu-button"
                      aria-label={'Change color of ' + c.name}
                      onClick={() => setPalette(c)}
                    >
                      •••
                    </button>
                  </div>
                ))}
              </details>
            </section>
          </div>
          <div className="SeeYourWeekPage-sidebar-footer">
            <button onClick={share}>Share Availability</button>
            <button
              aria-label="Calendar settings"
              onClick={() => setTool('settings')}
            >
              <Icon name="settings" />
            </button>
          </div>
        </aside>
      </div>
      {palette && (
        <Popup title="Calendar color" onClose={() => setPalette(undefined)}>
          <div className="Dialog">
            <h2>{palette.name}</h2>
            <div className="CalendarColorPicker">
              {hues.map((hue) => (
                <button
                  key={hue}
                  aria-label={hue}
                  aria-pressed={palette.color === hue}
                  style={{
                    backgroundColor: calendarSwatch(hue),
                  }}
                  onClick={() => {
                    change({
                      colors: { ...settings.colors, [palette.id]: hue },
                    })
                    setPalette(undefined)
                  }}
                />
              ))}
            </div>
          </div>
        </Popup>
      )}
      {detail && cal && (
        <EventDetails
          event={detail}
          calendar={cal}
          provider={provider}
          zone={zone}
          anchor={anchor}
          onClose={() => setSelected(undefined)}
          onEdit={(e) => startEdit(e, anchor)}
        />
      )}
      {editing && (
        <CalendarCreateEvent
          provider={provider}
          guestCalendars={guests}
          initial={editing}
          calendars={calendars}
          anchor={anchor}
          onCancel={closeEditor}
          onDraft={setDraft}
          onSave={async (d) => {
            if ('id' in editing) {
              const changes = Object.fromEntries(
                Object.entries(d).filter(
                  ([k, v]) =>
                    JSON.stringify(v) !==
                    JSON.stringify(editing[k as keyof CalendarEvent]),
                ),
              )
              await provider.updateEvent(editing, changes)
            } else await provider.createEvent(d)
            setNotice('id' in editing ? 'Event updated.' : 'Event scheduled.')
            closeEditor()
          }}
        />
      )}
      {tool && (
        <Popup
          title={
            tool === 'jump'
              ? 'Jump to Date'
              : tool === 'settings'
                ? 'Calendar settings'
                : tool === 'booking'
                  ? 'Booking page'
                  : tool === 'share'
                    ? 'Share Availability'
                    : 'Create Event with AI'
          }
          onClose={() => setTool(undefined)}
        >
          {tool === 'jump' ? (
            <form
              className="Dialog"
              onSubmit={(e) => {
                e.preventDefault()
                controller.goToDate(jump)
                setTool(undefined)
              }}
            >
              <h2>Jump to Date</h2>
              <input
                type="date"
                aria-label="Jump to Date"
                required
                autoFocus
                value={jump}
                onChange={(e) => setJump(e.target.value)}
              />
              <footer>
                <button type="button" onClick={() => setTool(undefined)}>
                  Cancel
                </button>
                <button>Go</button>
              </footer>
            </form>
          ) : tool === 'settings' ? (
            settingsContent
          ) : tool === 'share' ? (
            <ShareAvailability
              provider={provider}
              timeZone={zone}
              date={date}
              now={now}
              onCancel={() => setTool(undefined)}
              onInsert={(html, text, block) => {
                if (onInsert) onInsert(html, text, block)
                else setInserted(text)
                setTool(undefined)
              }}
            />
          ) : tool === 'booking' ? (
            <RecurringAvailability
              calendars={calendars}
              initial={
                booking === undefined ? undefined : settings.bookings[booking]
              }
              onCancel={() => setTool(undefined)}
              onSave={(s) => {
                change({
                  bookings:
                    booking === undefined
                      ? [...settings.bookings, s]
                      : settings.bookings.map((b, i) =>
                          i === booking ? s : b,
                        ),
                })
                setTool(undefined)
              }}
            />
          ) : (
            <div className="Dialog">
              <h2>Create Event with AI</h2>
              <p>Select a message to use its details when creating an event.</p>
              <footer>
                <button onClick={() => setTool(undefined)}>Cancel</button>
                <button onClick={() => openCreate('create')}>
                  Create Empty Event
                </button>
              </footer>
            </div>
          )}
        </Popup>
      )}
      {inserted && (
        <Popup title="Insert free times" onClose={() => setInserted('')}>
          <div className="Dialog">
            <h2>Insert free times</h2>
            <textarea readOnly value={inserted} />
            <footer>
              <button onClick={() => setInserted('')}>Done</button>
            </footer>
          </div>
        </Popup>
      )}
      {notice && (
        <QueuedMessage duration={0} onClose={() => setNotice('')}>
          {notice}
        </QueuedMessage>
      )}
    </div>
  )
}
