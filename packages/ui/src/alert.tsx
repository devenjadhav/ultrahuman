import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Overlay, useModalFocus } from './layers'
import type { Action } from './feedback'
import { describeSequence } from '@ultrahuman/core/shortcuts'

export interface AlertAction extends Action {
  disabled?: boolean
  esc?: boolean
}
export interface AlertProps {
  title: ReactNode
  children?: ReactNode
  text?: string
  actions?: readonly AlertAction[]
  open?: boolean
  onClose?: () => void
  onUndo?: () => void
  onEscape?: () => void
  preventDismiss?: boolean
  easyCopy?: boolean
  wide?: boolean
  scrollable?: boolean
  userSelectable?: boolean
  tag?: ReactNode
  image?: string
  subtext?: ReactNode
}
export function Alert({ open = true, ...props }: AlertProps) {
  return open ? <AlertPanel {...props} /> : null
}
function AlertPanel({
  title,
  children,
  text,
  actions,
  onClose,
  onUndo,
  onEscape,
  preventDismiss,
  easyCopy,
  wide,
  scrollable,
  userSelectable,
  tag,
  image,
  subtext,
}: AlertProps) {
  const [closed, setClosed] = useState(false),
    [selected, setSelected] = useState(0)
  const id = useId()
  const dismiss = () => {
    setClosed(true)
    onClose?.()
  }
  const escape = () => {
    for (const action of actions ?? [])
      if (action.esc && !action.disabled) action.onClick()
    if (!preventDismiss) {
      dismiss()
      onEscape?.()
    }
  }
  const panel = useModalFocus(!closed, escape)
  const choices = actions ?? [{ label: 'OK', onClick: () => {} }]
  const active = Math.min(selected, choices.length - 1)
  const perform = (index: number) => {
    const action = choices[index]
    if (action && !action.disabled) {
      action.onClick()
      dismiss()
    }
  }
  function navigate(e: KeyboardEvent) {
    const key = e.key.toLowerCase(),
      modified = e.metaKey || e.ctrlKey
    if (modified && (key === 'r' || key === 'l')) return
    if (modified && key === 'c') {
      if (easyCopy && !window.getSelection()?.toString()) {
        e.preventDefault()
        void navigator.clipboard
          ?.writeText(
            text ??
              panel.current?.querySelector('.Alert-text')?.textContent ??
              '',
          )
          .catch(() => {})
      }
      return
    }
    e.stopPropagation()
    const stops = [
      ...(panel.current?.querySelectorAll<HTMLElement>(
        '[data-alert-tab-stop]',
      ) ?? []),
    ]
    const focus = panel.current?.ownerDocument.activeElement as HTMLElement
    if (key === 'escape') {
      e.preventDefault()
      escape()
      return
    }
    if (key === 'z' && onUndo) {
      e.preventDefault()
      onUndo()
      return
    }
    if (key === 'enter' || key === ' ') {
      e.preventDefault()
      if (stops.includes(focus)) focus.click()
      else perform(active)
      return
    }
    if ((key === 'arrowleft' || key === 'arrowright') && choices.length > 1) {
      e.preventDefault()
      const index =
        (active + (key === 'arrowleft' ? 1 : -1) + choices.length) %
        choices.length
      setSelected(index)
      panel.current?.focus()
    }
    if (key === 'tab') {
      e.preventDefault()
      const order = [
        ...choices.map((_, i) => i).slice(0, 1),
        ...choices
          .map((_, i) => i)
          .slice(1)
          .reverse(),
        ...stops,
      ]
      const current = stops.includes(focus) ? focus : active
      const next =
        order[
          (order.indexOf(current) + (e.shiftKey ? -1 : 1) + order.length) %
            order.length
        ]
      if (typeof next === 'number') {
        setSelected(next)
        panel.current?.focus()
      } else next?.focus()
    }
  }
  return (
    <Overlay
      open={!closed}
      onClose={preventDismiss ? undefined : dismiss}
      className="Alert-container-overlay"
    >
      <div
        className="Alert-container"
        onClick={(e) => {
          if (e.target === e.currentTarget && !preventDismiss) dismiss()
        }}
      >
        <div
          ref={panel}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={id}
          tabIndex={-1}
          onKeyDown={navigate}
          className={[
            'Alert',
            wide && 'Alert-wide',
            scrollable && 'Alert-scrollable',
            !choices.length && 'Alert-noActions',
            (userSelectable || easyCopy) && 'Alert-user-selectable',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {tag && <div className="Alert-tag">{tag}</div>}
          <div id={id} className="Alert-title">
            {title}
          </div>
          {children && <div className="Alert-text">{children}</div>}
          {text && (
            <div className="Alert-text" style={{ whiteSpace: 'pre-line' }}>
              {text}
            </div>
          )}
          {image && (
            <img
              className="Alert-image"
              alt={typeof title === 'string' ? title : 'Alert'}
              src={image}
            />
          )}
          {(subtext || easyCopy) && (
            <span className="Alert-subtext">
              {subtext ?? 'Press ' + describeSequence('mod+c') + ' to copy'}
            </span>
          )}
          {!!choices.length && (
            <div className="Alert-action-container">
              {choices.map((a, i) => (
                <button
                  type="button"
                  key={i}
                  className={[
                    'Alert-action',
                    active === i && 'selected',
                    i > 0 && 'isSecondary',
                    i === 2 && 'floatLeft',
                    a.disabled && 'disabled',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={a.disabled}
                  onFocus={() => setSelected(i)}
                  onClick={() => perform(i)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Overlay>
  )
}
