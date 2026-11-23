import { parseNaturalDate } from '@ultrahuman/core/dates'
const namedZones: Record<string, string> = {
  'new york': 'America/New_York',
  'los angeles': 'America/Los_Angeles',
  'san francisco': 'America/Los_Angeles',
  chicago: 'America/Chicago',
  london: 'Europe/London',
  berlin: 'Europe/Berlin',
  tokyo: 'Asia/Tokyo',
  kolkata: 'Asia/Kolkata',
  utc: 'UTC',
}
/** The event field accepts a core date expression followed by duration and location. */
export function parseEventTime(
  input: string,
  timeZone: string,
  now = new Date(),
) {
  let expression = input.trim()
  const zoneName = Object.keys(namedZones).find((key) =>
    expression.toLowerCase().endsWith(' ' + key),
  )
  if (zoneName) {
    timeZone = namedZones[zoneName]!
    expression = expression.slice(0, -zoneName.length).trim()
  }
  const match = /\s+(\d+)\s*(min(?:ute)?s?|m|hours?|hrs?|h)$/i.exec(expression)
  const duration = match
    ? Number(match[1]) * (match[2]!.toLowerCase().startsWith('h') ? 60 : 1)
    : 30
  if (duration <= 0 || duration > 1440) return null
  if (match) expression = expression.slice(0, match.index)
  const parsed = parseNaturalDate(expression, { now, timeZone })
  if (!parsed) return null
  return {
    timeZone,
    allDay: false,
    start: parsed.date.toISOString(),
    end: new Date(+parsed.date + duration * 60000).toISOString(),
  }
}
