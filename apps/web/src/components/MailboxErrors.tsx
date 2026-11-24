import { Alert, QueuedMessage } from '@ultrahuman/ui'
import { useStore } from 'zustand'
import { useMailbox, useErrorToast } from '../data/hooks'

function focusMailbox() {
  const targets = document.querySelectorAll<HTMLElement>(
    '.ActionPane-floating-clickable, .ThreadList[role="grid"]',
  )
  Array.from(targets)
    .find((target) => target.getClientRects().length)
    ?.focus({ preventScroll: true })
}

export function MailboxErrors({ returnFocus = focusMailbox }: { returnFocus?: () => void }) {
  const mailbox = useMailbox()
  const offlineAlert = useStore(mailbox.store, (s) => s.offlineAlert)
  const failures = useStore(mailbox.store, (s) => s.retryableErrors)
  const { error, dismiss } = useErrorToast()
  return (
    <>
      {offlineAlert && (
        <Alert
          title="Sorry!"
          text="We're working hard to make Superhuman Mail fully function offline. In the meantime, please check your internet connection and try again."
          onClose={() => {
            mailbox.store.setState({ offlineAlert: false })
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) focusMailbox()
            })
          }}
        />
      )}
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
            returnFocus()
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
