import type { TabState } from './tabs'
export interface StripState extends TabState { focused: boolean; theme: string; image: boolean; splash: boolean; background: string }
export type StripAction = 'add' | 'select' | 'close' | 'reorder' | 'copy' | 'maximize' | 'menu'
export interface Strip {
  platform: string
  act(action: StripAction, id?: string, target?: string): void
  onState(fn: (state: StripState) => void): void
}
declare global { interface Window { Strip: Strip } }
