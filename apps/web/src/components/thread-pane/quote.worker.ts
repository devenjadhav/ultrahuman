import { splitQuotedHtml } from '@ultrahuman/mail-render/quotes'
import { buildEmailDocument } from './mail-render.js'
import { containsBlockedImages } from './blockedImages'
import type { PreparedBodyUpdate } from './bodyParts'

self.onmessage = ({ data }: MessageEvent<{ html: string; prepareDocument: boolean; dark: boolean }>) => {
  const parts = splitQuotedHtml(data.html)
  const hasBlockedImages = data.prepareDocument
    ? containsBlockedImages(data.html, parts)
    : undefined
  self.postMessage({ parts: { ...parts, hasBlockedImages } } satisfies PreparedBodyUpdate)
  if (data.prepareDocument) {
    self.postMessage({
      blockedDocument: {
        dark: data.dark,
        srcDoc: buildEmailDocument(parts.visible, { blockRemoteImages: true, darkMode: data.dark }),
      },
    } satisfies PreparedBodyUpdate)
  }
}
