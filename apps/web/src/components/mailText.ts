// Decode at the display boundary so cached rows and indexed search results use
// the same text for measurement and paint (spec 03 §4, "Snippet").
const entity = /&(?:#[0-9]+|#x[\da-f]+|[a-z][a-z0-9]*);/i
const commonEntities: Record<string, string> = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"',
  '&apos;': "'", '&#39;': "'", '&nbsp;': '\u00a0',
}
// Leave mixed or unterminated references and HTML input preprocessing to
// the browser. Replacing complete references once preserves literal "&amp;lt;".
const needsHtmlDecoder = /[\r\0]|&(?!(?:amp|lt|gt|quot|apos|#39|nbsp);)/
const snippetMarkup =
  /<!--|<\/?(?:a|b|blockquote|br|div|em|font|i|img|li|ol|p|pre|script|span|strong|style|table|td|tr|ul)(?=[\s/>])/i

export function mailText(text: string, field: 'subject' | 'snippet') {
  if (field === 'snippet' && snippetMarkup.test(text)) {
    // Template contents stay inert, including images and custom elements.
    const template = document.createElement('template')
    template.innerHTML = text
    template.content
      .querySelectorAll('script,style')
      .forEach((el) => el.remove())
    template.content
      .querySelectorAll('br,p,div,li,tr,td,blockquote,pre')
      .forEach((el) => {
        el.before(' ')
        el.after(' ')
      })
    return template.content.textContent ?? ''
  }
  if (!entity.test(text)) return text
  if (!needsHtmlDecoder.test(text))
    return text.replace(/&[^;]+;/g, (reference) => commonEntities[reference]!)
  // RCDATA decodes entities but a subject is literal text, including brackets.
  const decoder = document.createElement('textarea')
  decoder.innerHTML = text.replace(/</g, '&lt;')
  return decoder.value
}
