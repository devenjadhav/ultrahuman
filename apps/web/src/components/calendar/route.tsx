import { useContext, useEffect, useMemo } from 'react'
import { AccountContext, useAccounts, useRuntime } from '../../data/hooks'
import { href, navigate, useRoute } from '../../data/router'
import { CalendarController } from './controller'
import { browserZone, dayOf } from './dates'
import { FakeCalendarProvider } from './fake'
import { GoogleCalendarProvider } from './google'
import { SeeYourWeekPage } from './Page'
import type { Runtime } from '../../data/runtime'
import type { CalendarProvider } from './types'
export function useCalendarRefresh(
  provider: CalendarProvider | undefined,
  account: string,
) {
  const runtime = useRuntime()
  useEffect(
    () =>
      runtime.bus.subscribe((frame) => {
        const e = frame as { type: string; accountId?: string }
        if (e.type === 'calendar.changed' && e.accountId === account)
          provider?.invalidate()
      }),
    [runtime, provider, account],
  )
}
const accountProviders = new WeakMap<Runtime, Map<string, CalendarProvider>>()
/** All three surfaces share writes, range invalidations and fake account data. */
export function useAccountCalendarProvider(provided?: CalendarProvider) {
  const accounts = useAccounts(),
    active = useContext(AccountContext),
    runtime = useRuntime(),
    route = useRoute()
  const account =
    accounts.find((a) => a.id === active) ??
    accounts['accountIndex' in route ? route.accountIndex : 0]
  const provider = useMemo(() => {
    if (provided) return provided
    if (!account) return undefined
    let providers = accountProviders.get(runtime)
    if (!providers) {
      providers = new Map()
      accountProviders.set(runtime, providers)
    }
    let instance = providers.get(account.id)
    if (!instance) {
      instance =
        import.meta.env.VITE_ULTRAHUMAN_FAKE === '1'
          ? new FakeCalendarProvider(
              dayOf(new Date(), browserZone),
              browserZone,
              account.email,
            )
          : new GoogleCalendarProvider(
              account.id,
              account.email,
              runtime.api.base,
            )
      providers.set(account.id, instance)
    }
    return instance
  }, [account, provided, runtime])
  useCalendarRefresh(provider, account?.id ?? '')
  return provider
}
export function useRoutedCalendarController(index: number) {
  const controller = useMemo(() => {
    const c = new CalendarController(
      browserZone,
      () => new Date(),
      (s) => {
        history.pushState(
          {},
          '',
          href({ kind: 'calendar', accountIndex: index, parts: [s.view] }) +
            '?date=' +
            s.date,
        )
        window.dispatchEvent(new Event('popstate'))
      },
    )
    c.syncRoute(location.href)
    return c
  }, [index])
  useEffect(() => {
    const sync = () => controller.syncRoute(location.href)
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [controller])
  return controller
}
export function CalendarRoute({
  provider: provided,
  controller: external,
}: {
  provider?: CalendarProvider
  controller?: CalendarController
}) {
  const route = useRoute(),
    index = 'accountIndex' in route ? route.accountIndex : 0
  const provider = useAccountCalendarProvider(provided)
  const routed = useRoutedCalendarController(index)
  const controller = external ?? routed
  if (route.kind !== 'calendar' || !provider) return null
  return (
    <SeeYourWeekPage
      key={index + '-' + provider.email}
      controller={controller}
      provider={provider}
      onClose={() =>
        navigate({ kind: 'list', accountIndex: index, listId: 'inbox' })
      }
    />
  )
}
