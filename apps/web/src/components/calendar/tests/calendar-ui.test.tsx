// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CalendarInvite } from '../Invite'
import { CalendarController } from '../controller'
import { FakeCalendarProvider } from '../fake'
import { SeeYourWeekPage } from '../Page'
import { MeetWith, ShareAvailability } from '../availability'
import { GoogleCalendarProvider } from '../google'
import google from './fixtures/google.ics?raw'
afterEach(() => {
  cleanup()
  localStorage.clear()
})
it('answers a Google invitation, updates the event and restores the response on remount', async () => {
  const provider = new FakeCalendarProvider('2026-11-23', 'America/New_York')
  const ui = (
    <CalendarInvite
      ics={google}
      provider={provider}
      timeZone="America/New_York"
    />
  )
  const first = render(ui)
  fireEvent.click(screen.getByRole('button', { name: 'Maybe' }))
  await waitFor(() =>
    expect(
      screen
        .getByRole('button', { name: 'Maybe' })
        .getAttribute('aria-pressed'),
    ).toBe('true'),
  )
  expect(
    (
      await provider.getEvent({ id: 'review', calendarId: 'primary' })
    ).attendees.find((a) => a.self)?.responseStatus,
  ).toBe('tentative')
  first.unmount()
  render(ui)
  await waitFor(() =>
    expect(
      screen
        .getByRole('button', { name: 'Maybe' })
        .getAttribute('aria-pressed'),
    ).toBe('true'),
  )
})
it('renders 9am on both sides of the DST weekend and supports create/edit/delete through the grid', async () => {
  const zone = 'America/New_York',
    now = () => new Date('2026-03-09T15:30Z')
  const controller = new CalendarController(zone, now)
  const provider = new FakeCalendarProvider('2026-03-02', zone)
  render(<SeeYourWeekPage provider={provider} controller={controller} />)
  const blocks = await screen.findAllByRole('button', {
    name: 'Studio standup',
  })
  expect(blocks).toHaveLength(5)
  expect(screen.queryByText('Booking Pages')).toBeNull()
  expect(blocks.every((b) => b.style.top === '396px')).toBe(true)
  act(() => controller.prev())
  await waitFor(() =>
    expect(
      document.querySelector('[data-day="2026-03-02"] [data-eventid^=standup]'),
    ).toBeTruthy(),
  )
  expect(
    screen
      .getAllByRole('button', { name: 'Studio standup' })
      .every((b) => b.style.top === '396px'),
  ).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Create' }))
  const form = await screen.findByRole('dialog', { name: 'Create Event' })
  fireEvent.change(within(form).getByLabelText('Event title'), {
    target: { value: 'Design critique' },
  })
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(
    await screen.findByRole('button', { name: 'Design critique' }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Event actions' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }))
  const edit = await screen.findByRole('dialog', { name: 'Edit event' })
  fireEvent.change(within(edit).getByLabelText('Event title'), {
    target: { value: 'Design roundtable' },
  })
  fireEvent.click(within(edit).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(
    await screen.findByRole('button', { name: 'Design roundtable' }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Event actions' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))
  fireEvent.click(
    within(screen.getByRole('dialog', { name: 'Delete event' })).getByRole(
      'button',
      { name: 'Delete' },
    ),
  )
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: 'Design roundtable' }),
    ).toBeNull(),
  )
})
it('checks shared calendars before inserting selected free times', async () => {
  const provider = new FakeCalendarProvider('2026-03-02', 'UTC'),
    insert = vi.fn()
  render(
    <ShareAvailability
      provider={provider}
      date="2026-03-02"
      timeZone="UTC"
      now={new Date('2026-03-02T08:00Z')}
      onInsert={insert}
    />,
  )
  const buttons = await screen.findAllByRole('button', { name: '9:30 AM' })
  fireEvent.click(buttons[0]!)
  fireEvent.click(screen.getByRole('button', { name: 'Insert' }))
  await waitFor(() => expect(insert).toHaveBeenCalledTimes(1))
  expect(insert.mock.calls[0]![0]).toContain('9:30 – 10:00 AM UTC')
})

it('reads and updates account calendar URLs including browser navigation', async () => {
  const { CalendarRoute } = await import('../route')
  const { DataContext, AccountContext } = await import('../../../data/hooks')
  const { fakeServer } = await import('../../../data/dev/fakeServer')
  const runtime = fakeServer()
  await runtime.loadAccounts()
  history.replaceState({}, '', '/0/calendar/day?date=2026-03-08')
  render(
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <CalendarRoute
          provider={new FakeCalendarProvider('2026-03-02', 'UTC')}
        />
      </AccountContext.Provider>
    </DataContext.Provider>,
  )
  expect(document.querySelectorAll('.SYWCalendarDay')).toHaveLength(1)
  fireEvent.click(await screen.findByRole('button', { name: 'View next day' }))
  expect(location.pathname + location.search).toBe(
    '/0/calendar/day?date=2026-03-09',
  )
  act(() => {
    history.replaceState({}, '', '/0/calendar/week?date=2026-03-03')
    window.dispatchEvent(new Event('popstate'))
  })
  expect(document.querySelectorAll('.SYWCalendarDay')).toHaveLength(7)
})

it('finds times despite a holidays calendar and cancels without searching again', async () => {
  const asked: string[][] = []
  const fetcher = vi.fn(
    async (input: URL | RequestInfo, init?: RequestInit) => {
      if (String(input).includes('calendarList'))
        return Response.json({
          items: [
            { id: 'me@example.com', summary: 'Me', accessRole: 'owner' },
            {
              id: 'en.uk#holiday@group.v.calendar.google.com',
              summary: 'Holidays',
              accessRole: 'reader',
            },
          ],
        })
      const ids = JSON.parse(String(init!.body)).items.map(
        (i: { id: string }) => i.id,
      )
      asked.push(ids)
      return Response.json({
        calendars: Object.fromEntries(
          ids.map((id: string) => [
            id,
            /holiday|private/.test(id)
              ? { busy: [], errors: [{ reason: 'notFound' }] }
              : { busy: [] },
          ]),
        ),
      })
    },
  )
  render(
    <MeetWith
      provider={
        new GoogleCalendarProvider(
          'a',
          'me@example.com',
          'http://localhost',
          fetcher,
        )
      }
      date="2026-03-02"
      zone="UTC"
      now={new Date('2026-03-02T08:00Z')}
      onPick={() => {}}
    />,
  )
  const find = (email: string) => {
    fireEvent.change(screen.getByLabelText('Meet with'), {
      target: { value: email },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Find Time' }))
  }
  find('guest@example.com')
  await screen.findByRole('button', { name: /9:00 AM/ })
  expect(asked).toEqual([['me@example.com', 'guest@example.com']])
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('button', { name: /9:00 AM/ })).toBeNull()
  screen.getByRole('button', { name: 'Find Time' })
  find('private@example.com')
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Availability unavailable for private@example.com',
  )
  expect(screen.queryByText('Show next availability')).toBeNull()
})

it('shows the last loaded week at once when the calendar is reopened', async () => {
  const provider = new FakeCalendarProvider('2026-11-23', 'UTC')
  const page = () => (
    <SeeYourWeekPage
      provider={provider}
      controller={
        new CalendarController('UTC', () => new Date('2026-11-23T12:00Z'))
      }
    />
  )
  const first = render(page())
  expect(screen.queryAllByText(/Studio standup/)).toHaveLength(0)
  const count = (await screen.findAllByText(/Studio standup/)).length
  first.unmount()
  // Google has not answered yet, and a change elsewhere dropped the range cache.
  provider.invalidate()
  const calendars = await provider.listCalendars()
  let answer = () => {}
  vi.spyOn(provider, 'listCalendars').mockReturnValue(
    new Promise((resolve) => {
      answer = () => resolve(calendars.slice(0, 1))
    }),
  )
  render(page())
  expect(screen.getAllByText(/Studio standup/)).toHaveLength(count)
  expect(screen.getByText('Personal')).toBeTruthy()
  await act(async () => answer())
  await waitFor(() => expect(screen.queryByText('Personal')).toBeNull())
})
