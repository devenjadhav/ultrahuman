import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useState } from 'react'
import { fakeServer } from '../../../data/dev/fakeServer'
import { DataContext, AccountContext } from '../../../data/hooks'
import { preferences } from '../../../data/preferences'
import {
  CalendarController,
  CalendarInvite,
  FakeCalendarProvider,
  SeeYourWeekPage,
} from '../index'
import { browserZone, dayOf, weekDays } from '../dates'
import { Icon } from '../icons'
import { validDay } from '../controller'
import { Popup } from '../popup'
import '../_tokens.dev.css'
import './preview.css'
const runtime = fakeServer(),
  today = dayOf(new Date(), browserZone)
const provider = new FakeCalendarProvider(today)
const sample = weekDays(today, 1)[0]!.replaceAll('-', '')
const ics = [
  'BEGIN:VCALENDAR',
  'METHOD:REQUEST',
  'BEGIN:VEVENT',
  'UID:review@example.com',
  'SUMMARY:Product design review',
  'DTSTART;TZID=' + browserZone + ':' + sample + 'T100000',
  'DTEND;TZID=' + browserZone + ':' + sample + 'T113000',
  'LOCATION:Studio · Room 2',
  'ATTENDEE;CN=Alex Morgan:mailto:alex@example.com',
  'ATTENDEE;CN=Mina Patel:mailto:mina.patel@example.org',
  'DESCRIPTION:Review the latest prototypes and agree on the next round of research.',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')
function Preview() {
  const [dark, setDark] = useState(preferences.getState().theme === 'carbon'),
    [invite, setInvite] = useState(false)
  const initialDate = new URLSearchParams(location.search).get('date')
  const controller = useMemo(
    () =>
      new CalendarController(
        browserZone,
        () => new Date(),
        (s) => {
          const u = new URL(location.href)
          u.searchParams.set('view', s.view)
          u.searchParams.set('date', s.date)
          history.pushState({}, '', u)
        },
        {
          date: validDay(initialDate) ? initialDate : today,
          view:
            new URLSearchParams(location.search).get('view') === 'day'
              ? 'day'
              : 'week',
        },
      ),
    [],
  )
  useEffect(() => {
    const back = () => {
      const u = new URL(location.href)
      u.pathname = '/0/calendar/' + (u.searchParams.get('view') ?? 'week')
      controller.syncRoute(u.href)
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [controller])
  const mode = dark ? 'dark' : 'light'
  return (
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <div
          className={
            'CalendarPreview Theme-' +
            mode +
            ' Theme-' +
            (dark ? 'carbon' : 'snow')
          }
          data-origin-theme="superhuman"
          data-origin-mode={mode}
        >
          <nav className="CalendarPreview-rail" aria-label="Calendar preview">
            <button
              aria-label="Week view"
              title="Open Week"
              onClick={() => controller.setView('week')}
            >
              <Icon name="calendar" />
            </button>
            <button
              aria-label="Day view"
              title="Open Day"
              onClick={() => controller.setView('day')}
            >
              <Icon name="snooze" />
            </button>
            <button
              aria-label="Preview invitation"
              title="Calendar invitation"
              onClick={() => setInvite(true)}
            >
              <Icon name="mail" />
            </button>
            <button
              aria-label="Switch theme"
              title="Switch theme"
              onClick={() => {
                setDark(!dark)
                preferences.setState({ theme: dark ? 'snow' : 'carbon' })
              }}
            >
              {dark ? '☼' : '☾'}
            </button>
          </nav>
          <SeeYourWeekPage
            provider={provider}
            controller={controller}
            dayBackground={<CalendarInvite provider={provider} ics={ics} />}
          />
          {invite && (
            <Popup title="Calendar invitation" onClose={() => setInvite(false)}>
              <CalendarInvite provider={provider} ics={ics} />
              <footer>
                <button onClick={() => setInvite(false)}>Close</button>
              </footer>
            </Popup>
          )}
        </div>
      </AccountContext.Provider>
    </DataContext.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<Preview />)
