import { splitMessageBody } from './splitMessageBody'
import { buildEmailDocument, findUnsubscribe } from './mail-render.js'
import { containsBlockedImages } from './blockedImages'
import type { PreparedBodyUpdate } from './bodyParts'

self.onmessage = ({ data }: MessageEvent<{
  body: Parameters<typeof splitMessageBody>[0]
  prepareDocument: boolean
  scanBodyLinks: boolean
  blocked: boolean
  dark: boolean
}>) => {
  const parts = splitMessageBody(data.body)
  const hasBlockedImages = data.prepareDocument && data.body.bodyHtml
    ? containsBlockedImages(data.body.bodyHtml, parts)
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
    const targets = findUnsubscribe({ bodyHtml: data.body.bodyHtml })
    self.postMessage({ bodyHasUnsubscribe: Object.keys(targets).length > 0 } satisfies PreparedBodyUpdate)
  }
}
