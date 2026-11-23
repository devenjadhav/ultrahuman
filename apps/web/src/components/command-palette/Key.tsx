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
    <span
      className={[
        'Key',
        pane && 'Key-shortcutsPane',
        highlight && 'Key-shortcutsPane-highlighted',
        value === 'then' && 'Key-sequence-divider',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="Key-inner">{value}</span>
    </span>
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
