import { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Attachment, Message } from '@ultrahuman/core'
import { useThreadRow, useRuntime } from '../../data/hooks'
import {
  CalendarInvite,
  type CalendarProvider,
} from '../../components/calendar'
import { resolveFiles } from '../../components/thread-pane/model'

// The current reader's React slot is at thread level. Attach each interactive
// card to its expanded message, including when that message collapses/reopens.
function InviteCard({
  message,
  file,
  provider,
}: {
  message: Message
  file: Attachment
  provider: CalendarProvider
}) {
  const [host, setHost] = useState<Element | null>(null)
  const [ics, setIcs] = useState('')
  useLayoutEffect(() => {
    const root = document.querySelector('.ThreadPaneView')
    if (!root) return
    function locate() {
      const article = Array.from(
        root!.querySelectorAll<HTMLElement>('.MessagePane'),
      ).find((el) => el.dataset.messageId === message.id)
      setHost(article?.querySelector('.MessagePane-iframe-wrapper') ?? null)
    }
    locate()
    const observer = new MutationObserver(locate)
    observer.observe(root, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [message.id])
  useEffect(() => {
    if (!host || !file.url || file.size > 1024 * 1024) return
    const abort = new AbortController()
    async function read() {
      const response = await fetch(file.url!, { signal: abort.signal })
      if (
        !response.ok ||
        Number(response.headers.get('content-length')) > 1024 * 1024
      )
        return
      const text = await response.text()
      if (!abort.signal.aborted && text.length <= 1024 * 1024) setIcs(text)
    }
    void read().catch(() => {}) // The reader keeps its attachment download on errors.
    return () => abort.abort()
  }, [host, file.url, file.size])
  return host && ics
    ? createPortal(
        <div className="shell-calendar-invite">
          <CalendarInvite provider={provider} ics={ics} />
        </div>,
        host,
      )
    : null
}
export function InviteCards({
  threadId,
  provider,
}: {
  threadId: string
  provider: CalendarProvider
}) {
  const thread = useThreadRow(threadId)
  const base = useRuntime().api.base
  return (
    <>
      {thread?.messages
        ?.filter((m) => !/^fwd:/i.test(m.subject))
        .map((message) => {
          const file = resolveFiles(message, base).find(
            (f) =>
              f.mimeType.split(';')[0]?.toLowerCase() === 'text/calendar' ||
              /\.ics$/i.test(f.filename),
          )
          return (
            file && (
              <InviteCard
                key={message.id + '/' + file.url}
                {...{ message, file, provider }}
              />
            )
          )
        })}
    </>
  )
}
