import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Keys, IconButton } from './controls'
import { IconX } from './icons/IconX'
import { layerTarget } from './portal'
import { IconLegacyLeftChevron } from './icons/IconLegacyLeftChevron'
import { darkScope, useTheme } from './theme'

export function Overlay({
  children,
  open = true,
  onClose,
  darker = false,
  className = '',
  container,
}: {
  children: ReactNode
  open?: boolean
  onClose?: () => void
  darker?: boolean
  className?: string
  container?: HTMLElement
}) {
  const layer = useRef<HTMLDivElement>(null)
  const [retained, setRetained] = useState(open)
  useLayoutEffect(() => {
    const node = layer.current
    if (!node) return
    setRetained(true)
    const prefix = open ? 'Overlay-transition-enter' : 'Overlay-transition-exit'
    node.classList.add(prefix)
    // Commit the starting opacity before applying the transition target.
    node.getBoundingClientRect()
    node.classList.add(prefix + '-active')
    const timer = setTimeout(() => {
      node.classList.remove(prefix, prefix + '-active')
      if (!open) setRetained(false)
    }, 250)
    return () => {
      clearTimeout(timer)
      node.classList.remove(prefix, prefix + '-active')
    }
  }, [open])
  return open || retained
    ? createPortal(
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose?.()
          }}
          ref={layer}
          className={'Overlay centerContent ' + className}
          aria-hidden={open ? undefined : true}
          style={open ? undefined : { pointerEvents: 'none' }}
          {...(open ? {} : { inert: '' })}
        >
          {!className.includes('origin-modal-container') && (
            <div
              className={'Overlay-backdrop' + (darker ? ' Overlay-darker' : '')}
              aria-hidden="true"
              onClick={onClose}
            />
          )}
          {children}
        </div>,
        container ?? layerTarget('modal'),
      )
    : null
}
const stacks = new WeakMap<Document, HTMLElement[]>()
const tabbables =
  'button:not([disabled]), input:not([disabled]):not([type=hidden]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex], [contenteditable=true]'
function focusable(panel: HTMLElement) {
  return [...panel.querySelectorAll<HTMLElement>(tabbables)].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.closest('[hidden],[inert],[aria-hidden=true],fieldset:disabled') &&
      !(
        el instanceof HTMLInputElement &&
        el.type === 'radio' &&
        !el.checked &&
        Array.from(
          panel.querySelectorAll<HTMLInputElement>('input[type=radio]:checked'),
        ).some((radio) => radio.name === el.name)
      ) &&
      el.ownerDocument.defaultView?.getComputedStyle(el).display !== 'none',
  )
}
export function useModalFocus(
  open: boolean,
  onClose: () => void,
  container?: HTMLElement,
  layoutKey: string | boolean = false,
) {
  const panel = useRef<HTMLDivElement>(null),
    close = useRef(onClose)
  const restore = useRef<HTMLElement | null>(null)
  close.current = onClose
  useLayoutEffect(() => {
    const node = panel.current
    if (!open) {
      if (restore.current?.isConnected) restore.current.focus()
      restore.current = null
      return
    }
    if (!node) return
    const doc = node.ownerDocument,
      previous = doc.activeElement as HTMLElement | null
    const stack = stacks.get(doc) ?? []
    stacks.set(doc, stack)
    stack.push(node)
    const focusFirst = () => (focusable(node)[0] ?? node).focus()
    focusFirst()
    const key = (e: globalThis.KeyboardEvent) => {
      if (stack.at(-1) !== node || e.defaultPrevented) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close.current()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        if (!e.repeat) {
          const primary =
            node.querySelector<HTMLButtonElement>(
              'button.primaryAction:not(:disabled),button.isPrimary:not(:disabled)',
            ) ??
            node.querySelector<HTMLButtonElement>(
              'button.Dialog-action:not(.isSecondary):not(.isTertiary):not(:disabled),button.origin-button-primary:not(:disabled)',
            )
          primary?.click()
        }
        return
      }
      if (e.key !== 'Tab') return
      const targets = focusable(node),
        first = targets[0],
        last = targets.at(-1)
      if (!first || !last) {
        e.preventDefault()
        node.focus()
        return
      }
      if (
        e.shiftKey &&
        (doc.activeElement === first || doc.activeElement === node)
      ) {
        e.preventDefault()
        last.focus()
      }
      if (!e.shiftKey && doc.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    const focus = (event: FocusEvent) => {
      if (stack.at(-1) === node && !node.contains(event.target as Node))
        focusFirst()
    }
    doc.addEventListener('keydown', key)
    doc.addEventListener('focusin', focus)
    return () => {
      const top = stack.at(-1) === node
      stack.splice(stack.indexOf(node), 1)
      doc.removeEventListener('keydown', key)
      doc.removeEventListener('focusin', focus)
      if (top && previous?.isConnected) {
        restore.current = previous
        previous.focus()
      }
    }
  }, [open, container, layoutKey])
  return panel
}

export interface DialogProps {
  open?: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
  className?: string
  size?: 'small' | 'medium' | 'large'
  variant?: 'mail' | 'origin'
  onEscape?: () => void
  onBackdropClick?: () => void
  'data-origin-mode'?: 'light' | 'dark'
  preview?: ReactNode
  tag?: ReactNode
  closeGoesBack?: boolean
  offline?: boolean
  hideClose?: boolean
  container?: HTMLElement
}
export function Dialog({
  open = true,
  onClose,
  title,
  children,
  footer,
  className = '',
  size = 'medium',
  variant = 'mail',
  hideClose,
  preview,
  tag,
  closeGoesBack,
  offline,
  onEscape,
  onBackdropClick,
  'data-origin-mode': explicitMode,
  container,
}: DialogProps) {
  const { theme } = useTheme()
  const mode = explicitMode ?? (theme === 'carbon' ? 'light' : undefined)
  const id = useId()
  const panel = useModalFocus(
    open,
    onEscape ?? onClose,
    container,
    preview ? 'preview' : variant,
  )
  if (variant === 'origin' && !preview) {
    return (
      <Overlay
        open={open}
        className="origin-modal-container"
        container={container}
        onClose={onBackdropClick ?? onClose}
      >
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={id}
          tabIndex={-1}
          data-dialog-id={id}
          className="origin-modal-overlay"
        >
          <div
            className={
              'origin-modal-content origin-modal-' +
              (size === 'small' ? 'small' : 'medium')
            }
          >
            <div className="origin-modal-header" id={id}>
              {title}
              {tag}
            </div>
            {!hideClose && (
              <div className="origin-modal-close-button">
                <IconButton label="Close" icon={<IconX />} onClick={onClose} />
              </div>
            )}
            <div className="origin-modal-body">{children}</div>
            {footer && <div className="origin-modal-footer">{footer}</div>}
          </div>
        </div>
      </Overlay>
    )
  }
  const dialog = (
    <div
      ref={preview ? undefined : panel}
      data-origin-mode={mode}
      data-origin-theme={mode ? 'superhuman' : undefined}
      role={preview ? undefined : 'dialog'}
      aria-modal="true"
      aria-labelledby={id}
      data-dialog-id={id}
      tabIndex={-1}
      className={`Dialog ${preview ? 'CreateUpdateAutoLabelDialog' : ''} ${offline ? 'Dialog-offline' : ''} ${footer ? 'Dialog-with-sticky-footer' : ''} ${className}`}
      data-size={size}
    >
      <div className="Dialog-scrollable">
        <div className="Dialog-content">
          <div className="Dialog-header-tag-container">
            <div
              className="Dialog-header"
              role="heading"
              aria-level={1}
              id={id}
            >
              {title}
            </div>
            {tag}
          </div>
          {!hideClose && (
            <button
              className="Dialog-close"
              type="button"
              aria-label={closeGoesBack ? 'Back' : 'Close'}
              onClick={onClose}
            >
              <span className="Close Close-clickable">
                {closeGoesBack ? (
                  <span className="Dialog-back-icon">
                    <IconLegacyLeftChevron />
                  </span>
                ) : (
                  <span className="Close-icon" />
                )}
              </span>
            </button>
          )}
          {children}
        </div>
      </div>
      {footer && <div className="Dialog-footer">{footer}</div>}
    </div>
  )
  return (
    <Overlay
      open={open}
      container={container}
      onClose={onBackdropClick ?? onClose}
    >
      {preview ? (
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={id}
          tabIndex={-1}
          className="CreateUpdateAutoLabelDialog-container Dialog-container Dialog-with-preview"
        >
          {dialog}
          <div className="Dialog-thread-preview-container">
            <div className="Dialog-thread-preview">{preview}</div>
          </div>
        </div>
      ) : (
        dialog
      )}
    </Overlay>
  )
}
export function ConfirmationDialog({
  onConfirm,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  ...props
}: Omit<DialogProps, 'footer'> & {
  onConfirm: () => void
  confirmLabel?: string
  cancelLabel?: string
}) {
  return (
    <Dialog
      {...props}
      footer={
        <div className="Dialog-action-container">
          <button
            type="button"
            className="Dialog-action isSecondary"
            onClick={props.onClose}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="Dialog-action isPrimary primaryAction"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      }
    />
  )
}

type Placement = 'top' | 'right' | 'bottom' | 'left'
export function Tooltip({
  children,
  content,
  shortcut,
  placement = 'top',
  delay = 100,
  leaveDelay = 150,
}: {
  children: ReactNode
  content: ReactNode
  shortcut?: string
  placement?: Placement
  leaveDelay?: number
  delay?: number
}) {
  const anchor = useRef<HTMLSpanElement>(null),
    tip = useRef<HTMLDivElement>(null),
    id = useId()
  const timer = useRef<ReturnType<typeof setTimeout>>(),
    [open, setOpen] = useState(false),
    [position, setPosition] = useState<CSSProperties>({})
  const show = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(true), delay)
  }
  const pointer = useRef({ x: 0, y: 0 })
  const enter = (event: React.MouseEvent) => {
    const sample = (prev: typeof pointer.current) => {
      timer.current = setTimeout(() => {
        const current = pointer.current
        if (Math.hypot(current.x - prev.x, current.y - prev.y) < 7)
          setOpen(true)
        else sample(current)
      }, delay)
    }
    clearTimeout(timer.current)
    pointer.current = { x: event.clientX, y: event.clientY }
    sample(pointer.current)
  }
  const leave = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOpen(false), leaveDelay)
  }
  const hide = () => {
    clearTimeout(timer.current)
    setOpen(false)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  useLayoutEffect(() => {
    const target = anchor.current,
      popup = tip.current
    if (!open || !target || !popup) return
    const trigger = target.querySelector<HTMLElement>(tabbables) ?? target
    const descriptions =
      trigger.getAttribute('aria-describedby')?.split(/\s+/).filter(Boolean) ??
      []
    trigger.setAttribute(
      'aria-describedby',
      [...new Set([...descriptions, id])].join(' '),
    )
    const win = target.ownerDocument.defaultView!
    const update = () => {
      const a = target.getBoundingClientRect(),
        b = popup.getBoundingClientRect()
      let left = a.left + (a.width - b.width) / 2,
        top = a.top + (a.height - b.height) / 2
      if (placement === 'top') top = a.top - b.height
      if (placement === 'bottom') top = a.bottom
      if (placement === 'left') left = a.left - b.width
      if (placement === 'right') left = a.right
      setPosition({
        position: 'fixed',
        top: Math.max(0, Math.min(win.innerHeight - b.height, top)),
        left: Math.max(0, Math.min(win.innerWidth - b.width, left)),
      })
    }
    update()
    win.addEventListener('scroll', update, true)
    win.addEventListener('resize', update)
    return () => {
      const remaining = (trigger.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter((key) => key && key !== id)
      if (remaining.length)
        trigger.setAttribute('aria-describedby', remaining.join(' '))
      else trigger.removeAttribute('aria-describedby')
      win.removeEventListener('scroll', update, true)
      win.removeEventListener('resize', update)
    }
  }, [open, placement, content, shortcut])
  return (
    <span
      ref={anchor}
      onMouseEnter={enter}
      onMouseMove={(e) => {
        pointer.current = { x: e.clientX, y: e.clientY }
      }}
      onMouseLeave={leave}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(e) => {
        if (e.key === 'Escape') hide()
      }}
    >
      {children}
      {open &&
        anchor.current &&
        createPortal(
          <div
            {...darkScope}
            onMouseEnter={() => clearTimeout(timer.current)}
            onMouseLeave={leave}
            ref={tip}
            id={id}
            role="tooltip"
            className={'Tooltip placement-' + placement}
            style={position}
          >
            <div className="Tooltip-inner">
              {content}
              {shortcut && (
                <>
                  {' '}
                  <Keys shortcut={shortcut} />
                </>
              )}
            </div>
          </div>,
          layerTarget('tethered', anchor.current.ownerDocument),
        )}
    </span>
  )
}
