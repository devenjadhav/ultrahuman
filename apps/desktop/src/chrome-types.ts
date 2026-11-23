import type { TabState } from './tabs'
export interface StripState extends TabState {
  focused: boolean
  theme: string
  image: boolean
  splash: boolean
  background: string
  fullscreen: boolean
}
export type StripAction =
  | 'add'
  | 'select'
  | 'close'
  | 'reorder'
  | 'copy'
  | 'maximize'
  | 'menu'
  | 'minimize'
  | 'closeWindow'
  | 'fullscreen'
export interface Strip {
  platform: string
  act(action: StripAction, id?: string, target?: string): void
  find(query: string, next: boolean, forward: boolean): void
  stopFind(): void
  onFind(fn: (event: 'show' | 'hide' | { activeMatchOrdinal: number; matches: number }) => void): void
  onState(fn: (state: StripState) => void): void
}
declare global {
  interface Window {
    Strip: Strip
  }
}
