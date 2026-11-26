// Decode at the display boundary so cached rows and indexed search results use
// the same text for measurement and paint (spec 03 §4, "Snippet").
const entity = /&(?:#[0-9]+|#x[\da-f]+|[a-z][a-z0-9]*);/i
const completeReferences = new RegExp(entity.source, 'gi')
const decodedEntities: Record<string, string> = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"',
  '&apos;': "'", '&#39;': "'", '&nbsp;': '\u00a0',
}
// Leave mixed or unterminated references and HTML input preprocessing to
// the browser. A literal ampersand before whitespace or punctuation can
// pass through unchanged. Only complete references are replaced.
const needsHtmlDecoder = /[\r\0]|&(?=[a-zA-Z#])(?!(?:[a-zA-Z][a-zA-Z0-9]*|#[0-9]+|#[xX][0-9a-fA-F]+);)/
const snippetMarkup =
  /<!--|<\/?(?:a|b|blockquote|br|div|em|font|i|img|li|ol|p|pre|script|span|strong|style|table|td|tr|ul)(?=[\s/>])/i

const spacedElements = new Set(['br', 'p', 'div', 'li', 'tr', 'td', 'blockquote', 'pre'])

// Read the inert fragment in document order. Block boundaries contribute
// spaces to the preview without inserting temporary text nodes into the DOM.
function snippetText(parent: Node): string {
  let text = ''
  for (let node = parent.firstChild; node; node = node.nextSibling) {
    if (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE) {
      text += node.nodeValue
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const tag = (node as Element).localName
      if (tag === 'script' || tag === 'style') continue
      const content = node.firstChild ? snippetText(node) : ''
      text += spacedElements.has(tag) ? ' ' + content + ' ' : content
    }
  }
  return text
}

function decodeSimpleReferences(text: string) {
  if (needsHtmlDecoder.test(text)) return undefined
  let needsBrowser = false
  const decoded = text.replace(completeReferences, (reference) => {
    const named = decodedEntities[reference]
    if (named !== undefined) return named
    if (needsBrowser) return reference
    if (reference[1] !== '#') {
      const decoder = document.createElement('textarea')
      decoder.innerHTML = reference
      const value = decoder.value
      // A partial or unknown name leaves its semicolon behind. Cache only
      // complete HTML names, so arbitrary strings cannot grow the table.
      if (value === ';' || !value.endsWith(';')) {
        decodedEntities[reference] = value
        return value
      }
      needsBrowser = true
      return reference
    }
    const hex = reference[2]?.toLowerCase() === 'x'
    const point = parseInt(reference.slice(hex ? 3 : 2, -1), hex ? 16 : 10)
    // HTML remaps some controls and replaces invalid scalar values. Defer
    // these to the parser for the original field.
    if (
      point < 0x20 ||
      (point >= 0x7f && point < 0xa0) ||
      (point >= 0xd800 && point <= 0xdfff) ||
      point > 0x10ffff
    ) {
      needsBrowser = true
      return reference
    }
    return String.fromCodePoint(point)
  })
  return needsBrowser ? undefined : decoded
}

export function mailText(text: string, field: 'subject' | 'snippet') {
  if (field === 'snippet' && snippetMarkup.test(text)) {
    // A bare break contributes both boundaries of an empty spaced element.
    // Keep HTML tokenization and input preprocessing for all other markup.
    const lines = text.replace(/<br[\t\n\f\r ]*\/?>/gi, '  ')
    if (!/[<\r\0]/.test(lines)) {
      if (!lines.includes('&')) return lines
      const decoded = decodeSimpleReferences(lines)
      if (decoded !== undefined) return decoded
    }
    // Template contents stay inert, including images and custom elements.
    const template = document.createElement('template')
    template.innerHTML = text
    return snippetText(template.content)
  }
  if (!entity.test(text)) return text
  const decoded = decodeSimpleReferences(text)
  if (decoded !== undefined) return decoded
  // RCDATA decodes entities but a subject is literal text, including brackets.
  const decoder = document.createElement('textarea')
  decoder.innerHTML = text.replace(/</g, '&lt;')
  return decoder.value
}
