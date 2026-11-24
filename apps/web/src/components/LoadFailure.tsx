import { QueuedMessage } from '@ultrahuman/ui'
import { useRef, useState } from 'react'

export function LoadFailure({
  className,
  message,
  retry,
}: {
  className?: string
  message: string
  retry: () => void
}) {
  const [dismissed, setDismissed] = useState(false)
  const restoreFocus = useRef(false)
  return dismissed ? (
    <p className={className}>
      {message}{' '}
      <button
        autoFocus={restoreFocus.current}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
        }}
        onClick={retry}
      >
        Retry
      </button>
    </p>
  ) : (
    <QueuedMessage
      type="error"
      duration={0}
      autoHide
      actions={[{ label: 'Retry', onClick: retry }]}
      onClose={() => {
        restoreFocus.current = !!document.activeElement?.closest('.Notification')
        setDismissed(true)
      }}
    >
      {message}
    </QueuedMessage>
  )
}
