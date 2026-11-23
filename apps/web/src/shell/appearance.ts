import type { ThemeSetting } from '@ultrahuman/ui/theme'
import { preferences } from '../data/preferences'

type Stored = ReturnType<typeof preferences.getState> & {
  appearance?: ThemeSetting
}
export function appearance(state: Stored): ThemeSetting {
  return state.appearance ?? (state.theme === 'carbon' ? 'dark' : 'light')
}
export function setAppearance(value: ThemeSetting) {
  const dark =
    ['dark', 'carbon'].includes(value) ||
    (value.includes('auto') &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  preferences.setState((state) => ({
    ...state,
    appearance: value,
    theme: dark ? 'carbon' : 'snow',
  }))
}
export function selectTheme(id: string) {
  const current = appearance(preferences.getState())
  const classic = ['snow', 'carbon', 'auto'].includes(current)
  const dark = document.body.dataset.originMode === 'dark'
  const settings: Record<string, ThemeSetting> = {
    SET_THEME_LIGHT: 'light',
    SET_THEME_DARK: 'dark',
    SET_THEME_SNOW: 'snow',
    SET_THEME_CARBON: 'carbon',
    SET_THEME_STYLE_CLASSIC: dark ? 'carbon' : 'snow',
    SET_THEME_STYLE_SUPERHUMAN: dark ? 'dark' : 'light',
    TOGGLE_THEME: classic
      ? dark
        ? 'snow'
        : 'carbon'
      : dark
        ? 'light'
        : 'dark',
  }
  const next = id.startsWith('SET_THEME_MATCH_')
    ? classic
      ? 'auto'
      : 'origin-auto'
    : settings[id]
  if (!next) return false
  setAppearance(next)
  return true
}
