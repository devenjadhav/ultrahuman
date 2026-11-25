import { splitQuotedHtml } from '@ultrahuman/mail-render/quotes'
import { buildEmailDocument, findUnsubscribe } from './mail-render.js'
import { containsBlockedImages } from './blockedImages'
import type { PreparedBodyUpdate } from './bodyParts'

self.onmessage = ({ data }: MessageEvent<{
  html: string
  prepareDocument: boolean
  scanBodyLinks: boolean
  blocked: boolean
  dark: boolean
}>) => {
  const parts = splitQuotedHtml(data.html)
  const hasBlockedImages = data.prepareDocument
    ? containsBlockedImages(data.html, parts)
    : undefined
  self.postMessage({ parts: { ...parts, hasBlockedImages } } satisfies PreparedBodyUpdate)
  if (data.prepareDocument) {
    self.postMessage({
      preparedDocument: {
        blocked: data.blocked,
        dark: data.dark,
        srcDoc: buildEmailDocument(parts.visible, { blockRemoteImages: data.blocked, darkMode: data.dark }),
      },
    } satisfies PreparedBodyUpdate)
  }
  if (data.scanBodyLinks) {
    const targets = findUnsubscribe({ bodyHtml: data.html })
    self.postMessage({ bodyHasUnsubscribe: Object.keys(targets).length > 0 } satisfies PreparedBodyUpdate)
  }
}
