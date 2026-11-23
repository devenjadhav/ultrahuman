import { ActionMenu, Avatar } from '@ultrahuman/ui'
import { useState } from 'react'
import { when } from './dates'
import { answers, RSVPButtons, safeUrl } from './Invite'
import { Description } from './description'
import { Icon } from './CalendarGlyph'
import { Popup } from './popup'
import {
  responseOf,
  type Calendar,
  type CalendarEvent,
  type CalendarProvider,
  type RSVP,
} from './types'
export function EventDetails({
  event,
  calendar,
  provider,
  zone,
  anchor,
  onClose,
  onEdit,
}: {
  event: CalendarEvent
  calendar: Calendar
  provider: CalendarProvider
  zone: string
  anchor?: HTMLElement | null
  onClose: () => void
  onEdit: (e: CalendarEvent) => void
}) {
  const [action, setAction] = useState<'delete' | 'edit' | RSVP>(),
    [all, setAll] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState('')
  const canEdit = calendar.writable && event.canEdit !== false
  async function run(operation: NonNullable<typeof action>, series = false) {
    setPending(true)
    setError('')
    try {
      const target =
        series && event.recurringEventId
          ? await provider.getEvent({ ...event, id: event.recurringEventId })
          : event
      if (operation === 'edit') onEdit(target)
      else if (operation === 'delete') {
        await provider.deleteEvent(target)
        onClose()
      } else {
        await provider.rsvp(target, operation)
        setAction(undefined)
      }
    } catch (e) {
      setError(String(e))
    } finally {
      setPending(false)
    }
  }
  function perform(op: NonNullable<typeof action>) {
    if (event.recurringEventId || op === 'delete') setAction(op)
    else void run(op)
  }
  async function openInCalendar() {
    if (!safeUrl(event.htmlLink)) return
    const url = new URL(event.htmlLink!)
    url.searchParams.set('authuser', provider.email)
    url.searchParams.set('shxr', '0')
    const native = window.NativeApi as
      { openExternal?: (url: string) => Promise<void> } | undefined
    try {
      if (native?.openExternal) await native.openExternal(url.href)
      else window.open(url.href, '_blank', 'noopener,noreferrer')
    } catch (e) {
      setError(String(e))
    }
  }
  const row = (
    key: string,
    icon: Parameters<typeof Icon>[0]['name'],
    value: React.ReactNode,
  ) => (
    <div className="EventDetails-row">
      <span aria-label={key} title={key} className="EventDetails-row-key">
        <Icon name={icon} />
      </span>
      <div className="EventDetails-row-value">{value}</div>
    </div>
  )
  return (
    <Popup
      title={event.summary || '(No title)'}
      anchor={anchor}
      onClose={onClose}
    >
      <div className="EventDetails EventDetails-syw">
        <div className="EventDetails-header">
          <i
            style={{
              background:
                'var(--origin-calendar-color-' +
                (event.color ?? calendar.color) +
                '-swatch)',
            }}
          />
          <button
            disabled={!canEdit}
            className="EventDetails-header-summary"
            onClick={() => perform('edit')}
          >
            {event.summary || '(No title)'}
          </button>
          <ActionMenu
            label="Event actions"
            trigger="•••"
            actions={[
              ...(canEdit
                ? [{ label: 'Edit', run: () => perform('edit') }]
                : []),
              ...(calendar.writable
                ? [{ label: 'Delete', run: () => perform('delete') }]
                : []),
              ...(safeUrl(event.htmlLink)
                ? [{ label: 'Open in Google Calendar', run: openInCalendar }]
                : []),
            ]}
          />
        </div>
        <div className="EventDetails-scrollable">
          {row(
            'When',
            'snooze',
            when(event, zone) +
              (event.recurringEventId || event.recurrence
                ? ' (recurring)'
                : ''),
          )}
          {event.conference &&
            row(
              'Conference',
              'calendar',
              safeUrl(event.conference.url) ? (
                <a
                  className="EventDetails-join-meeting"
                  href={event.conference.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {event.conference.kind === 'Meet'
                    ? 'Join Google Meet'
                    : event.conference.kind === 'Zoom'
                      ? 'Join Zoom Call'
                      : 'Join Meeting'}
                </a>
              ) : (
                'Link will be added momentarily'
              ),
            )}
          {event.location && row('Where', 'calendar', event.location)}
          {!!event.attendees.length &&
            row(
              'Who',
              'meetWith',
              [...event.attendees]
                .sort(
                  (a, b) =>
                    Number(!!b.organizer) - Number(!!a.organizer) ||
                    a.email.localeCompare(b.email),
                )
                .map((a) => (
                  <div className="EventDetails-row-attendee" key={a.email}>
                    <div
                      className="EventDetails-row-attendee-avatar"
                      aria-label={a.responseStatus}
                    >
                      <Avatar
                        small
                        name={a.displayName}
                        email={a.email}
                        responseStatus={
                          a.responseStatus === 'needsAction'
                            ? undefined
                            : a.responseStatus
                        }
                        fallback={{ initial: { width: 20, fontSize: 12 } }}
                      />
                    </div>
                    <span
                      className="EventDetails-row-attendee-email"
                      title={a.email}
                    >
                      {a.displayName ?? a.email}
                      {a.optional && (
                        <span className="EventDetails-row-attendee-requirement">
                          (optional)
                        </span>
                      )}
                      {a.organizer && (
                        <span className="EventDetails-row-attendee-organizer">
                          (organizer)
                        </span>
                      )}
                    </span>
                  </div>
                )),
            )}
          {event.description &&
            row(
              'About',
              'description',
              <Description value={event.description} />,
            )}
          {row('Calendar', 'calendar', calendar.name)}
          {event.organizer && row('Organizer', 'meetWith', event.organizer)}
          {event.visibility === 'private' &&
            row('Private', 'calendar', 'Private')}
        </div>
        {event.attendees.some((a) => a.self || a.email === provider.email) && (
          <div className="EventDetails-rsvp">
            <b>RSVP</b>
            <RSVPButtons
              prefix="EventDetails"
              value={responseOf(event)}
              disabled={pending}
              onChange={perform}
            />
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {action && (
          <Popup
            title={
              (action === 'delete'
                ? 'Delete'
                : action === 'edit'
                  ? 'Edit'
                  : 'RSVP ' + answers[action as keyof typeof answers]) +
              (event.recurringEventId ? ' recurring event' : ' event')
            }
            onClose={() => setAction(undefined)}
          >
            <div className="Dialog">
              <h2>
                {action === 'delete'
                  ? 'Delete'
                  : action === 'edit'
                    ? 'Edit'
                    : 'Respond to'}{' '}
                {event.recurringEventId ? 'recurring event' : 'event'}?
              </h2>
              {event.recurringEventId && (
                <>
                  <label>
                    <input
                      type="radio"
                      checked={!all}
                      onChange={() => setAll(false)}
                    />
                    Only this event
                  </label>
                  <label>
                    <input
                      type="radio"
                      checked={all}
                      onChange={() => setAll(true)}
                    />
                    All events
                  </label>
                </>
              )}
              <footer>
                <button disabled={pending} onClick={() => setAction(undefined)}>
                  Cancel
                </button>
                <button disabled={pending} onClick={() => run(action, all)}>
                  {action === 'delete' ? 'Delete' : 'OK'}
                </button>
              </footer>
              {error && <p role="alert">{error}</p>}
            </div>
          </Popup>
        )}
      </div>
    </Popup>
  )
}
