import { addDays, browserZone, wallInstant } from './dates'
import type { Attendee, EventDraft, RSVP } from './types'
export interface ParsedInvite {
  method: string
  event: Omit<EventDraft, 'start' | 'end'> & { start?: string; end?: string }
  changed: boolean
  files: { title: string; url: string }[]
}
interface Field {
  value: string
  params: Record<string, string>
}
const outlookZones: Record<string, string> = {
  'Eastern Standard Time': 'America/New_York',
  'Pacific Standard Time': 'America/Los_Angeles',
  'Central Standard Time': 'America/Chicago',
  'Mountain Standard Time': 'America/Denver',
  'GMT Standard Time': 'Europe/London',
  'W. Europe Standard Time': 'Europe/Berlin',
  'India Standard Time': 'Asia/Kolkata',
}
const states: Record<string, RSVP> = {
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  TENTATIVE: 'tentative',
}
function parseStamp(field: Field, zone: string) {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/i.exec(
    field.value,
  )
  if (!m) throw Error('Invalid invitation date.')
  const date = m[1] + '-' + m[2] + '-' + m[3]
  if (!m[4]) return date
  const tz = field.params.TZID ?? zone
  return wallInstant(
    date + 'T' + m[4] + ':' + m[5] + ':' + (m[6] ?? '00'),
    m[7] ? 'UTC' : (outlookZones[tz] ?? tz),
  )
}
export function parseCalendarInvite(
  ics: string,
  email = '',
  zone = browserZone,
): ParsedInvite {
  const lines = ics.replace(/\r?\n[ \t]/g, '').split(/\r?\n/),
    fields = new Map<string, Field[]>()
  let method = 'PUBLISH',
    inside = false,
    depth = 0
  for (const line of lines) {
    if (!inside && /^METHOD:/i.test(line))
      method = line.slice(7).trim().toUpperCase()
    if (line.toUpperCase() === 'BEGIN:VEVENT') {
      inside = true
      continue
    }
    if (!inside) continue
    if (line.toUpperCase() === 'END:VEVENT') break
    if (/^BEGIN:/i.test(line)) {
      depth++
      continue
    }
    if (/^END:/i.test(line)) {
      depth--
      continue
    }
    if (depth) continue
    const m = /^([\w-]+)((?:;(?:[^:"\n]|"[^"]*")*)?):(.*)$/.exec(line)
    if (!m) continue
    const params: Record<string, string> = {}
    for (const p of m[2]!.matchAll(/;([\w-]+)=(?:"([^"]*)"|([^;]+))/g))
      params[p[1]!.toUpperCase()] = p[2] ?? p[3]!
    const key = m[1]!.toUpperCase(),
      value = m[3]!.replace(/\\([nN,;\\])/g, (_, c: string) =>
        c.toLowerCase() === 'n' ? '\n' : c,
      )
    fields.set(key, [...(fields.get(key) ?? []), { value, params }])
  }
  const get = (key: string) => fields.get(key)?.[0],
    val = (key: string) => get(key)?.value
  const from = get('DTSTART')
  if (val('STATUS') === 'CANCELLED') method = 'CANCEL'
  if ((!from && !['CANCEL', 'REPLY'].includes(method)) || !val('UID'))
    throw Error('Calendar invitation is missing a start date or UID.')
  const start = from ? parseStamp(from, zone) : undefined,
    allDay = start?.length === 10
  const tz = from?.params.TZID ?? (from?.value.endsWith('Z') ? 'UTC' : zone)
  const duration = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(
    val('DURATION') ?? '',
  )
  const seconds = duration
    ? Number(duration[1] ?? 0) * 86400 +
      Number(duration[2] ?? 0) * 3600 +
      Number(duration[3] ?? 0) * 60 +
      Number(duration[4] ?? 0)
    : 0
  const end = !start
    ? undefined
    : get('DTEND')
      ? parseStamp(get('DTEND')!, zone)
      : allDay
        ? addDays(start, seconds / 86400 || 1)
        : new Date(Date.parse(start) + seconds * 1000).toISOString()
  const organizer = val('ORGANIZER')?.replace(/^mailto:/i, '')
  const attendees: Attendee[] = (fields.get('ATTENDEE') ?? []).map((f) => {
    const address = f.value.replace(/^mailto:/i, '')
    return {
      email: address,
      self: address.toLowerCase() === email.toLowerCase(),
      displayName: f.params.CN,
      organizer: address === organizer,
      optional: f.params.ROLE === 'OPT-PARTICIPANT',
      resource: f.params.CUTYPE === 'RESOURCE',
      responseStatus: states[f.params.PARTSTAT ?? ''] ?? 'needsAction',
    }
  })
  const url =
    val('CONFERENCE') ??
    val('X-GOOGLE-CONFERENCE') ??
    val('X-MICROSOFT-SKYPETEAMSMEETINGURL')
  return {
    method,
    changed: Number(val('SEQUENCE')) > 0,
    files: (fields.get('ATTACH') ?? []).map((f) => ({
      title: f.params.FILENAME ?? 'Attachment',
      url: f.value,
    })),
    event: {
      iCalUID: val('UID'),
      calendarId: 'primary',
      start,
      end,
      allDay,
      timeZone: outlookZones[tz] ?? tz,
      summary: val('SUMMARY') ?? '',
      location: val('LOCATION'),
      description: val('DESCRIPTION'),
      recurrence: val('RRULE') && 'RRULE:' + val('RRULE'),
      attendees,
      organizer,
      originalStart:
        get('RECURRENCE-ID') && parseStamp(get('RECURRENCE-ID')!, zone),
      conference: url
        ? {
            kind: url.includes('meet.google')
              ? 'Meet'
              : url.includes('zoom.')
                ? 'Zoom'
                : 'Video',
            url,
          }
        : undefined,
    },
  }
}
