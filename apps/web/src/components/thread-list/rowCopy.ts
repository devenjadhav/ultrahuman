import type { SearchRun, Thread } from '@ultrahuman/core'
import { mailText } from '../mailText'

// Promotional preheaders use repeated invisible characters interleaved with
// spaces to pad the preview. A single joiner inside a word or emoji is text.
const preheaderPadding = /(?:[\u00ad\u034f\u200b-\u200d\u2060]\s*){2,}/g

function displayCopy(source: string, field: 'subject' | 'snippet') {
  const text = mailText(source, field)
  if (field === 'subject') return text
  return text.replace(preheaderPadding, (padding) =>
    /\s/.test(padding) ? ' ' : '',
  )
}

export function rowCopy(
  raw: string,
  indexed: SearchRun[] | undefined,
  snippet: boolean,
) {
  const source = indexed ? indexed.map((run) => run.text).join('') : raw
  const field = snippet ? 'snippet' : 'subject'
  const text = displayCopy(source, field)
  if (!indexed) return { text }
  const parts =
    text === source
      ? indexed
      : indexed.map((run) => ({
          ...run,
          text: displayCopy(run.text, field),
        }))
  // If a hit splits markup, an entity or padding, RowHighlight matches the
  // query against the cleaned text instead of using stale offsets.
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

// The virtual window recycles row components. Keep transformed copy with the
// summary that owns it, so revisiting a row needn't parse its markup again.
const cleanedSnippets = new WeakMap<Pick<Thread, 'snippet'>, { source: string; text: string }>()

export function rowSnippet(thread: Pick<Thread, 'snippet'> | undefined, indexed?: SearchRun[]) {
  const source = thread?.snippet ?? ''
  if (!thread || indexed) return rowCopy(source, indexed, true)
  const cached = cleanedSnippets.get(thread)
  if (cached?.source === source) return { text: cached.text }
  const copy = rowCopy(source, undefined, true)
  if (copy.text !== source) cleanedSnippets.set(thread, { source, text: copy.text })
  return copy
}
