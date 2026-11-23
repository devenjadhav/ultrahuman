import type { MockEvent, MockStamp } from './calendar.ts'

const day = 86400000
const weekday = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const epoch = (s: MockStamp) => Date.parse(s.dateTime ?? s.date ?? '')

/** Expand the recurrence patterns offered by the calendar editor on the series' local clock. */
export function instances(
  master: MockEvent,
  min: number,
  max: number,
): MockEvent[] {
  const lines = Array.isArray(master.recurrence) ? master.recurrence : []
  const line = lines.find(
    (value): value is string =>
      typeof value === 'string' && value.startsWith('RRULE:'),
  )
  if (!line) return []
  const rule: Record<string, string> = Object.fromEntries(
    line
      .slice(6)
      .toUpperCase()
      .split(';')
      .map((p) => p.split('=')),
  )
  const start = epoch(master.start),
    duration = epoch(master.end) - start
  const zone = master.start.timeZone
  const format =
    zone && zone !== 'UTC'
      ? new Intl.DateTimeFormat('en-CA', {
          timeZone: zone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hourCycle: 'h23',
        })
      : undefined
  function wallTime(at: number) {
    if (!format) return at
    const parts = Object.fromEntries(
      format.formatToParts(at).map((p) => [p.type, Number(p.value)]),
    )
    return Date.UTC(
      parts.year!,
      parts.month! - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      at % 1000,
    )
  }
  const base = new Date(wallTime(start))
  const limit = Math.min(
    Number.isFinite(max) ? max : start + 366 * day,
    start + 36600 * day,
  )
  const interval = Math.max(1, Number(rule.INTERVAL) || 1)
  const days = rule.BYDAY?.split(',')
  const firstWeekday = weekday.indexOf(rule.WKST ?? 'MO')
  const result: MockEvent[] = []
  let count = 0
  for (let clock = +base; clock < limit + day; clock += day) {
    const date = new Date(clock),
      elapsed = (clock - Number(base)) / day
    const months =
      (date.getUTCFullYear() - base.getUTCFullYear()) * 12 +
      date.getUTCMonth() -
      base.getUTCMonth()
    const dow = date.getUTCDay(),
      dom = date.getUTCDate()
    const lastDay = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate()
    if (
      days &&
      !days.some((code) => {
        const nth = Number(code.slice(0, -2))
        return (
          code.endsWith(weekday[dow]!) &&
          (!nth ||
            nth === Math.ceil(dom / 7) ||
            nth === -Math.ceil((lastDay - dom + 1) / 7))
        )
      })
    )
      continue
    let matches = false
    switch (rule.FREQ) {
      case 'DAILY':
        matches = elapsed % interval === 0
        break
      case 'WEEKLY':
        matches =
          Math.floor(
            (elapsed + ((base.getUTCDay() - firstWeekday + 7) % 7)) / 7,
          ) %
            interval ===
            0 &&
          (!!days || dow === base.getUTCDay())
        break
      case 'MONTHLY':
        matches =
          months % interval === 0 &&
          (!!days || dom === Number(rule.BYMONTHDAY ?? base.getUTCDate()))
        break
      case 'YEARLY':
        matches = months % (12 * interval) === 0 && dom === base.getUTCDate()
        break
      default:
        return []
    }
    if (!matches) continue
    let at = clock
    if (format) {
      at = clock - (wallTime(clock) - clock)
      at += clock - wallTime(at)
    }
    const iso = new Date(at).toISOString()
    if (
      rule.UNTIL &&
      (rule.UNTIL.length === 8 ? date.toISOString().slice(0, 10) : iso)
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '') > rule.UNTIL
    )
      break
    if (++count > Number(rule.COUNT ?? Infinity)) break
    if (at >= max || at + duration <= min) continue
    const stamp = (t: number): MockStamp =>
      master.start.date
        ? { date: new Date(t).toISOString().slice(0, 10) }
        : { dateTime: new Date(t).toISOString(), timeZone: zone }
    result.push({
      ...master,
      id: master.id + '_' + at,
      start: stamp(at),
      end: stamp(at + duration),
      recurringEventId: master.id,
      originalStartTime: stamp(at),
      recurrence: undefined,
    })
  }
  return result
}
