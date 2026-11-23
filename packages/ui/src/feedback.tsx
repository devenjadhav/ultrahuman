import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { IconX } from './icons/IconX'
import { darkScope } from './theme'

export interface Action {
  label: string
  onClick: () => void
}
export function Notification({
  children,
  type = 'info',
  actions = [],
  onClose,
  progress,
}: {
  children: ReactNode
  type?: 'info' | 'error' | 'send' | 'success'
  actions?: readonly Action[]
  onClose?: () => void
  progress?: number
}) {
  return (
    <div className="Notification" role="status">
      <div className="Notification-transition-layer">
        <div className={'Notification-content ' + type}>
          <div className="Notification-status">
            <div className="Notification-text">{children}</div>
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
  children: ReactNode
  title?: ReactNode
  color?: 'red' | 'purple' | 'slate' | 'green' | 'gradient'
  duration?: number
  onUndo?: () => void
  onClose?: () => void
}
export function MessageBar({
  children,
  title,
  color,
  duration = 0,
  onUndo,
  onClose,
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
  return (
    <div
      role="status"
      className={'MessageBar' + (color ? ' MessageBar-color-' + color : '')}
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
const ToastContext = createContext<
  ((toast: MessageBarProps) => void) | undefined
>(undefined)
export function useMessageBar() {
  const enqueue = useContext(ToastContext)
  if (!enqueue) throw new Error('useMessageBar requires a MessageBarProvider')
  return enqueue
}
export function MessageBarProvider({
  children,
  maxVisible = 3,
}: {
  children: ReactNode
  maxVisible?: number
}) {
  const [queue, setQueue] = useState<Toast[]>([]),
    sequence = useRef(0)
  const enqueue = useCallback((toast: MessageBarProps) => {
    const item = { duration: 8000, ...toast, id: sequence.current++ }
    setQueue((current) => [...current, item])
  }, [])
  return (
    <ToastContext.Provider value={enqueue}>
      {children}
      <div className="NotificationsStack" {...darkScope}>
        {queue.slice(0, Math.max(1, maxVisible)).map((t) => (
          <MessageBar
            {...t}
            key={t.id}
            onClose={() => {
              setQueue((current) => current.filter((row) => row.id !== t.id))
              t.onClose?.()
            }}
          />
        ))}
      </div>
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
  return (
    <aside className="RightPane-nudge">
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
        <button aria-label="Dismiss" className="Nudge-close" onClick={onClose}>
          <IconX size={12} />
        </button>
      )}
    </aside>
  )
}
export function Alert({
  title,
  children,
  actions = [],
  wide = false,
}: {
  title: ReactNode
  children: ReactNode
  actions?: readonly Action[]
  wide?: boolean
}) {
  return (
    <div
      role="alert"
      className={`Alert ${wide ? 'Alert-wide' : ''} ${actions.length ? '' : 'Alert-noActions'}`}
    >
      <div className="Alert-title">{title}</div>
      <div className="Alert-text">{children}</div>
      {actions.length > 0 && (
        <div className="Alert-action-container">
          {actions.map((a) => (
            <button
              type="button"
              className="Alert-action"
              key={a.label}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
