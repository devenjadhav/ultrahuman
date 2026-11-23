import { applyTheme as applyUiTheme } from '@ultrahuman/ui/theme'
import { setAppearance } from '../../shell/appearance'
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
export function applyTheme(theme: Theme) {
  setAppearance(theme)
  void native()?.setTheme(theme).catch(console.error)
  return applyUiTheme(theme)
}
