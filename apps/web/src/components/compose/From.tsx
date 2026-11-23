import { useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { EmailAddress } from '@ultrahuman/core'
export function From({
  aliases,
  value,
  onChange,
}: {
  aliases: EmailAddress[]
  value: EmailAddress
  onChange: (a: EmailAddress) => void
}) {
  const trigger = useRef<HTMLButtonElement>(null),
    id = useId(),
    [open, setOpen] = useState(false),
    [index, setIndex] = useState(0)
  const rect = open ? trigger.current?.getBoundingClientRect() : null
  function show() {
    setIndex(
      Math.max(
        0,
        aliases.findIndex((a) => a.email === value.email),
      ),
    )
    setOpen(true)
  }
  function pick(i: number) {
    onChange(aliases[i]!)
    setOpen(false)
  }
  return (
    <div className="From">
      <span className="From-label" onClick={() => trigger.current?.focus()}>
        From
      </span>
      <div className="DropdownSelector">
        <button
          ref={trigger}
          type="button"
          role="combobox"
          aria-label="From"
          aria-expanded={open}
          aria-controls={id}
          aria-activedescendant={open ? id + '-' + index : undefined}
          className="DropdownSelector-button"
          data-field="from"
          tabIndex={4}
          onFocus={show}
          onBlur={() => setOpen(false)}
          onClick={show}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && open) {
              e.stopPropagation()
              e.preventDefault()
              setOpen(false)
              return
            }
            if (e.ctrlKey || e.metaKey) return
            if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault()
              setOpen(true)
              setIndex(
                (index + (e.key === 'ArrowUp' ? -1 : 1) + aliases.length) %
                  aliases.length,
              )
              return
            }
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              if (open) pick(index)
              else show()
            }
          }}
        >
          {value.name || value.email}
        </button>
        {rect &&
          createPortal(
            <div
              className="ContactSelectorList ContactSelectorList-dropdown-selector"
              id={id}
              role="listbox"
              aria-label="From addresses"
              style={{
                position: 'fixed',
                top: rect.bottom + 2,
                left: Math.min(rect.left, window.innerWidth - 280),
              }}
            >
              <div className="ContactSelectorScrollBar-content">
                {aliases.map((a, i) => (
                  <div
                    role="option"
                    aria-selected={index === i}
                    id={id + '-' + i}
                    key={a.email}
                    className={
                      'ContactSelectorItem' + (index === i ? ' isSelected' : '')
                    }
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(i)}
                    onMouseEnter={() => setIndex(i)}
                  >
                    <span className="ContactSelectorItem-name">{a.name}</span>
                    <span className="ContactSelectorItem-email">{a.email}</span>
                  </div>
                ))}
              </div>
            </div>,
            trigger.current!.closest('[data-origin-theme]') ?? document.body,
          )}
      </div>
    </div>
  )
}
