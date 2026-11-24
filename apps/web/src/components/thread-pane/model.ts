import type { Attachment, EmailAddress, Message } from '@ultrahuman/core'
import { findUnsubscribe, splitQuotedHtml, splitQuotedText, textToHtml } from './mail-render.js'
import type { Mailbox } from '../../data/store'
import { preferences } from '../../data/preferences'
import { endpoints } from '../../data/api/endpoints'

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

// The header button only needs to know whether this message offers unsubscribe.
// A usable header suffices. Body-derived targets always come from an anchor.
export function hasUnsubscribe(message: Message) {
  const { bodyHtml, ...headers } = message
  if (Object.keys(findUnsubscribe(headers)).length) return true
  if (!bodyHtml || !/<a\b/i.test(bodyHtml)) return false
  return Object.keys(findUnsubscribe(message)).length > 0
}
export function addressName(person: EmailAddress, own: string[]) {
  if (own.includes(person.email.toLowerCase())) return 'Me'
  return person.name || person.email || 'Unknown'
}
export function participants(
  m: Message,
  own: string[],
  expanded: boolean,
  group: boolean,
  condensed = false,
) {
  const sender = addressName(m.from, own)
  const recipients = [...m.to, ...m.cc, ...m.bcc].map((p) =>
    addressName(p, own),
  )
  if (!expanded) return sender
  if (sender === 'Me' && recipients.every((r) => r === 'Me'))
    return m.bcc.length ? 'Me to Bcc: Me' : 'Note to self'
  if (!recipients.length || !(group || sender === 'Me')) return sender
  return (
    sender +
    ' to ' +
    (condensed && recipients.length > 1
      ? recipients[0] + ' +' + (recipients.length - 1)
      : recipients.join(', '))
  )
}
type ImagePreferences = { threadImageSenders?: Record<string, string[]> }
export function imageAllowed(
  state: ReturnType<typeof preferences.getState> & ImagePreferences,
  account: string,
  sender: string,
) {
  return (
    state.threadImageSenders?.[account]?.includes(
      sender.trim().toLowerCase(),
    ) ?? false
  )
}
export function allowImages(account: string, sender: string) {
  const state: ReturnType<typeof preferences.getState> & ImagePreferences =
    preferences.getState()
  const previous = state.threadImageSenders ?? {}
  const next = {
    ...state,
    threadImageSenders: {
      ...previous,
      [account]: [
        ...new Set([...(previous[account] ?? []), sender.trim().toLowerCase()]),
      ],
    },
  }
  preferences.setState(next)
}
export function resolveFiles(message: Message, base: string): Attachment[] {
  return message.attachments.map((file) => {
    const fallback = endpoints.attachment(
      message.accountId,
      message.id,
      file.id,
    )
    let url = new URL(fallback, base)
    if (file.url && URL.canParse(file.url, base)) {
      const supplied = new URL(file.url, base)
      if (
        (supplied.protocol === 'blob:' &&
          supplied.origin === location.origin) ||
        supplied.href === url.href
      )
        url = supplied
    }
    return { ...file, url: url.href }
  })
}
export interface NativeReader {
  openExternal?(url: string): Promise<void>
  print?(): void
  onPrint?(): void
  showItemInFolder?(path: string): Promise<void>
  onDownload?(
    fn: (d: { filename: string; state: string; path?: string }) => void,
  ): () => void
  onHideLinkPreview?(fn: () => void): () => void
}
export const nativeReader = () => window.NativeApi as NativeReader | undefined
export function openExternal(url: string) {
  if (!/^(https?:|mailto:|tel:)/i.test(url)) return
  const api = nativeReader()
  if (api?.openExternal) void api.openExternal(url)
  else window.open(url, '_blank', 'noopener,noreferrer')
}
