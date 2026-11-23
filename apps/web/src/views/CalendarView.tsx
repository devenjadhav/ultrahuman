import { useMemo } from 'react'
import {
  CalendarController,
  SeeYourWeekPage,
  type CalendarPageProps,
} from '../components/calendar'

export function CalendarView({
  settingsBackground,
  ...props
}: CalendarPageProps & { settingsBackground?: string }) {
  // Settings has its own URL. Keep the week and date behind that dialog until
  // the settings controller restores the calendar history entry.
  const background = useMemo(() => {
    if (!settingsBackground) return
    const controller = new CalendarController()
    controller.syncRoute(new URL(settingsBackground, location.origin).href)
    return controller
  }, [settingsBackground])
  return (
    <SeeYourWeekPage {...props} controller={background ?? props.controller} />
  )
}
