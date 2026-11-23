import { useMemo } from 'react'
import type { Account } from '@ultrahuman/core'
import {
  GoogleCalendarProvider,
  useAccountCalendarProvider,
} from '../../components/calendar'
import type { CalendarController } from '../../components/calendar/controller'
import { dayOf, weekDays } from '../../components/calendar/dates'
import type { CommandArgument } from '../../commands/intents'

export const calendarCommands = new Set([
  'SEE_YOUR_WEEK',
  'CALENDAR_DAY',
  'SHOW_CALENDAR_TODAY',
  'CALENDAR_TODAY',
  'CALENDAR_PREV_DAY',
  'CALENDAR_NEXT_DAY',
  'SHIFT_CALENDAR_DATE',
  'JUMP_TO_DATE',
  'INSTANT_EVENT',
  'CREATE_EVENT',
  'SHARE_AVAILABILITY',
  'CLOSE_CALENDAR',
  'CLOSE_WEEK',
])
export function routeCalendar(
  id: string,
  arg: CommandArgument | undefined,
  controller: CalendarController,
  active: boolean,
  close: () => void,
  share: () => void,
) {
  switch (id) {
    case 'SEE_YOUR_WEEK':
      controller.setView('week')
      break
    case 'CALENDAR_DAY':
      controller.setView('day')
      break
    case 'SHOW_CALENDAR_TODAY':
      if (!active) controller.setView('day')
      controller.today()
      break
    case 'CALENDAR_TODAY':
      controller.today()
      break
    case 'CALENDAR_NEXT_DAY':
    case 'CALENDAR_PREV_DAY':
    case 'SHIFT_CALENDAR_DATE':
      if (!active) controller.setView('day')
      if (
        id === 'CALENDAR_PREV_DAY' ||
        (id === 'SHIFT_CALENDAR_DATE' && arg?.key?.endsWith('-'))
      )
        controller.prev()
      else controller.next()
      break
    case 'JUMP_TO_DATE':
      if (typeof arg?.at === 'number')
        controller.goToDate(dayOf(new Date(arg.at), controller.zone))
      else if (arg?.value) controller.goToDate(arg.value)
      break
    case 'INSTANT_EVENT':
    case 'CREATE_EVENT':
      if (!active) controller.setView('week')
      controller.openCreate(id === 'INSTANT_EVENT' ? 'instant' : 'create')
      break
    case 'SHARE_AVAILABILITY':
      share()
      break
    case 'CLOSE_WEEK':
    case 'CLOSE_CALENDAR':
      if (active) close()
      break
    default:
      return false
  }
  return true
}

// Supply a fetch callback because browser fetch requires a Window receiver.
export function useShellCalendar(account: Account, base: string) {
  const remote = useMemo(
    () =>
      import.meta.env.VITE_ULTRAHUMAN_FAKE === '1'
        ? undefined
        : new GoogleCalendarProvider(
            account.id,
            account.email,
            base,
            (input, init) => fetch(input, init),
          ),
    [account.id, account.email, base],
  )
  return useAccountCalendarProvider(remote)
}

export function calendarTitle(date: string, day: boolean, email: string) {
  let start = 0
  try {
    start =
      JSON.parse(localStorage.getItem('ultrahuman.calendar.' + email) ?? '{}')
        .weekStart === 1
        ? 1
        : 0
  } catch {
    /* Use the calendar's default week start. */
  }
  const days = weekDays(date, start)
  const fmt = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return (
    '📆 ' +
    (day
      ? fmt.format(new Date(date))
      : fmt.formatRange(new Date(days[0]!), new Date(days[6]!)))
  )
}
