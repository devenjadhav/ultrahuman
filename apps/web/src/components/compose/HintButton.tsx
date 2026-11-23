import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { keyLabel } from './BodyEditor'

export function HintButton({
  label,
  shortcut,
  description,
  children,
  className = '',
  tabIndex,
  onClick,
}: {
  label: string
  shortcut?: string
  description?: string
  children: ReactNode
  className?: string
  tabIndex: number
  onClick: () => void
}) {
  const button = useRef<HTMLButtonElement>(null),
    timer = useRef<ReturnType<typeof setTimeout>>()
  const [rect, setRect] = useState<DOMRect | null>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  function hide() {
    clearTimeout(timer.current)
    setRect(null)
  }
  function show() {
    clearTimeout(timer.current)
    timer.current = setTimeout(
      () => setRect(button.current?.getBoundingClientRect() ?? null),
      300,
    )
  }
  const title =
    (
      {
        'Discard draft': 'Discard',
        'Insert snippet': 'Use Snippet Inline',
        'Pop in draft': 'Pop In',
        'Pop out draft': 'Pop Out',
      } as Record<string, string>
    )[label] ?? label
  const header = className.startsWith('ComposeFormButtons-'),
    icon = className.startsWith('ComposeForm-icon')
  const keys = (s: string) =>
    s.split(' ').map((k, i) => (
      <kbd className="Key" key={i}>
        {k}
      </kbd>
    ))
  return (
    <button
      ref={button}
      type="button"
      aria-label={label}
      className={'ComposeHint ' + className}
      tabIndex={tabIndex}
      onClick={() => {
        hide()
        onClick()
      }}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {header ? (
        <span className="ComposeFormButtons-focus">
          <span className="ComposeFormButtons-action ComposeFormButtons-action-default-size">
            {children}
          </span>
        </span>
      ) : icon ? (
        <span className="ComposeForm-icon-focus">
          <span className="ComposeForm-icon-icon">{children}</span>
        </span>
      ) : (
        children
      )}
      {rect &&
        createPortal(
          <span
            role="tooltip"
            className="Tooltip ComposeHintLayer"
            style={{
              left: Math.max(
                90,
                Math.min(window.innerWidth - 90, rect.x + rect.width / 2),
              ),
              top: rect.top - 4,
            }}
          >
            <span className="Tooltip-inner">
              {label === 'Expand recipients' ? (
                <>
                  {['To', 'Cc', 'Bcc', 'Subject'].map((name, i) => (
                    <span className="KeyCode" key={name}>
                      {name} {keys(keyLabel('shift+' + 'ocbs'[i]))}
                    </span>
                  ))}
                </>
              ) : (
                <>
                  <span className="KeyCode">
                    {title} {shortcut && keys(shortcut)}
                  </span>
                  {description && <small>{description}</small>}
                </>
              )}
            </span>
          </span>,
          button.current?.closest('[data-origin-theme]') ?? document.body,
        )}
    </button>
  )
}
