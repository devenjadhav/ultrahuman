import { useEffect, useState } from 'react'
import type { Attachment } from '@ultrahuman/core'
import type { Invite, RSVP } from './Cards'

function displayDate(value: string, zone?: string) {
  const parts = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(
    value,
  )
  if (!parts) return value
  const [, y, m, d, h, min, sec, z] = parts
  // Floating and TZID values represent the organizer's wall clock.
  const instant = new Date(
    y +
      '-' +
      m +
      '-' +
      d +
      'T' +
      (h ?? '00') +
      ':' +
      (min ?? '00') +
      ':' +
      (sec ?? '00') +
      'Z',
  )
  if (!Number.isFinite(+instant)) return value
  const format = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(h ? ({ hour: 'numeric', minute: '2-digit' } as const) : {}),
    timeZone: z ? undefined : 'UTC',
    timeZoneName: z ? 'short' : undefined,
  })
  return format.format(instant) + (zone ? ' ' + zone : '')
}
// RFC 5545 folded content lines. Use the first event from an invitation.
export function parseInvite(ics: string, own: string[]): Invite | undefined {
  const lines = ics.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  let event = false,
    nested = 0
  const fields = new Map<string, { value: string; params: string }[]>()
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT' && !event) {
      event = true
      continue
    }
    if (!event) continue
    if (line === 'END:VEVENT') break
    if (line.startsWith('BEGIN:')) {
      nested++
      continue
    }
    if (line.startsWith('END:')) {
      nested--
      continue
    }
    if (nested) continue
    const match = /^([\w-]+)((?:;(?:[^:"\n]|"[^"]*")*)?):(.*)$/.exec(line)
    if (!match) continue
    const key = match[1]!.toUpperCase(),
      value = match[3]!.replace(/\\([nN,;\\])/g, (_, c: string) =>
        c.toLowerCase() === 'n' ? '\n' : c,
      )
    fields.set(key, [...(fields.get(key) ?? []), { params: match[2]!, value }])
  }
  const field = (key: string) => fields.get(key)?.[0]
  const parameter = (params: string, name: string) =>
    new RegExp(';' + name + '=(?:"([^"]*)"|([^;]+))', 'i')
      .exec(params)
      ?.slice(1)
      .find(Boolean)
  const start = field('DTSTART'),
    end = field('DTEND')
  if (!event || !start) return
  const attendees = fields.get('ATTENDEE') ?? []
  const me = attendees.find((a) =>
    own.includes(a.value.replace(/^mailto:/i, '').toLowerCase()),
  )
  const responses: Record<string, RSVP> = {
    ACCEPTED: 'Yes',
    TENTATIVE: 'Maybe',
    DECLINED: 'No',
  }
  function format(item: { params: string; value: string }) {
    return displayDate(item.value, parameter(item.params, 'TZID'))
  }
  return {
    subject: field('SUMMARY')?.value || 'Calendar invitation',
    when:
      format(start) +
      (end && end.value !== start.value ? ' – ' + format(end) : ''),
    where: field('LOCATION')?.value,
    videoUrl: field('CONFERENCE')?.value ?? field('X-GOOGLE-CONFERENCE')?.value,
    about: field('DESCRIPTION')?.value,
    who: attendees.map(
      (a) => parameter(a.params, 'CN') || a.value.replace(/^mailto:/i, ''),
    ),
    status:
      field('STATUS')?.value === 'CANCELLED'
        ? 'Event has been canceled'
        : undefined,
    response: me
      ? responses[parameter(me.params, 'PARTSTAT') ?? '']
      : undefined,
  }
}
export function useCalendarAttachment(
  files: Attachment[],
  own: string[],
  enabled: boolean,
) {
  const file = enabled
    ? files.find(
        (f) =>
          f.mimeType.split(';')[0] === 'text/calendar' ||
          /\.ics$/i.test(f.filename),
      )
    : undefined
  const [ics, setIcs] = useState<{ url: string; text: string }>()
  useEffect(() => {
    if (!file?.url || file.size > 1024 * 1024) return
    const ac = new AbortController(),
      url = file.url
    async function read() {
      const r = await fetch(url, { signal: ac.signal })
      if (!r.ok || Number(r.headers.get('content-length')) > 1024 * 1024) return
      const text = await r.text()
      if (!ac.signal.aborted && text.length <= 1024 * 1024)
        setIcs({ url, text })
    }
    void read().catch(() => {})
    return () => ac.abort()
  }, [file?.url, file?.size])
  return ics && ics.url === file?.url ? parseInvite(ics.text, own) : undefined
}
