import type { Message } from '@ultrahuman/core'
import { splitQuotedHtml, splitQuotedText, textToHtml } from './mail-render.js'

export function splitMessageBody(m: Pick<Message, 'bodyHtml' | 'bodyText'>) {
  if (m.bodyHtml) return splitQuotedHtml(m.bodyHtml)
  const { visible, quoted } = splitQuotedText(m.bodyText ?? '')
  return {
    visible: textToHtml(visible),
    quoted: quoted ? textToHtml(quoted) : '',
  }
}
