import { useState } from 'react'
import { Dialog } from '@ultrahuman/ui'
import {
  ShareAvailability,
  type CalendarProvider,
} from '../../components/calendar'

export function composeFrame() {
  const frames = document.querySelectorAll<HTMLIFrameElement>(
    '.ComposeForm iframe[title="Message body"]',
  )
  return [...frames].find(
    (frame) => frame.getClientRects().length && !frame.closest('[hidden]'),
  )
}
// Squire owns selection, paste sanitation, undo and autosave. Use its existing
// clipboard entry point until ComposeCommands exposes BodyApi.insert directly.
export function pasteAvailability(
  frame: HTMLIFrameElement,
  html: string,
  text: string,
) {
  const doc = frame.contentDocument
  if (!doc?.querySelector('[contenteditable=true]')) return false
  const clipboardData = new DataTransfer()
  clipboardData.setData('text/html', html)
  clipboardData.setData('text/plain', text)
  doc.querySelector<HTMLElement>('[contenteditable=true]')?.focus()
  return !doc.dispatchEvent(
    new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData,
    }),
  )
}
export function AvailabilityDialog({
  provider,
  emails,
  onInsert,
  close,
}: {
  provider: CalendarProvider
  emails: string[]
  onInsert(html: string, text: string): boolean
  close(): void
}) {
  const [error, setError] = useState(false)
  return (
    <Dialog title="Share Availability" onClose={close}>
      <div className="CalendarSurface shell-availability">
        <ShareAvailability
          provider={provider}
          attendees={emails}
          onCancel={close}
          onInsert={(html, text) => {
            if (onInsert(html, text)) close()
            else setError(true)
          }}
        />
        {error && (
          <p role="alert">
            The draft editor is unavailable. Reopen the draft and try again.
          </p>
        )}
      </div>
    </Dialog>
  )
}
