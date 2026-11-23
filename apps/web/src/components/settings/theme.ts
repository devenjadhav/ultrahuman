import { applyTheme as applyUiTheme } from '@ultrahuman/ui/theme'
import type { ThemeSetting } from '@ultrahuman/ui/theme'
import { preferences } from '../../data/preferences'
import type { NativeApi } from '../../../../desktop/src/native-api'
export const native = () => window.NativeApi as NativeApi | undefined
export type Appearance = 'auto' | 'light' | 'dark'
export type Style = 'classic' | 'superhuman'
export const matrix = {
  classic: { auto: 'auto', light: 'snow', dark: 'carbon' },
  superhuman: { auto: 'origin-auto', light: 'light', dark: 'dark' },
} as const
export type Theme = (typeof matrix)[Style][Appearance]
export function choices(theme: Theme): [Style, Appearance] {
  const style = Object.values(matrix.classic).some((value) => value === theme)
    ? 'classic'
    : 'superhuman'
  return [
    style,
    (Object.keys(matrix[style]) as Appearance[]).find(
      (key) => matrix[style][key] === theme,
    ) ?? 'auto',
  ]
}
type Stored = ReturnType<typeof preferences.getState> & {
  appearance?: ThemeSetting
}
/** The six-value theme preference, derived from the legacy snow/carbon flag when absent. */
export function appearance(state: Stored): ThemeSetting {
  return state.appearance ?? (state.theme === 'carbon' ? 'dark' : 'light')
}
/** Persist the theme preference and keep the legacy snow/carbon flag in sync. */
export function setAppearance(value: ThemeSetting) {
  const dark =
    ['dark', 'carbon'].includes(value) ||
    (value.includes('auto') &&
      (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false))
  preferences.setState((state) => ({
    ...state,
    appearance: value,
    theme: dark ? 'carbon' : 'snow',
  }))
}
export function applyTheme(theme: Theme) {
  setAppearance(theme)
  void native()?.setTheme(theme).catch(console.error)
  return applyUiTheme(theme)
}
