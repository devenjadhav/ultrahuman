import {
  addDays,
  atMinute,
  civil,
  DAY,
  dayOf,
  instantRange,
  overlaps,
} from './dates'
import type { CalendarEvent, TimeRange } from './types'
export const weekdays = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
export function ruleParts(rule: string) {
  return Object.fromEntries(
    rule
      .replace(/^RRULE:/i, '')
      .toUpperCase()
      .split(';')
      .map((x) => x.split('=')),
  ) as Record<string, string | undefined>
}
export function expandEvent(
  event: CalendarEvent,
  range: TimeRange,
): CalendarEvent[] {
  if (!event.recurrence)
    return overlaps(instantRange(event), range) ? [event] : []
  const rule = ruleParts(event.recurrence),
    zone = event.timeZone
  const local = event.allDay ? event.start : civil(event.start, zone)
  const first = local.slice(0, 10),
    minute = Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16))
  const base = new Date(first),
    duration = Date.parse(event.end) - Date.parse(event.start)
  const step = Math.max(1, Number(rule.INTERVAL) || 1),
    days = rule.BYDAY?.split(',')
  const weekStart = weekdays.indexOf(rule.WKST ?? 'MO')
  const result: CalendarEvent[] = []
  let count = 0
  const lastDay = dayOf(range.end, zone)
  for (let day = first; day <= lastDay; day = addDays(day, 1)) {
    const d = new Date(day),
      diff = (+d - +base) / DAY,
      weekday = weekdays[d.getUTCDay()]!
    const months =
      (d.getUTCFullYear() - base.getUTCFullYear()) * 12 +
      d.getUTCMonth() -
      base.getUTCMonth()
    const sameWeekday = days?.some((code) => {
      if (!code.endsWith(weekday)) return false
      const nth = Number(code.slice(0, -2))
      const last = new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
      ).getUTCDate()
      return (
        !nth ||
        nth === Math.ceil(d.getUTCDate() / 7) ||
        nth === -Math.ceil((last - d.getUTCDate() + 1) / 7)
      )
    })
    if (days && !sameWeekday) continue
    let match = false
    switch (rule.FREQ) {
      case 'DAILY':
        match = diff % step === 0
        break
      case 'WEEKLY':
        match =
          Math.floor((diff + ((base.getUTCDay() - weekStart + 7) % 7)) / 7) %
            step ===
            0 &&
          (!!days || d.getUTCDay() === base.getUTCDay())
        break
      case 'MONTHLY':
        match =
          months % step === 0 &&
          (!!days ||
            d.getUTCDate() === Number(rule.BYMONTHDAY ?? base.getUTCDate()))
        break
      case 'YEARLY':
        match =
          months % (12 * step) === 0 && d.getUTCDate() === base.getUTCDate()
        break
      default:
        return []
    }
    if (!match) continue
    const start = event.allDay ? day : atMinute(day, minute, zone)
    const until = rule.UNTIL
    if (
      until &&
      (until.length === 8
        ? day.replaceAll('-', '')
        : start.replace(/[-:]/g, '').replace(/\.\d{3}/, '')) > until
    )
      break
    if (++count > Number(rule.COUNT ?? Infinity)) break
    const end = event.allDay
      ? addDays(day, duration / DAY)
      : new Date(Date.parse(start) + duration).toISOString()
    const instance = {
      ...event,
      id: event.id + '@' + start,
      originalStart: start,
      recurringEventId: event.id,
      start,
      end,
      recurrence: undefined,
    }
    if (overlaps(instantRange(instance), range)) result.push(instance)
  }
  return result
}
