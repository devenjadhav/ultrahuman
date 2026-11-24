import { splitQuotedHtml } from '@ultrahuman/mail-render/quotes'

self.onmessage = ({ data }: MessageEvent<string>) => {
  self.postMessage(splitQuotedHtml(data))
}
