import { Fragment, useRef, type KeyboardEvent } from 'react'
import { useSearchController } from './controller'
import {
  IconClose202179,
  IconLegacyHeaderSearch204703,
} from '@ultrahuman/ui/icons'
import { activeToken, queryChips } from './model'
import './search-icon.css'
import './search.css'

function Underlay({
  value,
  ghost,
  editing,
}: {
  value: string
  ghost: string
  editing: boolean
}) {
  const text = value + ghost
  const start = editing
    ? value.length - activeToken(value).raw.length
    : text.length
  const parts = text
    .slice(0, start)
    .split(
      /(-?(?:is|in|label|l|has|category|from|to|cc|bcc|subject|filename|list|before|after|older|newer|older_than|newer_than|deliveredto|rfc822msgid|size|larger|smaller):(?:"[^"]*"|\S+))/gi,
    )
  const tail = text.slice(start)
  return (
    <div className="SearchBar-autocomplete-underlay">
      {parts.map((s, i) => (
        <span
          key={i}
          title={i % 2 ? queryChips(s)[0]?.label : undefined}
          className={
            'SearchBar-input' +
            (i % 2 ? ' SearchBar-autocomplete-non-current-lozenge' : '')
          }
        >
          {s}
        </span>
      ))}
      <span
        className={
          'SearchBar-input' +
          (/\w+:|\S\s+\S/.test(tail)
            ? ' SearchBar-autocomplete-current-lozenge'
            : '')
        }
      >
        {tail || (!value ? 'Search' : '')}
      </span>
    </div>
  )
}
function Match({ text, term }: { text: string; term: string }) {
  const i = term ? text.toLowerCase().indexOf(term.toLowerCase()) : -1
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <span className="AutoCompleteItem-highlighted">
        {text.slice(i, i + term.length)}
      </span>
      {text.slice(i + term.length)}
    </>
  )
}
export function SearchHistory() {
  return <Choices history />
}
function Choices({ history = false }: { history?: boolean }) {
  const c = useSearchController()
  const term = activeToken(c.draft).value
  const offset = c.items[0]?.ai ? 1 : 0
  return (
    <div
      id={c.inputId + '-choices'}
      role="listbox"
      aria-label={history ? 'Recent searches' : 'Suggestions'}
      className={history ? 'SearchHistory' : 'AutoCompleteList'}
    >
      {c.items.map((s, i) => {
        const type = history ? c.entries[i - offset]?.type : undefined
        const name = history ? 'SearchHistory-item' : 'AutoCompleteItem'
        return (
          <Fragment key={i}>
            {type === 'query' &&
              c.entries[i - offset - 1]?.type === 'contact' && (
                <div className="SearchHistory-divider" />
              )}
            <div
              aria-label={
                s.contact
                  ? s.label + ' ' + s.contact.email
                  : s.ai
                    ? s.label +
                      ' ' +
                      (history ? 'Skip the search. Just ask AI.' : c.draft)
                    : s.label
              }
              role="option"
              aria-selected={i === c.selected}
              id={c.inputId + '-option-' + i}
              className={
                name +
                (s.ai && history ? ' SearchHistory-item-ai' : '') +
                (type === 'contact' ? ' SearchHistory-contact' : '') +
                (i === c.selected ? ' isSelected' : '')
              }
              onMouseMove={() => c.hover(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => c.choose(s)}
            >
              {s.ai ? (
                <>
                  <span className="AutoCompleteItem-AI">Ask AI</span>
                  {history ? 'Skip the search. Just ask AI.' : c.draft}
                </>
              ) : type === 'contact' ? (
                <>
                  <span className="SearchHistory-contact-name">{s.label}</span>
                  <span className="SearchHistory-contact-email">
                    {s.replacement}
                  </span>
                </>
              ) : s.contact ? (
                <>
                  <span className="AutoCompleteItem-contact-name AutoCompleteItem-contact-inner">
                    <Match text={s.label} term={term} />
                  </span>
                  <span className="AutoCompleteItem-contact-inner">
                    <Match text={s.contact.email} term={term} />
                  </span>
                </>
              ) : (
                <Match text={s.label} term={term} />
              )}
            </div>
          </Fragment>
        )
      })}
      {!history && <div className="AutoCompleteList-divider" />}
    </div>
  )
}
export function SemanticSearch() {
  const c = useSearchController()
  return (
    <div className="SemanticSearch-result">
      <div className="SemanticSearch-result-footer">
        <input
          aria-label="Ask AI"
          className="SemanticSearch-result-input"
          autoFocus
          defaultValue={c.draft}
          placeholder="Ask a question"
          onKeyDown={(e) => {
            if (e.key === 'Escape') c.close()
          }}
        />
      </div>
    </div>
  )
}
export function SearchBar() {
  const c = useSearchController(),
    id = c.inputId,
    underlay = useRef<HTMLDivElement>(null)
  function key(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing) return
    switch (e.key) {
      case 'Escape':
        c.escape()
        break
      case 'Enter':
        if (e.shiftKey && c.aiEnabled) c.setSemantic(true)
        else c.submit()
        break
      case 'ArrowDown':
        c.historyNext()
        break
      case 'ArrowUp':
        c.historyPrev()
        break
      case 'ArrowRight':
        if (
          e.currentTarget.selectionStart !== c.display.length ||
          !c.items.length
        )
          return
      case 'Tab':
        c.choose(
          c.current?.ai || !c.current ? c.items.find((s) => !s.ai) : c.current,
          !c.items.length,
        )
        break
      default:
        return
    }
    e.preventDefault()
    e.stopPropagation()
  }
  const token = activeToken(c.draft)
  const completion =
    c.current?.contact &&
    c.current.label.toLowerCase().startsWith(token.value.toLowerCase())
      ? token.prefix +
        (token.field ? token.field + ':' : '') +
        c.current.label +
        ' ⇥ ' +
        c.current.contact.email
      : token.prefix + (c.current?.replacement ?? '')
  const ghost =
    !c.historyMode &&
    c.current &&
    !c.current.ai &&
    completion.toLowerCase().startsWith(c.draft.toLowerCase())
      ? completion.slice(c.draft.length)
      : ''
  return (
    <div
      className={c.active ? 'ThreadListHeader isSearch' : 'ThreadListHeader'}
    >
      <button
        className="SearchIcon"
        aria-label={c.active ? 'Close' : 'Search'}
        title={c.active ? 'Close (esc)' : 'Search (/)'}
        onClick={c.active ? c.close : c.focus}
      >
        <span className="SearchIcon-focus">
          <span className="SearchIcon-icon">
            {c.active ? (
              <IconClose202179 size={12} />
            ) : (
              <IconLegacyHeaderSearch204703 size={14} />
            )}
          </span>
        </span>
      </button>
      {c.active &&
        (c.semantic ? (
          <SemanticSearch />
        ) : (
          <div className="SearchBar">
            <div className="SearchBars">
              <div className="SearchBars-width">
                <div
                  className="SearchBar-input-container"
                  aria-hidden
                  ref={underlay}
                >
                  <Underlay
                    value={c.display}
                    ghost={ghost}
                    editing={c.draft.trim() !== c.committed}
                  />
                </div>
                <div className="SearchBar-input-container Editable">
                  <textarea
                    id={id}
                    ref={c.input}
                    aria-label="Search"
                    aria-controls={
                      c.historyMode || c.items.length
                        ? id + '-choices'
                        : undefined
                    }
                    aria-autocomplete="list"
                    aria-activedescendant={
                      c.current ? id + '-option-' + c.selected : undefined
                    }
                    className="SearchBar-input Editable"
                    rows={1}
                    wrap="off"
                    spellCheck={false}
                    value={c.display}
                    onChange={(e) => c.setQuery(e.target.value)}
                    onSelect={(e) =>
                      c.setEnd(
                        e.currentTarget.selectionStart ===
                          e.currentTarget.value.length,
                      )
                    }
                    onPaste={(e) => {
                      const value = e.clipboardData.getData(
                          'application/x-superhuman-search-query',
                        ),
                        el = e.currentTarget
                      if (
                        value &&
                        !/subject:\s*"?$/i.test(
                          el.value.slice(0, el.selectionStart),
                        )
                      ) {
                        e.preventDefault()
                        c.setQuery(
                          el.value.slice(0, el.selectionStart) +
                            value +
                            el.value.slice(el.selectionEnd),
                        )
                      }
                    }}
                    onScroll={(e) => {
                      if (underlay.current)
                        underlay.current.scrollLeft = e.currentTarget.scrollLeft
                    }}
                    onKeyDown={key}
                  />
                </div>
              </div>
              {c.draft && (
                <button
                  className="SearchBar-clear"
                  aria-label="Clear search"
                  onClick={c.clear}
                >
                  ×
                </button>
              )}
            </div>
            {c.historyMode ? (
              <SearchHistory />
            ) : c.items.length ? (
              <Choices />
            ) : (
              <div className="AutoCompleteList-empty" />
            )}
            {c.historyMode && !c.entries.length && (
              <div className="AssistedSearch">
                <p>
                  Search even faster with <b>in:sent</b>, <b>is:unread</b>, and{' '}
                  <b>has:attachment</b>.
                </p>
              </div>
            )}
          </div>
        ))}
    </div>
  )
}
