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
export function applyTheme(
  theme: Theme,
  systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ??
    false,
) {
  const [style, appearance] = choices(theme)
  const dark = appearance === 'auto' ? systemDark : appearance === 'dark'
  const mode = dark ? 'dark' : 'light',
    classic = dark ? 'carbon' : 'snow'
  const body = document.body
  preferences.setState({ theme: classic })
  body.classList.remove(
    'Theme-light',
    'Theme-dark',
    'Theme-carbon',
    'Theme-snow',
    'Theme-legacy-origin',
  )
  body.classList.add('Theme-' + classic)
  if (style === 'superhuman') body.classList.add('Theme-' + mode)
  body.dataset.originMode = mode
  body.dataset.originTheme = 'superhuman'
  void native()?.setTheme(theme).catch(console.error)
}
