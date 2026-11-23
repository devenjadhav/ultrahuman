import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { WindowState } from './window'
export interface Saved {
  windows: WindowState[]
  directory?: string
  spellcheck: boolean
  languages?: string[]
}
export class Store {
  data: Saved = { windows: [], spellcheck: true }
  constructor(private file: string) {
    if (!existsSync(file)) return
    try {
      const value = JSON.parse(readFileSync(file, 'utf8'))
      if (!value || !Array.isArray(value.windows)) return
      this.data = { ...this.data, ...value }
      this.data.windows = this.data.windows.filter(
        (w) =>
          w?.bounds &&
          Object.values(w.bounds).every(Number.isInteger) &&
          w.bounds.width > 0 &&
          w.bounds.height > 0 &&
          Array.isArray(w.tabs) &&
          w.tabs.every((t) => typeof t?.id === 'string' && typeof t.title === 'string' && !!t.backdrop),
      )
    } catch (err) {
      console.warn('Cannot restore desktop session:', err)
    }
  }
  save() {
    try {
      writeFileSync(this.file + '.tmp', JSON.stringify(this.data), { mode: 0o600 })
      renameSync(this.file + '.tmp', this.file)
    } catch (err) {
      console.warn('Cannot save desktop session:', err)
    }
  }
}
