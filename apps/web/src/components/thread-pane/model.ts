import type { EmailAddress, Message } from '@ultrahuman/core'
import { preferences } from '../../data/preferences'
export { resolveFiles } from './attachmentUrls'

export { bodyParts, hasUnsubscribe } from './bodyParts'

export function addressName(person: EmailAddress, own: string[]) {
  if (own.includes(person.email.toLowerCase())) return 'Me'
  return person.name || person.email || 'Unknown'
}
export function expandedParticipants(m: Message, own: string[], group: boolean) {
  const sender = addressName(m.from, own)
  if (!group && sender !== 'Me') return { full: sender, condensed: sender }
  const recipients = [...m.to, ...m.cc, ...m.bcc].map(person => addressName(person, own))
  if (sender === 'Me' && recipients.every(name => name === 'Me')) {
    const label = m.bcc.length ? 'Me to Bcc: Me' : 'Note to self'
    return { full: label, condensed: label }
  }
  if (!recipients.length) return { full: sender, condensed: sender }
  const full = sender + ' to ' + recipients.join(', ')
  const condensed = recipients.length === 1 ? full :
    sender + ' to ' + recipients[0] + ' +' + (recipients.length - 1)
  return { full, condensed }
}
export function allowImages(account: string, sender: string) {
  const state = preferences.getState()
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
