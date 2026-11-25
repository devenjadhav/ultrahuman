import type { Message } from '@ultrahuman/core'
import { imageAllowed, preferences } from '../../data/preferences'
import type { Mailbox } from '../../data/store'
import { findUnsubscribe } from './mail-render.js'
import type { inlineAttachmentMetadata } from './blockedImages'
import { resolveFiles, cidAttachmentKey } from './attachmentUrls'
import { splitMessageBody } from './splitMessageBody'

export type BodyParts = {
  attachmentKey?: string
  inlineMetadata?: ReturnType<typeof inlineAttachmentMetadata>
  visible: string
  quoted: string
  bodyHasUnsubscribe?: boolean
  hasBlockedImages?: boolean
  preparedDocument?: { blocked: boolean; dark: boolean; srcDoc: string }
}

export type PreparedBodyUpdate =
  | { parts: BodyParts }
  | { bodyHasUnsubscribe: boolean }
  | { preparedDocument: NonNullable<BodyParts['preparedDocument']> }

interface CachedSplit {
  html?: string
  text?: string
  parts: BodyParts
}
const lastSplit = new WeakMap<Mailbox, CachedSplit>()
// Earlier unread messages render before the highlighted conversation’s last message.
// Their synchronous splits must not evict its worker-prepared document.
const preparedSplit = new WeakMap<Mailbox, CachedSplit & { messageId: string; complete: boolean }>()

const collapsedLinks = new WeakMap<Mailbox, Map<string, boolean>>()

function headerHasUnsubscribe(message: Message) {
  return Object.keys(findUnsubscribe({ ...message, bodyHtml: undefined })).length > 0
}

// Keep completed reader scans only while the corresponding message is in memory.
const readerLinks = new WeakMap<Message, { html: string; hasLink: boolean }>()

function scannedLink(message: Message) {
  const scanned = readerLinks.get(message)
  return scanned && scanned.html === message.bodyHtml ? scanned.hasLink : undefined
}

function cachedBodyLink(message: Message, mailbox?: Mailbox) {
  const html = message.bodyHtml
  if (!html) return false
  const cached = mailbox && preparedSplit.get(mailbox)
  if (cached?.html === html && cached.parts.bodyHasUnsubscribe !== undefined)
    return cached.parts.bodyHasUnsubscribe
  const collapsed = mailbox && collapsedLinks.get(mailbox)?.get(html)
  if (collapsed !== undefined) return collapsed
  return scannedLink(message)
}

export function unsubscribeStatus(message: Message, mailbox?: Mailbox): boolean | undefined {
  if (headerHasUnsubscribe(message)) return true
  const cached = cachedBodyLink(message, mailbox)
  if (cached !== undefined) return cached
  const html = message.bodyHtml!
  if (!/<a\b/i.test(html)) return false
  if (largeBody(message)) return undefined
  return scanBodyLink(message)
}

export function hasUnsubscribe(message: Message, mailbox?: Mailbox) {
  const known = unsubscribeStatus(message, mailbox)
  if (known !== undefined) return known
  return scanBodyLink(message)
}

function scanBodyLink(message: Message) {
  const html = message.bodyHtml!
  const hasLink = Object.keys(findUnsubscribe({ bodyHtml: html })).length > 0
  readerLinks.set(message, { html, hasLink })
  return hasLink
}

export function scanReaderLinks(message: Message, signal: AbortSignal, notify: () => void) {
  const html = message.bodyHtml!
  const task = startWorker(signal)
  function finish(hasLink: boolean) {
    if (signal.aborted) return
    readerLinks.set(message, { html, hasLink })
    task?.stop()
    notify()
  }
  const fallback = () => finish(Object.keys(findUnsubscribe({ bodyHtml: html })).length > 0)
  if (!task) return fallback()
  task.worker.onerror = fallback
  task.worker.onmessage = ({ data }: MessageEvent<{ bodyHasUnsubscribe: boolean }>) => finish(data.bodyHasUnsubscribe)
  task.worker.postMessage({ linkScanHtml: html })
}

export function bodyParts(m: Message, mailbox: Mailbox): BodyParts {
  const prepared = preparedSplit.get(mailbox)
  if (prepared && prepared.messageId === m.id) {
    if (prepared.html === m.bodyHtml && prepared.text === m.bodyText) return prepared.parts
    preparedSplit.delete(mailbox)
  }
  const last = lastSplit.get(mailbox)
  if (last && last.html === m.bodyHtml && last.text === m.bodyText) return last.parts
  const parts = splitMessageBody(m)
  lastSplit.set(mailbox, { html: m.bodyHtml, text: m.bodyText, parts })
  return parts
}

// Spec 04 §4.14: a body link guarantees the action just as a header does.
// Limit uncached lookahead to short notes so archive-only newsletters do not
// add another full parse to the synchronous fallback.
export function hasEarlierUnsubscribe(messages: readonly Message[], end: number, mailbox: Mailbox) {
  for (let i = 0; i < end; i++) {
    const message = messages[i]!
    if (headerHasUnsubscribe(message) || cachedBodyLink(message, mailbox) === true) return true
  }
  let remaining = 2048
  for (let i = 0; i < end; i++) {
    const message = messages[i]!
    const html = message.bodyHtml
    if (!html || html.length > remaining || cachedBodyLink(message, mailbox) !== undefined) continue
    remaining -= html.length
    if (/<a\b/i.test(html) && scanBodyLink(message)) return true
  }
  return false
}

const preparationThreshold = 32 * 1024

function largeBody(message: Message) {
  return (message.bodyHtml || message.bodyText || '').length >= preparationThreshold
}

function startWorker(signal: AbortSignal) {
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
  return { worker, stop }
}

// The header also considers links in collapsed messages (spec 04 §4.14).
// Walk newest first, using one idle worker until a link or header settles the target.
function prepareCollapsedLinks(
  messages: readonly Message[], mailbox: Mailbox, signal: AbortSignal,
  task?: ReturnType<typeof startWorker>,
) {
  // Enter may need every newer edition before it reaches a matching link.
  // Count that work together, stopping where a header already supplies the target.
  let linkedLength = 0
  for (let i = messages.length - 1; i >= 0 && linkedLength < preparationThreshold; i--) {
    const message = messages[i]!
    if (headerHasUnsubscribe(message)) break
    const html = message.bodyHtml
    if (html && /<a\b/i.test(html)) linkedLength += html.length
  }
  if (linkedLength < preparationThreshold) return task?.stop()
  const previous = collapsedLinks.get(mailbox)
  const results = new Map<string, boolean>()
  collapsedLinks.set(mailbox, results)
  let index = messages.length
  function next() {
    while (index > 0) {
      const message = messages[--index]!
      if (headerHasUnsubscribe(message)) break
      const html = message.bodyHtml
      if (!html || !/<a\b/i.test(html)) continue
      const known = previous?.get(html) ?? cachedBodyLink(message, mailbox)
      if (known !== undefined) {
        results.set(html, known)
        if (known) break
        continue
      }
      task ??= startWorker(signal)
      if (!task) return
      task.worker.onmessage = ({ data }: MessageEvent<{ bodyHasUnsubscribe: boolean }>) => {
        if (signal.aborted || collapsedLinks.get(mailbox) !== results) return task?.stop()
        results.set(html, data.bodyHasUnsubscribe)
        if (data.bodyHasUnsubscribe) task?.stop()
        else next()
      }
      task.worker.postMessage({ linkScanHtml: html })
      return
    }
    task?.stop()
  }
  next()
}

// Budget one worker per highlight. If the last body is small, prepare the first
// large unread message the reader will expand (spec 04 §4.1).
export function prepareBodyParts(messages: readonly Message[], mailbox: Mailbox, signal: AbortSignal) {
  if (signal.aborted || typeof Worker === 'undefined') return
  const last = messages.at(-1)
  const message = last && largeBody(last) ? last : messages.find(m =>
    m.isUnread && !m.isDraft && !m.labelIds.includes('TRASH') && largeBody(m),
  )
  if (!message) return prepareCollapsedLinks(messages, mailbox, signal)
  const html = message.bodyHtml
  const previous = preparedSplit.get(mailbox)
  const sameBody = previous?.messageId === message.id &&
    previous.html === html &&
    previous.text === message.bodyText
  if (sameBody && previous.complete) {
    if (messages.length > 1) prepareCollapsedLinks(messages, mailbox, signal)
    return
  }
  const task = startWorker(signal)
  if (!task) return
  const { worker, stop } = task
  const attachments = message.attachments.some(file => file.contentId)
    ? resolveFiles(message, mailbox.api.base).filter(file => file.contentId)
    : []
  const attachmentKey = cidAttachmentKey(attachments)
  const scanBodyLinks = !!html && !headerHasUnsubscribe(message) && /<a\b/i.test(html)
  let expected = previous
  worker.onmessage = ({ data }: MessageEvent<PreparedBodyUpdate>) => {
    if (signal.aborted || preparedSplit.get(mailbox) !== expected) {
      stop()
      return
    }
    if ('parts' in data) {
      // A retry can already have a usable document while its final link scan is pending.
      if (sameBody && previous.parts.attachmentKey === attachmentKey) return
      expected = {
        messageId: message.id,
        complete: false,
        html,
        text: message.bodyText,
        parts: attachmentKey ? { ...data.parts, attachmentKey } : data.parts,
      }
      preparedSplit.set(mailbox, expected)
      return
    } else if (expected) {
      const complete = 'bodyHasUnsubscribe' in data || !scanBodyLinks
      expected = { ...expected, complete, parts: { ...expected.parts, ...data } }
      preparedSplit.set(mailbox, expected)
      if (!complete) return
    }
    // The focused document is ready. Use the same worker for any remaining
    // header metadata from other messages before the user presses Enter.
    if (messages.length > 1) prepareCollapsedLinks(messages, mailbox, signal, task)
    else stop()
  }
  worker.postMessage({
    body: html ? { bodyHtml: html } : { bodyText: message.bodyText },
    attachments,
    scanBodyLinks,
    blocked: !imageAllowed(preferences.getState(), message.accountId, message.from.email),
    dark: document.body.dataset.originMode === 'dark',
  })
}
