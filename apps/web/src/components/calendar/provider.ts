import type { CalendarEvent, TimeRange } from './types'
export abstract class RangeCache {
  private ranges = new Map<string, Promise<CalendarEvent[]>>()
  private listeners = new Set<() => void>()
  protected abstract readRange(range: TimeRange): Promise<CalendarEvent[]>
  listEvents(range: TimeRange) {
    const key = range.start + '/' + range.end
    let result = this.ranges.get(key)
    if (!result) {
      result = this.readRange(range)
      this.ranges.set(key, result)
      result.catch(() => {
        if (this.ranges.get(key) === result) this.ranges.delete(key)
      })
      if (this.ranges.size > 12)
        this.ranges.delete(this.ranges.keys().next().value!)
    }
    return result
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  invalidate = () => {
    this.ranges.clear()
    this.listeners.forEach((fn) => fn())
  }
}
