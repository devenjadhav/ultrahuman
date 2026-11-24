import { splitQuotedHtml } from '@ultrahuman/mail-render/quotes'
import { buildEmailDocument } from './mail-render.js'
import { containsBlockedImages } from './blockedImages'
import type { PreparedBodyUpdate } from './bodyParts'

self.onmessage = ({ data }: MessageEvent<{ html: string; attachmentFree: boolean; dark: boolean }>) => {
  const parts = splitQuotedHtml(data.html)
  const hasBlockedImages = data.attachmentFree
    ? containsBlockedImages(data.html, parts)
    : undefined
  self.postMessage({ parts: { ...parts, hasBlockedImages } } satisfies PreparedBodyUpdate)
  if (data.attachmentFree) {
    self.postMessage({
      blockedDocument: {
        dark: data.dark,
        srcDoc: buildEmailDocument(parts.visible, { blockRemoteImages: true, darkMode: data.dark }),
      },
    } satisfies PreparedBodyUpdate)
  }
}
