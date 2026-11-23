import { parseRoute } from '../../data/router'
export type SettingsIntent =
  | { type: 'openSettings'; section?: string }
  | { type: 'closeSettings' }
  | { type: 'toggleTheme' }
const listeners = new Set<(intent: SettingsIntent) => void>()
export const settingsIntents = {
  subscribe(fn: (intent: SettingsIntent) => void) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
  dispatch(intent: SettingsIntent) {
    if (intent.type === 'openSettings') openSettings(intent.section)
    if (intent.type === 'closeSettings') closeSettings()
    listeners.forEach((fn) => fn(intent))
  },
}
export function openSettings(section = '') {
  const isOpen = parseRoute(location.href).kind === 'settings'
  const background = isOpen
    ? history.state?.settingsBackground
    : location.pathname + location.search + location.hash
  const target =
    '/settings' + (section ? '/' + encodeURIComponent(section) : '')
  if (location.pathname === target) return
  history[isOpen ? 'replaceState' : 'pushState'](
    { settingsBackground: background },
    '',
    target,
  )
  window.dispatchEvent(new Event('popstate'))
}
export function closeSettings() {
  if (parseRoute(location.href).kind !== 'settings') return
  if (history.state?.settingsBackground) history.back()
  else {
    history.replaceState({}, '', '/0/inbox')
    window.dispatchEvent(new Event('popstate'))
  }
}

export const SettingsController = {
  openSettings,
  closeSettings,
  settingsIntents,
}
