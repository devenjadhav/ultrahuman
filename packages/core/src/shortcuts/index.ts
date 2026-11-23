export type Platform = 'mac' | 'windows' | 'linux' | 'win'
function currentPlatform(): Platform {
  const name = globalThis.navigator?.platform ?? ''
  if (/mac|iphone|ipad|ipod/i.test(name)) return 'mac'
  return /win/i.test(name) ? 'windows' : 'linux'
}
export type Scope =
  'global' | 'list' | 'thread' | 'compose' | 'dialog' | 'palette'
const priority: Record<Scope, number> = {
  global: 0,
  list: 1,
  thread: 2,
  compose: 3,
  dialog: 4,
  palette: 4,
}
const modifiers = ['ctrl', 'alt', 'meta', 'shift']
const aliases: Record<string, string> = {
  '⌘': 'meta',
  command: 'meta',
  cmd: 'meta',
  control: 'ctrl',
  option: 'alt',
  esc: 'escape',
  return: 'enter',
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  ' ': 'space',
  del: 'delete',
}
const shifted = '~!@#$%^&*()_+{}|:"<>?'
const unshifted = "`1234567890-=[]\\;',./"
function keyName(key: string) {
  const k = key.toLowerCase()
  return Object.hasOwn(aliases, k) ? aliases[k]! : k
}
function chord(parts: string[], platform: Platform) {
  const keys = parts.map((k) =>
    k === 'ctralt'
      ? platform === 'mac'
        ? 'ctrl'
        : 'alt'
      : k === 'mod'
        ? platform === 'mac'
          ? 'meta'
          : 'ctrl'
        : keyName(k),
  )
  const plain = keys.filter((k) => !modifiers.includes(k))
  if (plain.length !== 1) throw new Error('Expected one key per chord')
  if (!plain[0]) throw new Error('Empty shortcut')
  const index = shifted.indexOf(plain[0]!)
  if (index >= 0 && plain[0]) {
    keys.push('shift')
    plain[0] = unshifted[index]!
  }
  return [...modifiers.filter((k) => keys.includes(k)), ...plain].join('+')
}
function splitChord(word: string) {
  return word.endsWith('+')
    ? [...word.slice(0, -1).split('+').filter(Boolean), '+']
    : word.split('+')
}
export function parseCombo(
  combo: string,
  platform: Platform = currentPlatform(),
) {
  return combo
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => chord(splitChord(word), platform))
}
export function normalizeKeyEvent(e: KeyboardEvent): string | null {
  if (
    e.isComposing ||
    e.keyCode === 229 ||
    ['Dead', 'Process', 'Compose'].includes(e.key) ||
    e.getModifierState?.('AltGraph')
  )
    return null
  let key = e.key
  if (!key || key === 'Unidentified') {
    const codes: Record<string, string> = {
      Slash: '/',
      Comma: ',',
      Period: '.',
      Minus: '-',
      Equal: '=',
      Backquote: '`',
      Quote: "'",
      Semicolon: ';',
      BracketLeft: '[',
      BracketRight: ']',
      Backslash: '\\',
      NumpadAdd: '+',
      NumpadSubtract: '-',
      NumpadDecimal: '.',
      NumpadDivide: '/',
      NumpadMultiply: '*',
    }
    key = codes[e.code] ?? e.code.replace(/^Key|^Digit|^Numpad/, '')
  }
  if (!key || modifiers.includes(keyName(key))) return null
  const flags = [
    e.ctrlKey && 'ctrl',
    e.altKey && 'alt',
    e.metaKey && 'meta',
    e.shiftKey && 'shift',
  ].filter((v): v is string => !!v)
  return chord([...flags, key], 'mac')
}
export function formatKeysForDisplay(
  combo: string,
  platform: Platform = currentPlatform(),
  style: 'glyph' | 'keycap' = 'glyph',
): string[] {
  const display: Record<string, string> = {
    meta: platform === 'mac' ? '⌘' : 'Win',
    ctrl: platform === 'mac' ? '⌃' : 'Ctrl',
    alt: platform === 'mac' ? '⌥' : 'Alt',
    shift: platform === 'mac' ? '⇧' : 'Shift',
    up: '↑',
    down: '↓',
    left: '←',
    right: '→',
    escape: 'Esc',
    ctralt: platform === 'mac' ? '⌃' : 'Alt',
  }
  if (style === 'keycap')
    Object.assign(display, {
      meta: platform === 'mac' ? '⌘' : 'ctrl',
      ctrl: platform === 'mac' ? 'control' : 'ctrl',
      alt: platform === 'mac' ? 'option' : 'alt',
      ctralt: platform === 'mac' ? 'control' : 'alt',
      shift: 'shift',
      tab: 'tab',
      enter: 'enter',
      escape: 'esc',
      backspace: platform === 'mac' ? 'delete' : 'backspace',
      delete: platform === 'mac' ? 'forward delete' : 'delete',
      space: 'space',
      i: 'i',
    })
  return combo
    .trim()
    .split(/\s+/)
    .flatMap((word, i) => [
      ...(i ? ['then'] : []),
      ...splitChord(word).map((raw) => {
        const k =
          raw.toLowerCase() === 'mod'
            ? platform === 'mac'
              ? 'meta'
              : 'ctrl'
            : keyName(raw)
        return display[k] ?? k.charAt(0).toUpperCase() + k.slice(1)
      }),
    ])
}
export function describeSequence(
  combo: string,
  platform: Platform = currentPlatform(),
) {
  return combo
    .trim()
    .split(/\s+/)
    .map((k) => formatKeysForDisplay(k, platform).join('+'))
    .join(' then ')
}
export interface Binding {
  keys: string
  scope?: Scope
  allowInInput?: boolean
  run: (event: KeyboardEvent) => void | boolean
}
interface Frame {
  scope: Scope
  swallow: boolean
}
export class ShortcutEngine {
  private bindings = new Map<Binding, string[]>()
  private frames: Frame[] = []
  private prefix: string[] = []
  private last = 0
  private detach?: () => void
  private active = true
  constructor(
    readonly platform: Platform = currentPlatform(),
    readonly timeout = 1000,
  ) {}
  setEnabled(enabled: boolean) {
    this.active = enabled
    this.prefix = []
  }
  conflicts(binding: Binding) {
    const path = parseCombo(binding.keys, this.platform)
    return [...this.bindings]
      .filter(
        ([b, p]) =>
          (b.scope ?? 'global') === (binding.scope ?? 'global') &&
          p.slice(0, path.length).every((k, i) => k === path[i]),
      )
      .map(([b]) => b)
  }
  register(binding: Binding) {
    if (this.conflicts(binding).length)
      throw new Error('Conflicting shortcut ' + binding.keys)
    this.bindings.set(binding, parseCombo(binding.keys, this.platform))
    return () => {
      this.bindings.delete(binding)
      this.prefix = []
    }
  }
  pushScope(scope: Scope, swallow = scope === 'dialog' || scope === 'palette') {
    const frame = { scope, swallow }
    this.frames.push(frame)
    this.prefix = []
    return () => {
      this.frames = this.frames.filter((f) => f !== frame)
      this.prefix = []
    }
  }
  dispatch = (e: KeyboardEvent): boolean => {
    if (!this.active || e.defaultPrevented) return false
    const k = normalizeKeyEvent(e)
    if (!k) {
      this.prefix = []
      return false
    }
    const typing = (e.composedPath?.() ?? [e.target]).some((target) => {
      const el = target as HTMLElement | null
      return (
        el?.isContentEditable ||
        /^(INPUT|SELECT|TEXTAREA)$/i.test(el?.tagName ?? '') ||
        el?.getAttribute?.('role') === 'textbox'
      )
    })
    const scopes = [...this.frames]
      .reverse()
      .sort((a, b) => priority[b.scope] - priority[a.scope])
    scopes.push({ scope: 'global', swallow: false })
    const now = e.timeStamp
    const attempts =
      this.prefix.length && now - this.last < this.timeout
        ? [this.prefix.concat(k), [k]]
        : [[k]]
    this.prefix = []
    for (const path of attempts) {
      for (const frame of scopes) {
        for (const [binding, keys] of this.bindings) {
          if (
            (binding.scope ?? 'global') !== frame.scope ||
            !path.every((v, i) => keys[i] === v)
          )
            continue
          if (
            typing &&
            !binding.allowInInput &&
            !e.metaKey &&
            !e.ctrlKey &&
            !e.altKey
          )
            continue
          if (keys.length > path.length) {
            this.prefix = path
            this.last = now
          } else if (binding.run(e) === false) continue
          e.preventDefault()
          return true
        }
        if (frame.swallow) break
      }
    }
    return false
  }
  attach(window: Window) {
    this.detach?.()
    const listener = (e: KeyboardEvent) => {
      this.dispatch(e)
    }
    window.addEventListener('keydown', listener)
    this.detach = () => {
      window.removeEventListener('keydown', listener)
      this.prefix = []
    }
    return this.detach
  }
}
