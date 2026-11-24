import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEventHandler,
} from 'react'
import { createPortal } from 'react-dom'
import { layerTarget } from './portal'
import { IconX } from './icons/IconX'
import { darkScope } from './theme'

export interface Action {
  autoFocus?: boolean
  onKeyDown?: KeyboardEventHandler<HTMLButtonElement>
  label: string
  onClick: () => void
}
export function Notification({
  children,
  type = 'info',
  actions = [],
  onClose,
  progress,
  autoHide = false,
  onTimeout,
  countdown,
}: {
  children: ReactNode
  type?:
    | 'info'
    | 'error'
    | 'send'
    | 'success'
    | 'file'
    | 'markDone'
    | 'gmtz'
    | 'default'
    | 'recurring'
  actions?: readonly Action[]
  onClose?: () => void
  progress?: number
  autoHide?: boolean
  onTimeout?: () => void
  countdown?: number
}) {
  const [hover, setHover] = useState(false),
    [fade, setFade] = useState(false),
    [hidden, setHidden] = useState(false)
  const timeout = useRef(onTimeout)
  timeout.current = onTimeout
  useEffect(() => {
    if (!autoHide || hidden || hover) return
    const fadeTimer = setTimeout(() => setFade(true), 8000)
    const removeTimer = setTimeout(() => {
      setHidden(true)
      timeout.current?.()
    }, 10000)
    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(removeTimer)
    }
  }, [hover, hidden, autoHide])
  if (hidden) return null
  return (
    <div
      className={'Notification' + (fade ? ' Notification-animate-out' : '')}
      role="status"
      onKeyDown={(event) => {
        // Let the focused button activate without running the underlying mailbox shortcut.
        if (
          (event.key === 'Enter' || event.key === ' ') &&
          (event.target as Element).closest('button')
        )
          event.stopPropagation()
      }}
      onMouseEnter={() => {
        setHover(true)
        setFade(false)
      }}
      onMouseLeave={() => setHover(false)}
    >
      <div className="Notification-transition-layer">
        <div className={'Notification-content ' + type}>
          <div className="Notification-status">
            <div className="Notification-text">{children}</div>
            {countdown !== undefined && (
              <span className="Notification-text-percentage" aria-hidden="true">
                {countdown}s
              </span>
            )}
            {progress != null && progress < 100 && (
              <span className="Notification-text-percentage">
                {Math.floor(progress)}%
              </span>
            )}
          </div>
          {actions.length > 0 && (
            <div className={'Notification-actions ' + type}>
              {actions.map((a) => (
                <button
                  type="button"
                  className="Notification-action"
                  key={a.label}
                  autoFocus={a.autoFocus}
                  onKeyDown={a.onKeyDown}
                  onClick={a.onClick}
                >
                  {a.label}
                </button>
              ))}
            </div>
          )}
          {onClose && (
            <button
              type="button"
              className="Notification-closeIcon-container"
              aria-label="Dismiss"
              onClick={onClose}
            >
              <span className="Notification-closeIcon">
                <IconX size={12} />
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
export interface MessageBarProps {
  type?: Parameters<typeof Notification>[0]['type']
  actions?: readonly Action[]
  dismissible?: boolean
  children: ReactNode
  title?: ReactNode
  color?: 'red' | 'purple' | 'slate' | 'green' | 'gradient'
  presentation?: 'banner' | 'toast'
  /** Fade using the Notification controller instead of a countdown. */
  autoHide?: boolean
  align?: 'left' | 'center'
  onClick?: () => void
  duration?: number
  /** Absolute deadline for queued actions backed by an expiring ticket. */
  expiresAt?: number
  onUndo?: () => void
  onClose?: () => void
}
export function MessageBar({
  children,
  title,
  color,
  duration = 0,
  presentation = 'banner',
  autoHide = false,
  align,
  onClick,
  onUndo,
  onClose,
  actions = [],
  type,
  dismissible = true,
}: MessageBarProps) {
  const [closed, setClosed] = useState(false),
    [hover, setHover] = useState(false),
    [focus, setFocus] = useState(false)
  const [seconds, setSeconds] = useState(Math.ceil(duration / 1000))
  const remaining = useRef(duration),
    closeCallback = useRef(onClose)
  closeCallback.current = onClose
  const close = useCallback(() => {
    setClosed(true)
    closeCallback.current?.()
  }, [])
  useEffect(() => {
    remaining.current = duration
    setSeconds(Math.ceil(duration / 1000))
  }, [duration])
  useEffect(() => {
    if (closed || duration <= 0 || hover || focus) return
    const deadline = Date.now() + remaining.current
    const timer = setTimeout(close, remaining.current)
    const tick = setInterval(
      () => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))),
      100,
    )
    return () => {
      remaining.current = Math.max(0, deadline - Date.now())
      clearInterval(tick)
      clearTimeout(timer)
    }
  }, [closed, duration, hover, focus, close])
  if (closed) return null
  if (presentation === 'toast')
    return (
      <div
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onFocus={() => setFocus(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
        }}
      >
        <Notification
          autoHide={autoHide && !focus}
          onTimeout={close}
          countdown={duration > 0 ? seconds : undefined}
          type={type}
          onClose={dismissible ? close : undefined}
          actions={
            onUndo
              ? [
                  {
                    label: 'Undo',
                    onClick: () => {
                      onUndo()
                      close()
                    },
                  },
                  ...actions,
                ]
              : actions
          }
        >
          {title}
          {title ? ' ' : null}
          {children}
        </Notification>
      </div>
    )
  return (
    <div
      role="status"
      className={
        'MessageBar' +
        (color ? ' MessageBar-color-' + color : '') +
        (align === 'center' ? ' MessageBar-align-center' : '') +
        (onClick ? ' isClickable' : '')
      }
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
      }}
    >
      {title && <span className="MessageBar-title">{title}</span>}
      <span className="MessageBar-description">{children}</span>
      {onUndo && (
        <button
          className="Notification-action"
          onClick={() => {
            onUndo()
            close()
          }}
        >
          Undo
        </button>
      )}
      {duration > 0 && (
        <span aria-hidden="true" className="Notification-text-percentage">
          {seconds}s
        </span>
      )}
      {onClose && (
        <button
          className="MessageBar-close"
          aria-label="Dismiss"
          onClick={close}
        >
          <IconX className="MessageBar-close-icon" size={12} />
        </button>
      )}
    </div>
  )
}
type Toast = MessageBarProps & { id: number }
interface ToastHandle {
  update(props: MessageBarProps): void
  remove(): void
}
const ToastContext = createContext<
  ((toast: MessageBarProps) => ToastHandle) | undefined
>(undefined)

// A controlled notification shares the queue while its originating surface
// owns the lifetime (for example, a postponed send with a live Undo ticket).
export function QueuedMessage(props: MessageBarProps) {
  const enqueue = useContext(ToastContext)
  const handle = useRef<ToastHandle>()
  const latest = useRef(props)
  latest.current = props
  useLayoutEffect(() => {
    if (!enqueue) return
    handle.current = enqueue(latest.current)
    return () => handle.current?.remove()
  }, [enqueue])
  useLayoutEffect(() => {
    handle.current?.update(props)
  }, [props])
  return enqueue ? null : (
    <MessageBarProvider>
      <QueuedMessage {...props} />
    </MessageBarProvider>
  )
}

export function useMessageBar() {
  const enqueue = useContext(ToastContext)
  if (!enqueue) throw new Error('useMessageBar requires a MessageBarProvider')
  return enqueue
}
export function MessageBarProvider({
  children,
  maxVisible = 3,
  undoKeys = false,
  statusBarVisible = false,
}: {
  children: ReactNode
  maxVisible?: number
  statusBarVisible?: boolean
  undoKeys?: boolean
}) {
  const [queue, setQueue] = useState<Toast[]>([]),
    sequence = useRef(0)
  const enqueue = useCallback((toast: MessageBarProps) => {
    const item = { duration: 8000, ...toast, id: sequence.current++ }
    setQueue((current) => [...current, item])
    return {
      update(props: MessageBarProps) {
        setQueue((rows) =>
          rows.map((row) =>
            row.id === item.id
              ? { duration: 8000, ...props, id: item.id }
              : row,
          ),
        )
      },
      remove() {
        setQueue((rows) => rows.filter((row) => row.id !== item.id))
      },
    }
  }, [])
  useEffect(() => {
    const next = Math.min(...queue.map((item) => item.expiresAt ?? Infinity))
    if (!Number.isFinite(next)) return
    const timer = setTimeout(
      () => {
        const expired = queue.filter(
          (item) =>
            item.expiresAt !== undefined && item.expiresAt <= Date.now(),
        )
        const ids = new Set(expired.map((item) => item.id))
        setQueue((items) => items.filter((item) => !ids.has(item.id)))
        for (const item of expired) item.onClose?.()
      },
      Math.max(0, next - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [queue])
  useEffect(() => {
    if (!undoKeys || !queue.length) return
    function key(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== 'z'
      )
        return
      const target = event.target as Element | null
      if (
        target?.closest?.(
          'input,textarea,[contenteditable=true],[role=dialog],[role=alertdialog]',
        )
      )
        return
      const toast = queue
        .slice(0, Math.max(1, maxVisible))
        .reverse()
        .find((item) => item.onUndo)
      if (!toast) return
      event.preventDefault()
      setQueue((items) => items.filter((item) => item.id !== toast.id))
      toast.onUndo?.()
      toast.onClose?.()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [undoKeys, queue, maxVisible])
  return (
    <ToastContext.Provider value={enqueue}>
      {children}
      {createPortal(
        <div
          className={'NotificationsStack' + (statusBarVisible ? ' isLayeredWithStatusBar' : '')}
          {...darkScope}
        >
          {queue.slice(0, Math.max(1, maxVisible)).map((t) => (
            <MessageBar
              {...t}
              key={t.id}
              presentation="toast"
              onClose={() => {
                setQueue((current) => current.filter((row) => row.id !== t.id))
                t.onClose?.()
              }}
            />
          ))}
        </div>,
        layerTarget('modal'),
      )}
    </ToastContext.Provider>
  )
}
export function Nudge({
  title,
  children,
  action,
  onClose,
}: {
  title?: ReactNode
  children: ReactNode
  action?: Action
  onClose?: () => void
}) {
  const [leaving, setLeaving] = useState(false)
  const finish = useRef(onClose)
  finish.current = onClose
  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => finish.current?.(), 1000)
    return () => clearTimeout(timer)
  }, [leaving])
  return (
    <aside
      className={'RightPane-nudge ' + (leaving ? 'slide-out' : 'slide-in')}
    >
      <div className="Nudge-container">
        <div className="Nudge-default-reminders">
          {title && <div className="Nudge-header">{title}</div>}
          <div>{children}</div>
          {action && (
            <button className="cta" onClick={action.onClick}>
              {action.label}
            </button>
          )}
        </div>
      </div>
      {onClose && (
        <button
          aria-label="Dismiss"
          className="Nudge-close"
          onClick={() => setLeaving(true)}
        >
          <IconX size={12} />
        </button>
      )}
    </aside>
  )
}
export { Alert, type AlertProps, type AlertAction } from './alert'

export function HintTooltip({
  children,
  className = '',
  leaving,
  closeLabel,
  onClose,
}: {
  children: ReactNode
  className?: string
  leaving?: boolean
  closeLabel: string
  onClose(): void
}) {
  return createPortal(
    <aside
      {...darkScope}
      role={leaving ? undefined : 'status'}
      aria-hidden={leaving || undefined}
      className={'Tooltip HintTooltip placement-bottom ' + className}
    >
      <div className="Tooltip-inner">
        {children}
        <button
          className="HintTooltip-close"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <span className="HintTooltip-close-icon" />
        </button>
      </div>
    </aside>,
    layerTarget('tooltip'),
  )
}
