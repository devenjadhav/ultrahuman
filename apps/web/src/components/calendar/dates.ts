import type { CalendarEvent, TimeRange } from './types'
export const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
export const DAY = 86400000
const formats = new Map<string, Intl.DateTimeFormat>()
export function format(
  value: string | number | Date,
  zone: string,
  options: Intl.DateTimeFormatOptions,
) {
  const key = zone + JSON.stringify(options)
  let formatter = formats.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: zone })
    formats.set(key, formatter)
  }
  return formatter.format(new Date(value))
}
export function civil(value: number | string | Date, zone: string) {
  const time = new Date(value)
  const date = format(time, zone, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const [month, day, year] = date.split('/')
  return (
    year +
    '-' +
    month +
    '-' +
    day +
    'T' +
    format(time, zone, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
  )
}
export const dayOf = (value: number | string | Date, zone: string) =>
  civil(value, zone).slice(0, 10)
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10)
export function wallInstant(local: string, zone: string) {
  const value = Date.parse(
    (local.length === 10 ? local + 'T00:00:00' : local) + 'Z',
  )
  const milliseconds = new Date(value).getUTCMilliseconds()
  const wall = value - milliseconds
  const offsets = [-DAY, 0, DAY].map((delta) => {
    const probe = wall + delta
    return Date.parse(civil(probe, zone) + 'Z') - probe
  })
  const candidates = offsets
    .map((offset) => wall - offset)
    .sort((a, b) => a - b)
  const match = candidates.find(
    (t) => Date.parse(civil(t, zone) + 'Z') === wall,
  )
  return new Date(
    (match ??
      candidates.find((t) => Date.parse(civil(t, zone) + 'Z') > wall)!) +
      milliseconds,
  ).toISOString()
}
export const atMinute = (day: string, minute: number, zone: string) =>
  wallInstant(
    new Date(Date.parse(day) + minute * 60000).toISOString().slice(0, 19),
    zone,
  )
export function weekDays(date: string, start = 0) {
  const first = addDays(date, -((new Date(date).getUTCDay() - start + 7) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(first, i))
}
export function rangeFor(days: string[], zone: string): TimeRange {
  return {
    start: wallInstant(days[0]!, zone),
    end: wallInstant(addDays(days.at(-1)!, 1), zone),
  }
}
export const instantRange = (e: CalendarEvent, zone = e.timeZone): TimeRange =>
  e.allDay
    ? { start: wallInstant(e.start, zone), end: wallInstant(e.end, zone) }
    : e
export const overlaps = (a: TimeRange, b: TimeRange) =>
  Date.parse(a.start) < Date.parse(b.end) &&
  Date.parse(a.end) > Date.parse(b.start)
export const clock = (value: string, zone: string) =>
  format(value, zone, { hour: 'numeric', minute: '2-digit' })
export function when(e: CalendarEvent, zone: string) {
  const opts: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }
  if (e.allDay)
    return (
      format(e.start, 'UTC', opts) +
      (addDays(e.end, -1) > e.start
        ? ' – ' + format(addDays(e.end, -1), 'UTC', opts)
        : '') +
      ' (all day)'
    )
  const repeatDate = dayOf(e.start, zone) !== dayOf(e.end, zone)
  return (
    format(e.start, zone, opts) +
    ' at ' +
    clock(e.start, zone) +
    ' – ' +
    (repeatDate ? format(e.end, zone, opts) + ' ' : '') +
    clock(e.end, zone) +
    ' ' +
    zoneName(e.end, zone)
  )
}
export const zoneName = (value: string, zone: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' })
    .formatToParts(new Date(value))
    .find((x) => x.type === 'timeZoneName')!.value
