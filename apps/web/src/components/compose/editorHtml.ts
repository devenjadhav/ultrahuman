import type { Attachment } from '@ultrahuman/core'
import { inlineHtml } from './model'
import { attachmentPreview } from './attachments'

export function outgoingHtml(value: string) {
  const t = document.createElement('template')
  t.innerHTML = value
  for (const img of t.content.querySelectorAll('img')) {
    if (img.dataset.cid) {
      img.setAttribute('src', 'cid:' + img.dataset.cid)
      delete img.dataset.cid
    }
    for (const attr of ['src', 'srcset']) {
      const saved = 'data-compose-' + attr,
        original = img.getAttribute(saved)
      if (original !== null) {
        img.setAttribute(attr, original)
        img.removeAttribute(saved)
      }
    }
  }
  return t.innerHTML
}
export function displayHtml(
  html: string,
  attachments: Attachment[],
  base: string,
) {
  const t = document.createElement('template')
  t.innerHTML = html
  const originals = new Map<string, HTMLImageElement>()
  for (const img of t.content.querySelectorAll('img')) {
    const marker = 'compose-image-' + crypto.randomUUID()
    img.classList.add(marker)
    originals.set(marker, img)
  }
  t.innerHTML = inlineHtml(t.innerHTML)
  const safe = document.createElement('template')
  for (const [marker, original] of originals) {
    const img = t.content.querySelector<HTMLImageElement>('.' + marker)
    if (!img) continue
    img.classList.remove(marker)
    const src = original.getAttribute('src') ?? ''
    if (/^cid:/i.test(src)) {
      let cid: string
      try {
        cid = decodeURIComponent(src.slice(4)).replace(/^<|>$/g, '')
      } catch {
        continue
      }
      const a = attachments.find(
        (item) => item.contentId?.replace(/^<|>$/g, '') === cid,
      )
      if (a) {
        img.dataset.cid = cid
        const preview = attachmentPreview(a, base)
        if (preview) img.src = preview
      }
    } else if (src || original.hasAttribute('srcset')) {
      // Read outgoing URLs from the mail sanitizer, in an inert template.
      // Only display-time placeholders enter the live editing document.
      safe.innerHTML = inlineHtml(original.outerHTML, false)
      const outgoing = safe.content.querySelector('img')
      for (const attr of ['src', 'srcset']) {
        const value = outgoing?.getAttribute(attr)
        if (value && value !== img.getAttribute(attr))
          img.setAttribute('data-compose-' + attr, value)
      }
    }
  }
  return t.innerHTML
}
