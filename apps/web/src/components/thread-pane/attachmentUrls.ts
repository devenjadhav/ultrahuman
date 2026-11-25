import type { Attachment, Message } from '@ultrahuman/core'
import { endpoints } from '../../data/api/endpoints'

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

// CID lookup uses the first matching attachment. Preserve that order when
// checking whether a prefetched document still has the same image sources and attachment cards.
export function cidAttachmentKey(files: readonly Attachment[]) {
  const mappings = files.filter(file => file.contentId).map(file => [file.contentId, file.url, file.id, file.isInline])
  return mappings.length ? JSON.stringify(mappings) : undefined
}
