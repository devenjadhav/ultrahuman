import { Fragment } from 'react'
import { highlightTerms } from './model'

export function HighlightedText({
  text,
  query,
}: {
  text: string
  query: string
}) {
  return (
    <>
      {highlightTerms(text, query).map((part, i) =>
        part.matched ? (
          <span key={i} className="Snippet-highlight">
            {part.text}
          </span>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  )
}
interface HeaderProps {
  query: string
  total: number
  partial?: boolean
  offline?: boolean
  loaded: boolean
  pending: boolean
  error?: string
}
export function SearchResultHeader({
  query,
  total,
  partial,
  offline,
  loaded,
  pending,
  error,
}: HeaderProps) {
  return (
    <header className="SearchResults-header" aria-live="polite">
      <h2>Results for “{query}”</h2>
      {loaded && (
        <span>
          {total} {total === 1 ? 'conversation' : 'conversations'}
        </span>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : offline ? (
        <p>Search results may be partial when offline.</p>
      ) : partial ? (
        <p>Searching Gmail…</p>
      ) : !loaded || pending ? (
        <p>Searching…</p>
      ) : total === 0 ? (
        <p>No conversations found.</p>
      ) : null}
    </header>
  )
}
