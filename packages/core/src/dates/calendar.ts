export type Instant = Date | number
export interface DateSettings {
  timeZone?: string
  locale?: string
  weekStartsOn?: number
  defaults?: {
    morningHour?: number
    morningMinute?: number
    eveningHour?: number
    cutoffHour?: number
  }
}
const formatters = new Map<string, Intl.DateTimeFormat>()
// A UTC carrier allows ordinary calendar arithmetic on wall-clock fields.
export function civil(instant: Instant, zone?: string): Date {
  const key = zone ?? ''
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    formatters.set(key, formatter)
  }
  const p = Object.fromEntries(
    formatter
      .formatToParts(instant)
      .map((part) => [part.type, Number(part.value)]),
  )
  return new Date(
    Date.UTC(
      p.year!,
      p.month! - 1,
      p.day!,
      p.hour!,
      p.minute!,
      p.second!,
      new Date(instant).getUTCMilliseconds(),
    ),
  )
}
export const DAY = 86400000
export function resolveWall(
  wall: Date,
  zone?: string,
  after = -Infinity,
): Date {
  // Try both offsets bordering the date. Prefer the earlier future instant in a fold.
  const candidates = [-DAY, 0, DAY]
    .map((delta) => {
      const probe = +wall + delta
      return new Date(+wall - (+civil(probe, zone) - probe))
    })
    .sort((a, b) => +a - +b)
  const matches = candidates.filter((d) => +civil(d, zone) === +wall)
  return (
    matches.find((d) => +d > after) ??
    matches[0] ??
    candidates.find((d) => +civil(d, zone) > +wall)!
  )
}
