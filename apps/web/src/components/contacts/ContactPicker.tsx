import { useEffect, useId, useRef, useState } from 'react'
import type { EmailAddress } from '@ultrahuman/core'
import { useContactsAutocomplete } from '../../data/hooks'
import { Avatar } from '@ultrahuman/ui'
type Person = EmailAddress & {
  avatarUrl?: string
  alias?: string
  noAvatar?: boolean
}
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
function Highlight({ text, query }: { text: string; query: string }) {
  // Keep offsets in the original string when combining marks change its length.
  const lower = text.toLowerCase()
  const folded = fold(text)
  const value = folded.length === lower.length ? folded : lower
  let term =
    folded.length === lower.length
      ? fold(query.trim())
      : query.trim().toLowerCase()
  if (!value.includes(term)) term = term.split(/\s+/).pop() ?? ''
  const i = value.indexOf(term)
  if (!term || i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <strong className="ContactSelectorItem-highlighted">
        {text.slice(i, i + term.length)}
      </strong>
      {text.slice(i + term.length)}
    </>
  )
}
export interface ItemProps<T extends Person> {
  contact: T
  query?: string
  selected?: boolean
  disabled?: boolean
  showAvatars?: boolean
  id?: string
  onSelect: (contact: T) => void
  onHighlight?: () => void
}
export function ContactSelectorItem<T extends Person>({
  contact: c,
  query = '',
  selected = false,
  disabled = false,
  showAvatars = true,
  id,
  onSelect,
  onHighlight,
}: ItemProps<T>) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      aria-disabled={disabled}
      className="ContactSelectorItem"
      onMouseMove={disabled ? undefined : onHighlight}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        if (!disabled) onSelect(c)
      }}
    >
      {showAvatars && (
        <div className="ContactSelectorItem-avatar">
          {!c.noAvatar && (
            <Avatar
              name={c.name}
              email={c.email}
              src={c.avatarUrl}
              small
              fallback={{
                initial: { width: 20, fontSize: 12, fontOffsetY: '.355em' },
              }}
            />
          )}
        </div>
      )}
      <div className="ContactSelectorItem-name">
        <Highlight text={c.name || c.email} query={query} />
      </div>
      <div className="ContactSelectorItem-email">
        <Highlight
          text={
            c.email === 'default.snippet.address@superhuman.com'
              ? 'use default'
              : c.email
          }
          query={query}
        />
        {c.alias && <small>({c.alias})</small>}
      </div>
    </div>
  )
}
export function ContactPicker({
  onSelect,
  allowRawEmail = false,
  hasAddButton = false,
  emptyState,
  allowDomains = false,
}: {
  onSelect: (person: Person) => void
  allowRawEmail?: boolean
  hasAddButton?: boolean
  emptyState?: React.ReactNode
  allowDomains?: boolean
}) {
  const [query, setQuery] = useState(''),
    [open, setOpen] = useState(false),
    [index, setIndex] = useState(0)
  const id = useId()
  const lastMove = useRef(0)
  const contacts = useContactsAutocomplete(query)
  const term = query.trim().toLowerCase()
  const items: Person[] = contacts.filter((c) =>
    fold((c.name || '') + ' ' + c.email).includes(fold(term)),
  )
  const raw = !items.length
  if (raw && allowDomains && /^(?:[a-z\d-]+\.)+[a-z]{2,}$/i.test(term))
    items.push({ email: '', name: term, noAvatar: true })
  if (raw && allowRawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(term))
    items.push({ email: term })
  const current = Math.min(index, items.length - 1)
  useEffect(() => {
    if (open)
      document
        .getElementById(id + current)
        ?.scrollIntoView?.({ block: 'nearest' })
  }, [open, id, current])
  function choose(person: Person) {
    onSelect(person)
    setQuery('')
    setIndex(0)
    setOpen(false)
  }
  return (
    <div className="ContactPicker">
      <input
        role="combobox"
        aria-label="Select a contact"
        autoComplete="off"
        placeholder="Enter name, email, or domain"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={id}
        aria-activedescendant={open && current >= 0 ? id + current : undefined}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setIndex(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            if (query) e.stopPropagation()
            setQuery('')
            setOpen(false)
          } else if (['ArrowDown', 'ArrowUp'].includes(e.key) && items.length) {
            e.preventDefault()
            setOpen(true)
            setIndex(
              (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) %
                items.length,
            )
          } else if (
            (e.key === 'Enter' || e.key === 'Tab' || (e.key === ' ' && raw)) &&
            open &&
            items[current]
          ) {
            e.preventDefault()
            choose(items[current]!)
          }
        }}
      />
      {hasAddButton && term && (
        <button
          className="ContactAdd"
          aria-label="Add contact"
          disabled={!items[current]}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => items[current] && choose(items[current]!)}
        >
          ⊕
        </button>
      )}
      {open && (
        <div
          className="ContactSelectorList"
          id={id}
          role="listbox"
          aria-label="Contacts"
        >
          <div>
            {items.map((c, i) => (
              <ContactSelectorItem
                id={id + i}
                key={c.email}
                query={query}
                contact={c}
                selected={i === current}
                onHighlight={() => {
                  if (Date.now() - lastMove.current >= 200) {
                    lastMove.current = Date.now()
                    setIndex(i)
                  }
                }}
                onSelect={choose}
              />
            ))}
          </div>
          {!items.length && term && emptyState}
        </div>
      )}
    </div>
  )
}
