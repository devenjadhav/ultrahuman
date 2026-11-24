import type { Message } from '@ultrahuman/core'
import type { Mailbox } from '../../data/store'
import { splitQuotedHtml, splitQuotedText, textToHtml } from './mail-render.js'

function splitBody(m: Message) {
  if (m.bodyHtml) return splitQuotedHtml(m.bodyHtml)
  const { visible, quoted } = splitQuotedText(m.bodyText ?? '')
  return {
    visible: textToHtml(visible),
    quoted: quoted ? textToHtml(quoted) : '',
  }
}

// Detail refreshes can replace the message object without changing its body.
// Keep only the most recent split per mailbox, including across reader remounts.
const lastSplit = new WeakMap<Mailbox, {
  html?: string
  text?: string
  parts: ReturnType<typeof splitBody>
}>()
export function bodyParts(m: Message, mailbox: Mailbox) {
  const last = lastSplit.get(mailbox)
  if (last && last.html === m.bodyHtml && last.text === m.bodyText) return last.parts
  const parts = splitBody(m)
  lastSplit.set(mailbox, { html: m.bodyHtml, text: m.bodyText, parts })
  return parts
}

// Parsing a large newsletter on Enter can consume several frames. Prepare only
// the highlighted last message off-thread. Opening early uses the synchronous path.
export function prepareBodyParts(message: Message, mailbox: Mailbox, signal: AbortSignal) {
  const html = message.bodyHtml
  if (!html || html.length < 32 * 1024 || signal.aborted || typeof Worker === 'undefined') return
  const previous = lastSplit.get(mailbox)
  if (previous?.html === html && previous.text === message.bodyText) return
  let worker: Worker
  try {
    worker = new Worker(new URL('./quote.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return // Workers may be disabled by the host.
  }
  const stop = () => {
    worker.terminate()
    signal.removeEventListener('abort', stop)
  }
  signal.addEventListener('abort', stop, { once: true })
  worker.onerror = stop
  worker.onmessage = ({ data }: MessageEvent<ReturnType<typeof splitBody>>) => {
    if (!signal.aborted && lastSplit.get(mailbox) === previous)
      lastSplit.set(mailbox, { html, text: message.bodyText, parts: data })
    stop()
  }
  worker.postMessage(html)
}
