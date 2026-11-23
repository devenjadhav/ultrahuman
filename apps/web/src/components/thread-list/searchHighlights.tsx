import { Fragment } from 'react'
import type { EmailAddress, SearchRun } from '@ultrahuman/core'
import { serialize, type Ast } from '@ultrahuman/core/search'
import { HighlightedText, highlightTerms, queryChips } from '../search'

type Terms = { text: string; from: string; to: string }

/** Give the shared text highlighter a query containing only positive terms for its field. */
export function rowTerms(query: string): Terms {
  const terms: Record<keyof Terms, Ast[]> = { text: [], from: [], to: [] }
  function visit(node: Ast) {
    if (node.type === 'term') terms.text.push(node)
    else if (
      node.type === 'field' &&
      (node.field === 'from' || node.field === 'to')
    ) {
      terms[node.field].push({ type: 'term', value: node.value, quoted: true })
    } else if ('children' in node) node.children.forEach(visit)
    else if (node.type === 'around') {
      visit(node.left)
      visit(node.right)
    }
  }
  queryChips(query).forEach(({ node }) => visit(node))
  const queryFor = (field: keyof Terms) =>
    serialize({ type: 'and', children: terms[field] })
  return { text: queryFor('text'), from: queryFor('from'), to: queryFor('to') }
}

export function addressHit(
  contact: EmailAddress,
  query: string,
  runs?: SearchRun[],
) {
  if (!query) return false
  const text = [contact.name, contact.email].filter(Boolean).join(' ')
  if (!runs) return highlightTerms(text, query).some((part) => part.matched)
  // The indexed field joins the name and email of each participant. Intersect
  // its marked ranges with this participant before collapsing it to a name.
  const indexed = runs
    .map((r) => r.text)
    .join('')
    .toLowerCase()
  const address = contact.email.toLowerCase()
  let offset = indexed.indexOf(address)
  while (offset !== -1) {
    const end = offset + address.length
    if (
      (!offset || /\s/.test(indexed[offset - 1]!)) &&
      (end === indexed.length || /\s/.test(indexed[end]!))
    ) {
      const name = contact.name?.toLowerCase()
      const start =
        name && indexed.slice(0, offset).endsWith(name + ' ')
          ? offset - name.length - 1
          : offset
      let pos = 0
      for (const run of runs) {
        const next = pos + run.text.length
        if (run.matched && next > start && pos < end) return true
        pos = next
      }
    }
    offset = indexed.indexOf(address, end)
  }
  return false
}

// fitCopy collapses snippet whitespace; do the same across run boundaries
// before measuring so that indices refer to the text actually on screen.
export function cleanSnippetRuns(runs: SearchRun[]) {
  let previousSpace = true
  return runs.map((run) => {
    let text = run.text.replace(/\s+/g, ' ')
    if (previousSpace) text = text.replace(/^ /, '')
    if (text) previousSpace = text.endsWith(' ')
    return { ...run, text }
  })
}

export function RowHighlight({
  text,
  query,
  runs,
}: {
  text: string
  query: string
  runs?: SearchRun[]
}) {
  if (!query) return <>{text}</>
  if (!runs) return <HighlightedText text={text} query={query} />
  const full = runs.map((r) => r.text).join('')
  const suffix =
    text.endsWith('…') && text !== full && !full.startsWith(text) ? '…' : ''
  let remaining = text.length - suffix.length
  return (
    <>
      {runs.map((run, i) => {
        if (!remaining) return null
        const part = run.text.slice(0, remaining)
        remaining -= part.length
        return run.matched ? (
          <span className="Snippet-highlight" key={i}>
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      })}
      {suffix}
    </>
  )
}
