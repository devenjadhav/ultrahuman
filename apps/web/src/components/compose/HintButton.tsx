import type { ReactNode } from 'react'
import { Key, Tooltip } from '@ultrahuman/ui'
import { keyLabel } from './BodyEditor'
export function HintButton({
  label,
  shortcut,
  description,
  pressed,
  disabled,
  children,
  className = '',
  onClick,
}: {
  label: string
  shortcut?: string
  pressed?: boolean
  disabled?: boolean
  description?: string
  children: ReactNode
  className?: string
  onClick: () => void
}) {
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
  const keys = (s: string) => s.split(' ').map((k, i) => <Key key={i}>{k}</Key>)
  const content =
    label === 'Expand recipients' ? (
      ['To', 'Cc', 'Bcc', 'Subject'].map((name, i) => (
        <span className="KeyCode" key={name}>
          {name} {keys(keyLabel('shift+' + 'ocbs'[i]))}
        </span>
      ))
    ) : (
      <>
        <span className="KeyCode">
          {title} {shortcut && keys(shortcut)}
        </span>
        {description && <small>{description}</small>}
      </>
    )
  return (
    <Tooltip content={content} delay={300}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        className={'ComposeHint ' + className}
        onClick={onClick}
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
      </button>
    </Tooltip>
  )
}
