import type { SearchRun } from '@ultrahuman/core'

// Decode at the display boundary so cached rows and indexed search results use
// the same text for measurement and paint (spec 03 §4, "Snippet").
const entity = /&(?:#[0-9]+|#x[\da-f]+|[a-z][a-z0-9]*);/i
const snippetMarkup =
  /<!--|<\/?(?:a|b|blockquote|br|div|em|font|i|img|li|ol|p|pre|script|span|strong|style|table|td|tr|ul)(?=[\s/>])/i

function plainCopy(text: string, snippet: boolean) {
  if (snippet && snippetMarkup.test(text)) {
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
  // RCDATA decodes entities but a subject is literal text, including brackets.
  const decoder = document.createElement('textarea')
  decoder.innerHTML = text.replace(/</g, '&lt;')
  return decoder.value
}

export function rowCopy(
  raw: string,
  indexed: SearchRun[] | undefined,
  snippet: boolean,
) {
  const source = indexed ? indexed.map((run) => run.text).join('') : raw
  const text = plainCopy(source, snippet)
  if (!indexed) return { text }
  const parts =
    text === source
      ? indexed
      : indexed.map((run) => ({
          ...run,
          text: plainCopy(run.text, snippet),
        }))
  // A search hit can split a tag or entity. In that case let RowHighlight
  // match the query against the decoded string instead of using stale offsets.
  if (parts.map((run) => run.text).join('') !== text) return { text }
  if (!snippet) return { text, runs: parts }
  let previousSpace = true
  const runs = parts.map((run) => {
    let value = run.text.replace(/\s+/g, ' ')
    if (previousSpace) value = value.trimStart()
    if (value) previousSpace = value.endsWith(' ')
    return { ...run, text: value }
  })
  return { text, runs }
}
