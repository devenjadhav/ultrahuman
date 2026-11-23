export const filters = [
  { id: 'unread', title: 'Unread', key: 'shift+u', token: 'is:unread' },
  { id: 'starred', title: 'Starred', key: 'shift+s', token: 'is:starred' },
  {
    id: 'important',
    title: 'Important',
    key: 'shift+i',
    token: 'is:important',
  },
  {
    id: 'no-reply',
    title: 'No reply',
    key: 'shift+r',
    token: 'is:sh_no_reply',
  },
]

// A quoted phrase can contain spaces and text that looks like a filter.
export function searchTerms(query: string): string[] {
  return query.match(/(?:[^\s"]|"(?:\\.|[^"\\])*(?:"|$))+/g) ?? []
}

export function toggleSearchFilter(query: string, id: string) {
  const filter = filters.find((item) => item.id === id)
  if (!filter && id !== 'clear') return query
  const terms = searchTerms(query)
  const remove = filter ? [filter.token] : filters.map((item) => item.token)
  const kept = terms.filter((term) => !remove.includes(term.toLowerCase()))
  if (!filter || kept.length !== terms.length) return kept.join(' ')
  return [query.trim(), filter.token].filter(Boolean).join(' ')
}
