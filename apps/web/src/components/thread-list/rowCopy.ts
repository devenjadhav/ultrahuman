import type { SearchRun } from '@ultrahuman/core'
import { mailText } from '../mailText'

export function rowCopy(
  raw: string,
  indexed: SearchRun[] | undefined,
  snippet: boolean,
) {
  const source = indexed ? indexed.map((run) => run.text).join('') : raw
  const field = snippet ? 'snippet' : 'subject'
  const text = mailText(source, field)
  if (!indexed) return { text }
  const parts =
    text === source
      ? indexed
      : indexed.map((run) => ({
          ...run,
          text: mailText(run.text, field),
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
