import type { Attachment } from '@ultrahuman/core'
import { splitMessageBody } from './splitMessageBody'
import { buildEmailDocument, findUnsubscribe } from './mail-render.js'
import { containsBlockedImages, inlineAttachmentMetadata } from './blockedImages'
import type { PreparedBodyUpdate } from './bodyParts'

self.onmessage = ({ data }: MessageEvent<{
  body: Parameters<typeof splitMessageBody>[0]
  attachments: Attachment[]
  scanBodyLinks: boolean
  blocked: boolean
  dark: boolean
}>) => {
  const parts = splitMessageBody(data.body)
  const html = data.body.bodyHtml
  const inlineMetadata = data.attachments.some(file => file.isInline)
    ? inlineAttachmentMetadata(html ?? '', data.attachments)
    : undefined
  const hasBlockedImages = inlineMetadata?.hasBlockedImages ??
    (html ? containsBlockedImages(html, parts, data.attachments) : false)
  self.postMessage({ parts: { ...parts, hasBlockedImages, inlineMetadata } } satisfies PreparedBodyUpdate)
  self.postMessage({
    preparedDocument: {
      blocked: data.blocked,
      dark: data.dark,
      srcDoc: buildEmailDocument(parts.visible, {
        attachments: data.attachments, blockRemoteImages: data.blocked, darkMode: data.dark,
      }),
    },
  } satisfies PreparedBodyUpdate)
  if (data.scanBodyLinks) {
    const targets = findUnsubscribe({ bodyHtml: data.body.bodyHtml })
    self.postMessage({ bodyHasUnsubscribe: Object.keys(targets).length > 0 } satisfies PreparedBodyUpdate)
  }
}
