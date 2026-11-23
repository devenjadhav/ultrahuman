import type { Attachment, EmailAddress, Message } from '@ultrahuman/core'
import { splitQuotedHtml, splitQuotedText, textToHtml } from '@ultrahuman/mail-render'
import { preferences } from '../../data/preferences'
import { endpoints } from '../../data/api/endpoints'

export function bodyParts(m: Message) {
  if (m.bodyHtml) return splitQuotedHtml(m.bodyHtml)
  const {visible, quoted} = splitQuotedText(m.bodyText ?? '')
  return {visible: textToHtml(visible), quoted: quoted ? textToHtml(quoted) : ''}
}
export function addressName(person: EmailAddress, own: string[]) {
  if (own.includes(person.email.toLowerCase())) return 'Me'
  return person.name || person.email || 'Unknown'
}
export function participants(m: Message, own: string[], expanded: boolean, group: boolean, condensed = false) {
  const sender = addressName(m.from, own)
  const recipients = [...m.to, ...m.cc, ...m.bcc].map(p => addressName(p, own))
  if (!expanded) return sender
  if (sender === 'Me' && recipients.every(r => r === 'Me')) return m.bcc.length ? 'Me to Bcc: Me' : 'Note to self'
  if (!recipients.length || !(group || sender === 'Me')) return sender
  return sender + ' to ' + (condensed && recipients.length > 1 ? recipients[0] + ' +' + (recipients.length-1) : recipients.join(', '))
}
type ImagePreferences = { threadImageSenders?: Record<string, string[]> }
export function imageAllowed(state: ReturnType<typeof preferences.getState> & ImagePreferences, account: string, sender: string) {
  return state.threadImageSenders?.[account]?.includes(sender.trim().toLowerCase()) ?? false
}
export function allowImages(account: string, sender: string) {
  const state: ReturnType<typeof preferences.getState> & ImagePreferences = preferences.getState()
  const previous = state.threadImageSenders ?? {}
  const next = {...state, threadImageSenders: {...previous, [account]: [...new Set([...(previous[account] ?? []), sender.trim().toLowerCase()])]}}
  preferences.setState(next)
}
export function resolveFiles(message: Message, base: string): Attachment[] {
  return message.attachments.flatMap(file => {
    const url = new URL(file.url || endpoints.attachment(message.accountId, message.id, file.id), base)
    return ['http:', 'https:', 'blob:'].includes(url.protocol) ? [{...file, url: url.href}] : []
  })
}
export interface NativeReader {
  openExternal?(url: string): Promise<void>
  print?(): void
  onPrint?(): void
  showItemInFolder?(path: string): Promise<void>
  onDownload?(fn: (d: {filename:string; state:string; path?:string}) => void): () => void
  onHideLinkPreview?(fn: () => void): () => void
}
export const nativeReader = () => window.NativeApi as NativeReader | undefined
export function openExternal(url: string) {
  if (!/^(https?:|mailto:|tel:)/i.test(url)) return
  const api = nativeReader()
  if (api?.openExternal) void api.openExternal(url)
  else window.open(url, '_blank', 'noopener,noreferrer')
}
