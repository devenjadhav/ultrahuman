import type { Attachment } from '@ultrahuman/core'
import { sanitizeEmailHtml } from './mail-render.js'

export function containsBlockedImages(
  html: string,
  parts: { visible: string; quoted: string },
  attachments: Attachment[] = [],
) {
  return /\b(?:src(?:set)?|background|style)\s*=|<style\b/i.test(html) &&
    sanitizeEmailHtml(parts.visible + parts.quoted, { attachments }).blockedUrls.length > 0
}
