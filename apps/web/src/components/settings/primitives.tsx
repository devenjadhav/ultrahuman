import { useStore } from 'zustand'
import { preferences } from '../../data/preferences'
import { appearance } from './theme'
import type { ReactNode } from 'react'
import { Dialog as UiDialog, Toggle as UiToggle } from '@ultrahuman/ui'
export function Dialog({
  title,
  children,
  close,
  className = '',
  light = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  className?: string
  light?: boolean
}) {
  const theme = useStore(preferences, appearance)
  return (
    <UiDialog
      title={title}
      onClose={close}
      className={'uh-settings ' + className}
      data-origin-mode={light || theme === 'carbon' ? 'light' : undefined}
    >
      {children}
    </UiDialog>
  )
}
export function Toggle({
  label,
  checked,
  onChange,
  title,
  disabled = false,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  title?: string
  disabled?: boolean
}) {
  return (
    <div className="Footer-row">
      <UiToggle
        size="small"
        label={label}
        checked={checked}
        title={title}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </div>
  )
}
export function Actions({ children }: { children: ReactNode }) {
  return <div className="Dialog-action-container">{children}</div>
}
