import { useEffect, useMemo, useRef, useState } from 'react'
import { browserZone, when } from './dates'
import { parseCalendarInvite, type ParsedInvite } from './ics'
import type { CalendarEvent, CalendarProvider, RSVP } from './types'
export const safeUrl = (url?: string) =>
  url && /^https?:\/\//i.test(url) ? url : undefined
export const answers = {
  accepted: 'Yes',
  tentative: 'Maybe',
  declined: 'No',
} as const
export function RSVPButtons({
  value,
  onChange,
  disabled = false,
  prefix = 'CalendarInvite',
}: {
  value?: RSVP
  onChange: (status: RSVP) => void
  disabled?: boolean
  prefix?: string
}) {
  return (
    <span
      className={prefix + '-rsvp-options'}
      onKeyDown={(e) => {
        const direction = ['ArrowRight', 'ArrowDown'].includes(e.key)
          ? 1
          : ['ArrowLeft', 'ArrowUp'].includes(e.key)
            ? -1
            : 0
        if (!direction) return
        const buttons = [...e.currentTarget.querySelectorAll('button')]
        e.preventDefault()
        buttons[
          (buttons.indexOf(document.activeElement as HTMLButtonElement) +
            direction +
            3) %
            3
        ]?.focus()
      }}
    >
      {(Object.entries(answers) as [RSVP, string][]).map(([status, label]) => (
        <button
          type="button"
          key={status}
          className={
            prefix + '-rsvpButton' + (status === value ? ' isSelected' : '')
          }
          data-responsestatus={status}
          aria-pressed={value === status}
          disabled={disabled}
          onClick={() => onChange(status)}
        >
          {label}
        </button>
      ))}
    </span>
  )
}
const assets = import.meta.glob('./assets/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>
export type CalendarInviteProps = {
  provider: CalendarProvider
  timeZone?: string
  onRespond?: (e: CalendarEvent) => void
} & ({ ics: string; invite?: never } | { invite: ParsedInvite; ics?: never })
export function CalendarInvite(props: CalendarInviteProps) {
  const parsed = useMemo(() => {
    try {
      return (
        props.invite ??
        parseCalendarInvite(props.ics!, props.provider.email, props.timeZone)
      )
    } catch {
      return null
    }
  }, [props.ics, props.invite, props.provider, props.timeZone])
  if (!parsed)
    return <div role="alert">Unable to read calendar invitation.</div>
  return (
    <InviteCard
      key={[
        parsed.event.iCalUID,
        parsed.event.start,
        props.provider.email,
      ].join('/')}
      {...props}
      parsed={parsed}
    />
  )
}
function InviteCard({
  parsed,
  provider,
  timeZone = browserZone,
  onRespond,
}: CalendarInviteProps & { parsed: ParsedInvite }) {
  const { event, method } = parsed
  const [saved, setSaved] = useState<CalendarEvent>(),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [more, setMore] = useState(false)
  const scheduled =
    event.start && event.end
      ? { ...event, start: event.start, end: event.end }
      : undefined
  const lock = useRef(false)
  useEffect(() => {
    let active = true,
      generation = 0
    const read = () => {
      const g = ++generation
      void provider.findInvite(event.iCalUID!, event.originalStart).then(
        (e) => {
          if (active && g === generation) setSaved(e)
        },
        () => {},
      )
    }
    read()
    const off = provider.subscribe(read)
    return () => {
      active = false
      off()
    }
  }, [provider, event.iCalUID, event.originalStart])
  const me = (saved ?? event).attendees.find(
    (a) => a.self || a.email.toLowerCase() === provider.email.toLowerCase(),
  )
  async function act(status?: RSVP) {
    if (lock.current) return
    lock.current = true
    setPending(true)
    setError('')
    try {
      if (navigator.onLine === false)
        throw Error('Please go online to respond to this invitation.')
      let e =
        saved ??
        (await provider.findInvite(event.iCalUID!, event.originalStart))
      if (status && !e)
        throw Error('This invitation has not synced to your calendar yet.')
      if (status) e = await provider.rsvp(e!, status)
      else if (!e && scheduled) e = await provider.createEvent(scheduled)
      if (!e) throw Error('Calendar invitation is missing a start date.')
      setSaved(e)
      onRespond?.(e)
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e))
    } finally {
      lock.current = false
      setPending(false)
    }
  }
  const photo =
    /\b(beach|birthday|coffee|dinner|drinks|exercise|flight|hike|breakfast|lunch|party|tea|call|meeting|1on1)\b/i
      .exec(event.summary + ' ' + (event.description ?? ''))?.[1]
      ?.toLowerCase() ?? 'default'
  const responder = event.attendees[0]
  const status =
    method === 'CANCEL'
      ? 'Event has been canceled'
      : method === 'REPLY' && responder
        ? (responder.displayName ?? responder.email) +
          ' ' +
          {
            accepted: 'has accepted',
            declined: 'has declined',
            tentative: 'has responded maybe',
            needsAction: 'has responded',
          }[responder.responseStatus]
        : parsed.changed
          ? 'Event has been changed'
          : ''
  const row = (label: string, value: React.ReactNode) => (
    <div className="CalendarInvite-row">
      <span className="CalendarInvite-question">{label}</span>
      <div className="CalendarInvite-property">{value}</div>
    </div>
  )
  return (
    <article
      className="CalendarInvite CalendarSurface"
      aria-label={event.summary}
    >
      <div
        className={'CalendarInvite-image CalendarInvite-image-' + photo}
        style={{
          backgroundImage:
            'url(' +
            Object.entries(assets).find(([k]) =>
              k.startsWith('./assets/' + photo + '.'),
            )?.[1] +
            ')',
        }}
      >
        {status && <b className="CalendarInvite-status-update">{status}</b>}
      </div>
      <div className="CalendarInvite-rows">
        {method !== 'CANCEL' &&
          method !== 'REPLY' &&
          (me
            ? row(
                'RSVP',
                <RSVPButtons
                  value={me.responseStatus}
                  onChange={act}
                  disabled={pending}
                />,
              )
            : row(
                '',
                <button disabled={pending || !!saved} onClick={() => act()}>
                  {saved ? 'Added to calendar' : 'Add To Calendar'}
                </button>,
              ))}
        {scheduled && row('When', when({ ...scheduled, id: '' }, timeZone))}
        {event.location && row('Where', event.location)}
        {safeUrl(event.conference?.url) &&
          row(
            event.conference!.kind,
            <a href={event.conference!.url} target="_blank" rel="noreferrer">
              {event.conference!.url}
            </a>,
          )}
        {event.attendees.length > 0 &&
          row(
            'Who',
            event.attendees
              .slice(0, 15)
              .map((a) => a.displayName ?? a.email)
              .join(', ') +
              (event.attendees.length > 15
                ? ' and ' + (event.attendees.length - 15) + ' more'
                : ''),
          )}
        {event.description &&
          row(
            'About',
            <>
              <span className={more ? '' : 'CalendarInvite-clamped'}>
                {event.description}
              </span>
              {(event.description.length > 420 ||
                event.description.split('\n').length > 8) && (
                <button onClick={() => setMore(!more)}>
                  {more ? 'Show Less' : 'Show more'}
                </button>
              )}
            </>,
          )}
        {parsed.files.length > 0 &&
          row(
            'Files',
            parsed.files.map((f) => (
              <a
                key={f.url}
                href={safeUrl(f.url)}
                target="_blank"
                rel="noreferrer"
              >
                {f.title}{' '}
              </a>
            )),
          )}
        {error && <p role="alert">{error}</p>}
      </div>
    </article>
  )
}
