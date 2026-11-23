import { expect, it, vi } from 'vitest'
import {
  ShortcutEngine,
  parseCombo,
  normalizeKeyEvent,
  describeSequence,
  formatKeysForDisplay,
} from '@ultrahuman/core/shortcuts'
function event(key: string, props: Partial<KeyboardEvent> = {}): KeyboardEvent {
  return {
    key,
    code: '',
    timeStamp: 1,
    preventDefault: vi.fn(),
    ...props,
  } as KeyboardEvent
}
it.each([
  ['#', { shiftKey: true }, 'shift+3'],
  ['?', { shiftKey: true }, 'shift+/'],
  ['K', { metaKey: true, shiftKey: true }, 'meta+shift+k'],
  ['k', { ctrlKey: true }, 'ctrl+k'],
  ['Enter', { code: 'NumpadEnter' }, 'enter'],
  ['1', { code: 'Numpad1' }, '1'],
  ['Unidentified', { code: 'Digit3', shiftKey: true }, 'shift+3'],
  ['Unidentified', { code: 'Slash' }, '/'],
  [' ', {}, 'space'],
  ['ArrowUp', {}, 'up'],
  ['ArrowLeft', {}, 'left'],
  ['Dead', {}, null],
  ['Process', {}, null],
  ['a', { isComposing: true }, null],
  ['Control', {}, null],
  ['x', { keyCode: 229 }, null],
  ['a', { getModifierState: () => true }, null],
] as const)('normalizes %s %o', (key, props, expected) =>
  expect(normalizeKeyEvent(event(key, props))).toBe(expected),
)
it('canonicalizes platform keys and sequences', () => {
  expect(parseCombo('mod+k', 'windows')).toEqual(['ctrl+k'])
  expect(parseCombo('mod+shift+enter', 'mac')).toEqual(['meta+shift+enter'])
  expect(parseCombo('g ?')).toEqual(['g', 'shift+/'])
  expect(formatKeysForDisplay('mod+shift+k', 'mac')).toEqual(['⌘', '⇧', 'K'])
  expect(formatKeysForDisplay('mod+shift+k', 'windows')).toEqual([
    'Ctrl',
    'Shift',
    'K',
  ])
  expect(describeSequence('g i')).toBe('G then I')
})
it('matches a sequence only before expiry and retries a mismatching chord as a fresh start', () => {
  const engine = new ShortcutEngine(),
    run = vi.fn()
  engine.register({ keys: 'g i', run })
  engine.dispatch(event('g'))
  expect(engine.dispatch(event('i', { timeStamp: 1001 }))).toBe(false)
  engine.dispatch(event('g'))
  engine.dispatch(event('g'))
  engine.dispatch(event('i', { timeStamp: 1000 }))
  expect(run).toHaveBeenCalledTimes(1)
  expect(() => engine.register({ keys: 'g', run })).toThrow('Conflicting')
})
it('resolves scope priority, pass-through, typing contexts and enable state', () => {
  const e = new ShortcutEngine(),
    global = vi.fn(),
    compose = vi.fn(() => false),
    upper = vi.fn()
  e.register({ keys: 'k', run: global })
  e.register({ keys: 'k', scope: 'compose', run: compose })
  e.pushScope('compose')
  const pop = e.pushScope('dialog')
  expect(e.dispatch(event('k'))).toBe(false)
  pop()
  e.dispatch(event('k'))
  expect(compose).toHaveBeenCalledOnce()
  expect(global).toHaveBeenCalledOnce()
  const input = event('k', {
    composedPath: () => [{ tagName: 'INPUT' } as HTMLElement],
  })
  expect(e.dispatch(input)).toBe(false)
  e.register({ keys: 'k', scope: 'dialog', allowInInput: true, run: upper })
  e.pushScope('dialog')
  e.dispatch(input)
  expect(upper).toHaveBeenCalledOnce()
  e.setEnabled(false)
  expect(e.dispatch(input)).toBe(false)
})
it('attaches a single disposable dispatcher', () => {
  const target = new EventTarget(),
    engine = new ShortcutEngine(),
    run = vi.fn()
  engine.register({ keys: 'enter', run })
  engine.attach(target as Window)
  const detach = engine.attach(target as Window)
  const key = Object.assign(new Event('keydown'), { key: 'Enter' })
  target.dispatchEvent(key)
  detach()
  target.dispatchEvent(key)
  expect(run).toHaveBeenCalledOnce()
})
