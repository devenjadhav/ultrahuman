import {
  ShortcutEngine,
  parseCombo,
  type Platform,
  type Scope,
} from '@ultrahuman/core/shortcuts'
import { keysFor, type AppCommand } from './catalog'
export function engineScope(region: string): Scope {
  if (['list', 'thread', 'compose', 'global'].includes(region))
    return region as Scope
  if (region === 'command') return 'palette'
  return 'dialog'
}
export function bindingTable(
  commands: readonly AppCommand[],
  region: string,
  platform: Platform,
  ai: boolean,
  backtick: boolean,
) {
  const groups = new Map<string, { key: string; ids: string[]; scope: Scope }>()
  const seen = new Set<string>()
  for (const c of commands) {
    if (c.id.startsWith('PALETTE_') || region === 'electron') continue
    if (!c.scopes.includes(region) && !c.scopes.includes('global')) continue
    if (seen.has(c.id)) continue
    seen.add(c.id)
    for (const key of keysFor(c, platform, region, ai, backtick)) {
      const scope = c.scopes.includes(region) ? engineScope(region) : 'global'
      const path = scope + ':' + parseCombo(key, platform).join(' ')
      const binding = groups.get(path)
      if (binding) {
        if (!binding.ids.includes(c.id)) binding.ids.push(c.id)
      } else groups.set(path, { key, ids: [c.id], scope })
    }
  }
  return [...groups.values()]
}
export function bindRegion(
  engine: ShortcutEngine,
  table: ReturnType<typeof bindingTable>,
  region: string,
  invoke: (id: string, key: string, e: KeyboardEvent) => boolean,
) {
  const pop = engine.pushScope(
    engineScope(region),
    ['command', 'dialog', 'help', 'alert'].includes(region),
  )
  const unregister = table.map(({ key, ids, scope }) =>
    engine.register({
      keys: key,
      scope,
      allowInInput: [
        'compose',
        'recipient-list',
        'color-picker',
        'crm-form',
        'search',
        'calendar-create',
        'dialog',
        'alert',
      ].includes(region),
      run: (e) => ids.some((id) => invoke(id, key, e)),
    }),
  )
  return () => {
    unregister.forEach((remove) => remove())
    pop()
  }
}
