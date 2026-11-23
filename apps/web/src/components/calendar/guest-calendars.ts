import { useEffect, useState } from 'react'
import type { CalendarProvider, TimeRange } from './types'
export function useGuestCalendars(
  provider: CalendarProvider,
  emails: string[],
  range: TimeRange,
) {
  const key = JSON.stringify([...new Set(emails)].sort())
  const [results, setResults] = useState<Record<string, TimeRange[]>>({})
  useEffect(() => {
    let active = true,
      generation = 0
    const ids = JSON.parse(key) as string[]
    setResults({})
    if (!ids.length) return
    const refresh = () => {
      const g = ++generation
      // A guest outside the organization can deny access while others share free/busy.
      void Promise.allSettled(
        ids.map(
          async (id) =>
            [id, (await provider.freeBusy(range, [id]))[id] ?? []] as const,
        ),
      ).then((rows) => {
        if (active && generation === g)
          setResults(
            Object.fromEntries(
              rows.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])),
            ),
          )
      })
    }
    refresh()
    const off = provider.subscribe(refresh)
    return () => {
      active = false
      off()
    }
  }, [provider, key, range.start, range.end])
  return results
}
