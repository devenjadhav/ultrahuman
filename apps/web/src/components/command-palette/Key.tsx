import { Key as UiKey } from '@ultrahuman/ui'
import { formatKeysForDisplay, type Platform } from '@ultrahuman/core/shortcuts'
export const platform: Platform = /mac|iphone|ipad/i.test(navigator.platform)
  ? 'mac'
  : /win/i.test(navigator.platform)
    ? 'windows'
    : 'linux'
export function Key({
  label,
  pane = false,
  highlight = false,
}: {
  label: string
  pane?: boolean
  highlight?: boolean
}) {
  const mac = platform === 'mac'
  const substitutions: Record<string, string> = {
    '⌘': mac ? '⌘' : 'ctrl',
    mod: mac ? '⌘' : 'ctrl',
    ctralt: mac ? 'control' : 'alt',
    ctrl: mac ? 'control' : 'ctrl',
    '⌃': 'control',
    '⇧': 'shift',
    '⌥': 'option',
    alt: mac ? 'option' : 'alt',
    backspace: mac ? 'delete' : 'backspace',
    delete: mac ? 'forward delete' : 'delete',
    escape: 'esc',
  }
  const value =
    substitutions[label.toLowerCase()] ??
    (label.length === 1
      ? label.toUpperCase() === 'I'
        ? 'i'
        : label.toUpperCase()
      : label.toLowerCase())
  return (
    <UiKey
      variant={pane ? 'shortcutsPane' : undefined}
      className={highlight ? 'Key-shortcutsPane-highlighted' : undefined}
    >
      {value}
    </UiKey>
  )
}
export function Keys({ combo }: { combo: string }) {
  return (
    <>
      {formatKeysForDisplay(combo, platform).map((label, i) => (
        <Key key={i} label={label} />
      ))}
    </>
  )
}
