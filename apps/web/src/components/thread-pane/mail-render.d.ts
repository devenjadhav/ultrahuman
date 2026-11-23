// Consumer surface until the workspace publishes declarations or web enables
// allowImportingTsExtensions. Keep this subset covered by real-renderer tests.
import type { Attachment, Message } from '@ultrahuman/core'
interface RenderOptions {
  attachments?: readonly Attachment[]
  blockRemoteImages?: boolean
  darkMode?: boolean
}
interface Parts {
  visible: string
  quoted: string
}
export function buildEmailDocument(html: string, options: RenderOptions): string
export function observeEmailFrame(
  frame: HTMLIFrameElement,
  onLink: (url: string, event: MouseEvent) => void,
): () => void
export function sanitizeEmailHtml(
  html: string,
  options: RenderOptions,
): {
  blockedUrls: string[]
  unreferencedInlineAttachments: Attachment[]
  links: { href: string; text: string }[]
}
export function splitQuotedHtml(html: string): Parts
export function splitQuotedText(text: string): Parts
export function textToHtml(text: string): string
export function findUnsubscribe(
  message: Pick<Message, 'listUnsubscribe' | 'bodyHtml'>,
): { url?: string; mailto?: string; oneClickUrl?: string }
