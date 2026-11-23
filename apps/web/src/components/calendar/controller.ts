import { useMemo, useSyncExternalStore } from 'react'
import { addDays, browserZone, dayOf } from './dates'
export type View = 'week' | 'day'
export type CreateMode = 'create' | 'instant' | 'ai'
export interface CalendarState {
  view: View
  date: string
  create?: CreateMode
  todayRequest?: number
}
export function validDay(s: string | null): s is string {
  return (
    !!s &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    addDays(s, 0) === s
  )
}
export class CalendarController {
  private listeners = new Set<() => void>()
  private state: CalendarState
  constructor(
    readonly zone = browserZone,
    readonly now: () => Date = () => new Date(),
    private navigate?: (s: CalendarState) => void,
    initial?: Partial<CalendarState>,
  ) {
    this.state = { view: 'week', date: dayOf(now(), zone), ...initial }
  }
  snapshot = () => this.state
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  private change(p: Partial<CalendarState>, route = true) {
    this.state = { ...this.state, ...p }
    if (route) this.navigate?.(this.state)
    this.listeners.forEach((fn) => fn())
  }
  today = () =>
    this.change({
      date: dayOf(this.now(), this.zone),
      todayRequest: (this.state.todayRequest ?? 0) + 1,
    })
  next = () => this.shift(1)
  prev = () => this.shift(-1)
  private shift(n: number) {
    this.goToDate(
      addDays(this.state.date, n * (this.state.view === 'week' ? 7 : 1)),
    )
  }
  goToDate = (date: string) => {
    if (validDay(date)) this.change({ date })
  }
  setView = (view: View) => this.change({ view })
  toggleView = () => this.setView(this.state.view === 'day' ? 'week' : 'day')
  openCreate = (mode: CreateMode = 'create') =>
    this.change({ create: mode }, false)
  closeCreate = () => this.change({ create: undefined }, false)
  syncRoute = (url: string) => {
    const u = new URL(url),
      date = u.searchParams.get('date'),
      view = u.pathname.endsWith('/day') ? 'day' : 'week'
    this.change(
      {
        view,
        date: validDay(date) ? date : dayOf(this.now(), this.zone),
        create: undefined,
      },
      false,
    )
  }
}
export function useCalendarController(supplied?: CalendarController) {
  const controller = useMemo(
    () => supplied ?? new CalendarController(),
    [supplied],
  )
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot)
  return { controller, ...state }
}
