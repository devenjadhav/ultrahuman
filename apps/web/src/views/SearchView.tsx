import { useState } from 'react'
import { navigate } from '../data/router'
export function SearchView({ query, accountIndex }: { query: string; accountIndex: number }) {
  const [text, setText] = useState(query)
  return <form className="SearchBar" onSubmit={event => {
    event.preventDefault()
    navigate({kind:'search', accountIndex, q:text.trim()})
    document.querySelector<HTMLElement>('.ThreadList')?.focus()
  }}>
    <input type="search" aria-label="Search mail" placeholder="Search mail" autoFocus value={text}
      onChange={event => setText(event.target.value)} />
  </form>
}
