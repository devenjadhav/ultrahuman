// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { parseCombo, ShortcutEngine } from '@ultrahuman/core/shortcuts'
import { bindingTable, bindRegion } from '../bindings'
import { catalog, keysFor } from '../catalog'
import {
  commandScore,
  suggestions,
} from '../../components/command-palette/suggestions'
import {
  initialState,
  paletteReducer,
} from '../../components/command-palette/state'
import shortcutSpec from '../../../../../docs/spec/shortcuts.json'
import { shortcutRows, uisScopes } from './spec-map'
import type { AppCommand, CommandContext } from '../catalog'

describe('§4.2 keyboard map', () => {
  const audited = shortcutSpec.filter((c) =>
    c.keys.some((key) => /(?:^|[ +])[uis]$/.test(key)),
  )
  it('matches every U/I/S key and focus region in the spec, including modified keys and sequences', () => {
    expect(audited.map((c) => c.id).sort()).toEqual(
      Object.keys(uisScopes).sort(),
    )
    const bound = catalog.filter((c) =>
      c.keys.some((key) => /(?:^|[ +])[uis]$/.test(key)),
    )
    expect(bound.map((c) => c.id).sort()).toEqual(Object.keys(uisScopes).sort())
    for (const { id, keys, scope } of audited) {
      const c = bound.find((c) => c.id === id)!
      expect(c.keys, id).toEqual(keys)
      expect(c.scopes, id).toContain(scope)
      expect([...c.scopes].sort(), id).toEqual([...uisScopes[id]!].sort())
    }
  })
  it.each(['mac', 'windows'] as const)(
    'dispatches each scoped U/I/S binding on %s',
    (platform) => {
      for (const region of new Set(Object.values(uisScopes).flat())) {
        const engine = new ShortcutEngine(platform)
        let fired: string | undefined
        const dispose = bindRegion(
          engine,
          bindingTable(catalog, region, platform, true, true),
          region,
          (id) => {
            fired = id
            return true
          },
        )
        for (const { id, keys } of audited.filter((c) =>
          uisScopes[c.id]!.includes(region),
        )) {
          for (const combo of keys) {
            fired = undefined
            for (const stroke of combo.split(' ')) {
              const parts = stroke.split('+')
              const mod = parts.includes('mod')
              engine.dispatch(
                new KeyboardEvent('keydown', {
                  key: parts.at(-1)!,
                  metaKey: mod && platform === 'mac',
                  ctrlKey: mod && platform === 'windows',
                  shiftKey: parts.includes('shift'),
                }),
              )
            }
            expect(fired, region + ' ' + combo).toBe(id)
          }
        }
        dispose()
      }
    },
  )
  it('binds both reader back keys in the action pane', () => {
    const table = bindingTable(catalog, 'action-pane', 'linux', true, false)
    for (const key of ['escape', 'backspace'])
      expect(table.find((binding) => binding.key === key)?.ids).toContain('BACK')
  })
  it('gives each command a unique id and an executable action', () => {
    expect(new Set(catalog.map((c) => c.id)).size).toBe(catalog.length)
    for (const c of catalog) {
      expect(c.title).toBeTruthy()
      expect(c.run).toBeTypeOf('function')
    }
  })
  for (const [scope, items] of Object.entries(shortcutRows)) {
    it('contains the specified keys in ' + scope, () => {
      for (const [id, expected] of items) {
        const command = catalog.find((c) => c.id === id)
        expect(command, id).toBeDefined()
        for (const key of expected) expect(command!.keys, id).toContain(key)
      }
    })
  }
  for (const platform of ['mac', 'windows', 'linux'] as const) {
    it(
      'parses all ' +
        platform +
        ' variants and registers each region without collisions',
      () => {
        const engine = new ShortcutEngine(platform)
        for (const c of catalog)
          for (const region of c.scopes)
            for (const key of keysFor(c, platform, region, true, true))
              expect(parseCombo(key, platform)).not.toHaveLength(0)
        for (const region of new Set(catalog.flatMap((c) => c.scopes))) {
          const rows = bindingTable(catalog, region, platform, true, true)
          const keys = rows.map(
            (r) => r.scope + ':' + parseCombo(r.key, platform).join(' '),
          )
          expect(new Set(keys).size).toBe(keys.length)
          bindRegion(engine, rows, region, () => true)()
        }
      },
    )
  }
})
describe('§4.3 transitions', () => {
  it('restores saved queries, clears text first and returns only palette-launched pickers to Command', () => {
    let s = paletteReducer(initialState, {
      type: 'open',
      id: 'COMMAND_PALETTE',
    })
    s = paletteReducer(s, { type: 'query', query: 'remind' })
    s = paletteReducer(s, { type: 'close' })
    s = paletteReducer(s, { type: 'open', id: 'COMMAND_PALETTE' })
    expect(s.query).toBe('remind')
    s = paletteReducer(s, { type: 'open', id: 'SNOOZE', nested: true })
    s = paletteReducer(s, { type: 'query', query: 'monday' })
    s = paletteReducer(s, { type: 'escape' })
    expect([s.type, s.query]).toEqual(['SNOOZE', ''])
    expect(paletteReducer(s, { type: 'escape' }).type).toBe('COMMAND_PALETTE')
    s = paletteReducer(s, { type: 'invoke' })
    expect(s.saved).toEqual({})
    expect(
      paletteReducer(paletteReducer(s, { type: 'open', id: 'LABEL' }), {
        type: 'escape',
      }).type,
    ).toBeNull()
  })
})
const ctx: CommandContext = {
  region: 'list',
  theme: 'snow',
  threads: [],
  selectionCount: 0,
  perform: () => {},
}
const sample = (
  id: string,
  title: string,
  extra: Partial<AppCommand> = {},
): AppCommand => ({
  id,
  title,
  keys: [],
  scopes: ['global'],
  section: 'Actions',
  run: () => {},
  ...extra,
})
describe('§4.4 assembly', () => {
  it('gives the regional registration precedence, applies follow before score and hides unscored empty results', () => {
    const rows = [
      sample('a', 'Local', { defaultScore: 1 }),
      sample('a', 'Builtin', { defaultScore: 100 }),
      sample('b', 'Follower', { defaultScore: 99, follow: ['a'] }),
      sample('c', 'Search only'),
    ]
    expect(suggestions(rows, ctx, '').map((r) => r.title)).toEqual([
      'Local',
      'Follower',
    ])
  })
  it('matches alias, key, word boundary and transposition, enforcing multi-selection and when', () => {
    const cmds = [
      sample('a', 'Mark Done', {
        aliases: ['Archive'],
        keys: ['e'],
        multiple: true,
      }),
      sample('b', 'Everything', { when: () => false }),
    ]
    expect(suggestions(cmds, ctx, 'arch')[0]?.title).toBe('Mark Done (Archive)')
    expect(
      suggestions(cmds, { ...ctx, selectionCount: 3 }, 'e').map((r) => r.score),
    ).toEqual([1])
    expect(commandScore('Mark Done', 'md')).toBeGreaterThan(
      commandScore('Muddled', 'md'),
    )
    expect(commandScore('Archive', 'Arhcive')).toBeGreaterThan(0)
  })
})
