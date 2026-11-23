import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import {
  addDays,
  atMinute,
  civil,
  clock,
  dayOf,
  format,
  instantRange,
  overlaps,
  rangeFor,
  zoneName,
} from './dates'
import { dayLayout } from './layout'
import {
  responseOf,
  type CalendarEvent,
  type Calendar,
  type TimeRange,
} from './types'
export const minuteOf = (value: string | Date, zone: string) => {
  const t = civil(value, zone)
  return +t.slice(11, 13) * 60 + +t.slice(14, 16)
}
interface Props {
  todayRequest?: number
  guestCalendars?: Record<string, TimeRange[]>
  suggestions?: TimeRange[]
  onChoose?: (s: TimeRange) => void
  days: string[]
  calendars: Calendar[]
  events: CalendarEvent[]
  now: Date
  zone: string
  secondary?: string
  dayView: boolean
  blocked: boolean
  onSettings: () => void
  onCreate: (range: TimeRange, allDay: boolean, anchor: HTMLElement) => void
  onOpen: (event: CalendarEvent, anchor: HTMLElement) => void
  onMove: (event: CalendarEvent, range: TimeRange) => void
}
interface Drag {
  x: number
  y: number
  startDay: string
  minute: number
  allDay: boolean
  event?: CalendarEvent
  resize: boolean
  anchor: HTMLElement
  moved: boolean
}
function blockStyle(
  e: CalendarEvent,
  cal: Calendar | undefined,
  past: boolean,
  preview: boolean,
): CSSProperties {
  const status = responseOf(e),
    color = e.color ?? cal?.color ?? 'blue',
    state =
      status === 'needsAction' || status === 'declined'
        ? 'unaccepted'
        : 'accepted'
  const token = (part: string, kind = state) =>
    'var(--origin-calendar-color-' +
    color +
    '-' +
    part +
    '-' +
    kind +
    (preview ? '-create' : '') +
    (past ? '-past' : '') +
    ')'
  return {
    color: token('text'),
    backgroundColor: token('fill'),
    borderColor: token('border', status === 'tentative' ? 'unaccepted' : state),
    borderStyle: status === 'tentative' ? 'dashed' : 'solid',
    textDecoration: status === 'declined' ? 'line-through' : undefined,
  }
}
function allDayPositions(events: CalendarEvent[], days: string[]) {
  const ends: number[] = []
  return events
    .filter((e) => e.allDay)
    .sort(
      (a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end),
    )
    .flatMap((event) => {
      const indices = days
        .map((d, i) => (d >= event.start && d < event.end ? i : -1))
        .filter((i) => i >= 0)
      if (!indices.length) return []
      const first = indices[0]!,
        last = indices.at(-1)!
      let row = ends.findIndex((end) => end < first)
      if (row < 0) row = ends.length
      ends[row] = last
      return [{ event, first, last, row }]
    })
}
export function SYWCalendar({
  days,
  calendars,
  events,
  zone,
  secondary,
  now,
  dayView,
  blocked,
  todayRequest,
  guestCalendars = {},
  suggestions,
  onChoose,
  onSettings,
  onCreate,
  onOpen,
  onMove,
}: Props) {
  const scroll = useRef<HTMLDivElement>(null),
    drag = useRef<Drag>(),
    root = useRef<HTMLDivElement>(null),
    suppressClick = useRef(false)
  const [hover, setHover] = useState<number>(),
    [ghost, setGhost] = useState<CalendarEvent>()
  const [expanded, setExpanded] = useState<string>()
  const guestIds = Object.keys(guestCalendars)
  const today = dayOf(now, zone),
    current = minuteOf(now, zone),
    columns = days.length
  const rendered = ghost
    ? [
        ...events.filter(
          (e) =>
            !drag.current?.event ||
            e.id !== drag.current.event.id ||
            e.calendarId !== drag.current.event.calendarId,
        ),
        ghost,
      ]
    : events
  const all = allDayPositions(rendered, days)
  const rows = all.reduce((max, a) => Math.max(max, a.row + 1), 0)
  useLayoutEffect(() => {
    const el = scroll.current
    if (el)
      el.scrollTop =
        dayView && days[0] === today
          ? Math.max(0, (current * 44) / 60 - el.clientHeight / 2)
          : 6.5 * 44 + 2 + 24 * Math.min(rows, 2.5)
  }, [dayView, days[0]])
  useLayoutEffect(() => {
    const el = scroll.current
    if (!el) return
    const measure = () =>
      root.current?.style.setProperty(
        '--grid-scroll-width',
        el.offsetWidth - el.clientWidth + 'px',
      )
    measure()
    const obs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : undefined
    obs?.observe(el)
    return () => obs?.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (todayRequest && days.includes(today) && scroll.current)
      scroll.current.scrollTop = Math.max(
        0,
        (current * 44) / 60 - scroll.current.clientHeight / 2,
      )
  }, [todayRequest])
  function locationAt(e: PointerEvent, allDay: boolean) {
    const ref = root.current?.querySelector<HTMLElement>(
      allDay
        ? '.SYWWeekdayHeader-all-day-events'
        : '.SYWCalendar-weekday-body-container',
    )
    if (!ref) return
    const rect = ref.getBoundingClientRect()
    return {
      day: days[
        Math.min(
          columns - 1,
          Math.max(
            0,
            Math.floor(((e.clientX - rect.left) / rect.width) * columns),
          ),
        )
      ]!,
      minute: Math.min(
        1425,
        Math.max(0, Math.round((e.clientY - rect.top) / 11) * 15),
      ),
    }
  }
  function start(e: PointerEvent, allDay: boolean) {
    if (blocked || suggestions || e.button !== 0) return
    const point = locationAt(e, allDay)
    if (!point) return
    const target = e.target as HTMLElement,
      block = target.closest<HTMLElement>('[data-eventid]')
    const event = block
      ? events.find(
          (ev) =>
            ev.id === block.dataset.eventid &&
            ev.calendarId === block.dataset.calendarid,
        )
      : undefined
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      startDay: point.day,
      minute: point.minute,
      allDay,
      event,
      resize: target.classList.contains('CalendarEventBlockDragArea'),
      anchor: block ?? target,
      moved: false,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function rangeAt(d: Drag, day: string, minute: number): TimeRange {
    const deltaDays = (Date.parse(day) - Date.parse(d.startDay)) / 86400000
    if (d.allDay)
      return d.event
        ? {
            start: addDays(d.event.start, deltaDays),
            end: addDays(d.event.end, deltaDays),
          }
        : {
            start: day < d.startDay ? day : d.startDay,
            end: addDays(day > d.startDay ? day : d.startDay, 1),
          }
    const point = atMinute(day, minute, zone),
      origin = atMinute(d.startDay, d.minute, zone)
    if (!d.event)
      return {
        start: origin,
        end: new Date(
          Date.parse(origin) +
            (d.moved
              ? Math.max(15 * 60000, Date.parse(point) - Date.parse(origin))
              : 30 * 60000),
        ).toISOString(),
      }
    const diff = Date.parse(point) - Date.parse(origin)
    return {
      start: d.resize
        ? d.event.start
        : new Date(Date.parse(d.event.start) + diff).toISOString(),
      end: new Date(
        Math.max(
          Date.parse(d.event.start) + (d.resize ? 900000 : diff),
          Date.parse(d.event.end) + diff,
        ),
      ).toISOString(),
    }
  }
  function canDrag(e?: CalendarEvent) {
    return (
      !e ||
      (e.canEdit !== false &&
        calendars.some((c) => c.id === e.calendarId && c.writable))
    )
  }
  function move(e: PointerEvent, allDay: boolean) {
    const point = locationAt(e, allDay),
      d = drag.current
    if (!point || blocked || suggestions) return
    if (!d) {
      if (!allDay) setHover(point.minute)
      return
    }
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return
    d.moved = true
    setHover(undefined)
    if (!canDrag(d.event)) return
    if (!allDay && scroll.current) {
      const rect = scroll.current.getBoundingClientRect()
      if (e.clientY < rect.top + 20) scroll.current.scrollTop -= 11
      else if (e.clientY > rect.bottom - 20) scroll.current.scrollTop += 11
    }
    const range = rangeAt(d, point.day, point.minute)
    setGhost({
      ...d.event,
      calendarId: d.event?.calendarId ?? calendars[0]?.id ?? 'primary',
      summary: d.event?.summary ?? '(No title)',
      timeZone: zone,
      attendees: d.event?.attendees ?? [],
      ...range,
      allDay,
      id: '__drag',
    })
  }
  function finish(e: PointerEvent, allDay: boolean) {
    const d = drag.current,
      point = locationAt(e, allDay)
    if (!point || !d) return
    const range = rangeAt(d, point.day, point.minute)
    drag.current = undefined
    setGhost(undefined)
    setHover(undefined)
    suppressClick.current = true
    setTimeout(() => {
      suppressClick.current = false
    }, 0)
    if (d.event) {
      if (!d.moved) onOpen(d.event, d.anchor)
      else if (canDrag(d.event)) onMove(d.event, range)
    } else onCreate(range, allDay, d.anchor)
  }
  function reset() {
    drag.current = undefined
    setGhost(undefined)
    setHover(undefined)
  }
  const bindings = (allDay: boolean) => ({
    onPointerDown: (e: PointerEvent) => start(e, allDay),
    onPointerMove: (e: PointerEvent) => move(e, allDay),
    onPointerUp: (e: PointerEvent) => finish(e, allDay),
    onPointerCancel: reset,
    onLostPointerCapture: () => {
      if (drag.current) reset()
    },
    onPointerLeave: () => setHover(undefined),
  })
  function block(e: CalendarEvent, style: CSSProperties, h = 23) {
    const duration = (Date.parse(e.end) - Date.parse(e.start)) / 60000
    const past = Date.parse(instantRange(e, zone).end) < +now,
      short = !e.allDay && duration < 60,
      preview = e.id === '__draft' || e.id === '__drag'
    const status = responseOf(e),
      variant = preview
        ? 'focused'
        : status === 'tentative'
          ? 'dashed'
          : status === 'needsAction' || status === 'declined'
            ? 'bordered'
            : 'filled'
    return (
      <button
        type="button"
        key={e.calendarId + '/' + e.id}
        data-eventid={e.id}
        data-calendarid={e.calendarId}
        className={
          'CalendarEventBlock ' +
          variant +
          ' ' +
          (dayView ? 'seeYourDay' : 'seeYourWeek') +
          (past ? ' past' : '') +
          (preview ? ' cce' : '') +
          (short ? ' sub60Min' : '') +
          (duration < 30 ? ' sub30Min' : duration === 30 ? ' exactly30Min' : '')
        }
        style={{
          ...blockStyle(
            e,
            calendars.find((c) => c.id === e.calendarId),
            past,
            blocked && !preview,
          ),
          ...style,
        }}
        aria-label={e.summary || '(No title)'}
        onClick={(ev) => {
          if (!suppressClick.current && !blocked && !suggestions && !preview)
            onOpen(e, ev.currentTarget)
        }}
      >
        <span
          className="textClip"
          style={
            {
              '--lines': Math.max(1, Math.round((h - 8) / 16)),
            } as CSSProperties
          }
        >
          {e.summary || '(No title)'}
          {!e.allDay && (
            <span className={'time ' + (duration >= 45 ? 'timeNewLine' : '')}>
              {' '}
              {clock(e.start, zone).split(' ')[0]} –{' '}
              {clock(e.end, zone).split(' ')[0]}
            </span>
          )}
        </span>
        {!e.allDay && canDrag(e) && (
          <span className="CalendarEventBlockDragArea" />
        )}
      </button>
    )
  }
  const abbrev = (d: string) =>
    format(d, 'UTC', { weekday: 'short' }).replace('Thu', 'Thur')
  return (
    <div
      ref={root}
      className={
        'SYWCalendar' +
        (dayView ? ' dayView' : '') +
        (secondary
          ? ' withAdditionalTimezones' +
            (minuteOf(atMinute(days[0]!, 720, zone), secondary) % 60
              ? ' withMinuteOffset'
              : '')
          : '')
      }
      onKeyDown={(e) => {
        if (e.key === 'Escape' && drag.current) {
          e.stopPropagation()
          reset()
        }
      }}
    >
      <div className="SYWCalendar-headers">
        <div className="SYWCalendar-timezones">
          {[secondary, zone]
            .filter((z): z is string => !!z)
            .map((z, i) => (
              <button
                key={i}
                onClick={onSettings}
                aria-label="Timezone settings"
              >
                {zoneName(atMinute(days[0]!, 720, zone), z)}
              </button>
            ))}
        </div>
        <div className="SYWCalendar-head-content">
          {!dayView && (
            <div className="SYWCalendar-weekday-header-container">
              {days.map((d) => (
                <div key={d} className="SYWWeekdayHeader">
                  <span
                    className={
                      'SYWWeekdayHeader-day-title' +
                      (d === today ? ' today' : '')
                    }
                  >
                    {abbrev(d)} {+d.slice(-2)}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div
            className="SYWWeekdayHeader-all-day-events"
            style={{
              height: rows >= 3 ? 66 : rows === 2 ? 54 : 30,
              gridTemplateColumns: 'repeat(' + columns + ',1fr)',
            }}
            {...bindings(true)}
          >
            {all.map((a) =>
              block(a.event, {
                gridColumn: a.first + 1 + ' / ' + (a.last + 2),
                gridRow: a.row + 1,
              }),
            )}
          </div>
        </div>
      </div>
      <div className="SYWCalendar-bodies" ref={scroll}>
        <div className="SYWTimeAxis">
          {Array.from({ length: 96 }, (_, i) => {
            const m = i * 15
            return (
              <div
                className={
                  'SYWTimeAxis-time-block' + (hover === m ? ' addEvent' : '')
                }
                key={m}
              >
                {m !== 0 &&
                  (m % 60 === 0 || m === hover) &&
                  [secondary, zone]
                    .filter((z): z is string => !!z)
                    .map((z, j) => {
                      const value =
                        z === zone
                          ? m
                          : minuteOf(atMinute(days[0]!, m, zone), z)
                      return (
                        <span key={j}>
                          {(Math.floor(value / 60) % 12 || 12) +
                            (value % 60 ? ':' + (value % 60) : '') +
                            ' ' +
                            (value >= 720 ? 'pm' : 'am')}
                        </span>
                      )
                    })}
              </div>
            )
          })}
        </div>
        <div
          className="SYWCalendar-weekday-body-container"
          {...bindings(false)}
        >
          {days.map((day) => {
            const range = rangeFor([day], zone)
            const timed = rendered
              .filter((e) => !e.allDay && overlaps(e, range))
              .map((event) => {
                const start =
                    Date.parse(event.start) < Date.parse(range.start)
                      ? 0
                      : minuteOf(event.start, zone),
                  end =
                    Date.parse(event.end) >= Date.parse(range.end)
                      ? 1440
                      : minuteOf(event.end, zone)
                return { event, start, end: Math.max(start + 15, end) }
              })
            return (
              <div
                key={day}
                className={
                  'SYWCalendarDay' +
                  (suggestions ? ' findTimeMode' : '') +
                  (suggestions && [0, 6].includes(new Date(day).getUTCDay())
                    ? ' weekend'
                    : '')
                }
                data-day={day}
              >
                <div
                  className="SYWCalendarDay-events"
                  onMouseLeave={() => setExpanded(undefined)}
                >
                  <div
                    className="SYWCalendarDay-attendee-calendar"
                    style={{
                      flex:
                        guestIds.length > 1 && expanded
                          ? 1
                          : Math.max(1, guestIds.length),
                    }}
                    onMouseEnter={() => setExpanded(undefined)}
                  >
                    {dayLayout(
                      timed.filter((i) => i.event.id !== '__draft'),
                    ).map(({ item, top, left, width, height }) =>
                      block(
                        item.event,
                        {
                          position: 'absolute',
                          top,
                          height,
                          left: left + '%',
                          width: 'calc(' + width + '% - 2px)',
                        },
                        height,
                      ),
                    )}
                  </div>
                  {guestIds.map((email, index) => (
                    <div
                      key={email}
                      className="SYWCalendarDay-attendee-calendar"
                      style={{ flex: expanded === email ? guestIds.length : 1 }}
                      onMouseEnter={() => setExpanded(email)}
                    >
                      {guestCalendars[email]!.filter((s) =>
                        overlaps(s, range),
                      ).map((s, i) => {
                        const start =
                          Date.parse(s.start) < Date.parse(range.start)
                            ? 0
                            : minuteOf(s.start, zone)
                        const end =
                          Date.parse(s.end) >= Date.parse(range.end)
                            ? 1440
                            : minuteOf(s.end, zone)
                        return (
                          <span
                            key={i}
                            className="Calendar-guest-busy"
                            title={email + ' · Busy'}
                            aria-label={email + ' · Busy'}
                            style={{
                              top: Math.round((start * 44) / 60),
                              height: Math.max(
                                11,
                                Math.floor(((end - start) * 44) / 60) - 1,
                              ),
                              background:
                                'var(--origin-calendar-color-' +
                                ['pink', 'blue', 'orchid', 'sienna'][
                                  index % 4
                                ] +
                                '-fill-accepted-create)',
                            }}
                          >
                            {guestIds.length < 2 || email === expanded
                              ? 'Busy'
                              : ''}
                          </span>
                        )
                      })}
                    </div>
                  ))}
                  {timed
                    .filter((i) => i.event.id === '__draft')
                    .map((i) =>
                      block(i.event, {
                        position: 'absolute',
                        top: Math.round((i.start * 44) / 60),
                        height: Math.max(
                          11,
                          Math.floor(((i.end - i.start) * 44) / 60) - 1,
                        ),
                        width: 'calc(100% - 2px)',
                      }),
                    )}
                </div>
                {suggestions
                  ?.filter((s) => dayOf(s.start, zone) === day)
                  .map((s) => (
                    <button
                      type="button"
                      key={s.start}
                      className="SYW-find-time"
                      style={{
                        top: (minuteOf(s.start, zone) * 44) / 60,
                        height:
                          ((Date.parse(s.end) - Date.parse(s.start)) * 44) /
                            3600000 -
                          1,
                      }}
                      onClick={() => onChoose?.(s)}
                    >
                      {clock(s.start, zone)} – {clock(s.end, zone)}
                    </button>
                  ))}
                {day === today && (
                  <div
                    className="SYWCalendarDay-time-marker"
                    style={{ top: (current * 44) / 60 - 1 }}
                  >
                    <i />
                  </div>
                )}
              </div>
            )
          })}
          {hover !== undefined && !blocked && !drag.current && (
            <div
              className="SYWAddEventIndicator"
              style={{ top: (hover * 44) / 60 - 1.5 }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
