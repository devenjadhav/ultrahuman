import { QueuedMessage } from '@ultrahuman/ui'
import { useStore } from 'zustand'
import { useMailbox, useErrorToast } from '../data/hooks'

export function MailboxErrors() {
  const mailbox = useMailbox()
  const failures = useStore(mailbox.store, (s) => s.retryableErrors)
  const { error, dismiss } = useErrorToast()
  return (
    <>
      {error && (
        <QueuedMessage type="error" duration={0} onClose={dismiss}>
          {error}
        </QueuedMessage>
      )}
      {failures.map((failure) => {
        const close = () => {
          if (
            document.activeElement
              ?.closest('.Notification')
              ?.contains(document.getElementById(failure.id))
          ) {
            const targets = document.querySelectorAll<HTMLElement>(
              '.ActionPane-floating-clickable, .ThreadList[role="grid"]',
            )
            Array.from(targets)
              .find((target) => target.getClientRects().length)
              ?.focus({ preventScroll: true })
          }
          mailbox.dismissError(failure.id)
        }
        return (
          <QueuedMessage
            key={failure.id}
            type="error"
            duration={0}
            autoHide
            onClose={close}
            actions={[
              {
                label: failure.actionLabel,
                onClick: () => {
                  close()
                  failure.retry()
                },
              },
            ]}
          >
            <span id={failure.id}>{failure.message}</span>
          </QueuedMessage>
        )
      })}
    </>
  )
}
