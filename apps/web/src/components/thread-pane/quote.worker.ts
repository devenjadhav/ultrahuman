import { splitQuotedHtml } from '@ultrahuman/mail-render/quotes'
import { containsBlockedImages } from './blockedImages'

self.onmessage = ({ data }: MessageEvent<{ html: string; inspectImages: boolean }>) => {
  const parts = splitQuotedHtml(data.html)
  self.postMessage(data.inspectImages
    ? { ...parts, hasBlockedImages: containsBlockedImages(data.html, parts) }
    : parts)
}
