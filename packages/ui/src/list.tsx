import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { IconLegacyActionChevronDown } from './icons/IconLegacyActionChevronDown'
import { darkScope } from './theme'

export interface ListOption {
  value: string
  label: string
  content?: ReactNode
  section?: string
  disabled?: boolean
}
export interface ListProps {
  options: readonly ListOption[]
  value?: string
  onSelect: (value: string) => void
  onClose?: () => void
  title?: string
  label?: string
}
type ListKind =
  'GenericList' | 'Dropdown' | 'GenericDropdown' | 'DropdownSelector'
function Options({
  options,
  value,
  onSelect,
  onClose,
  title,
  label,
  kind,
  focus = false,
  selectedValues,
}: ListProps & {
  kind: ListKind
  focus?: boolean
  selectedValues?: readonly string[]
}) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const typed = useRef({ text: '', time: 0 })
  const [highlight, setHighlight] = useState(value)
  const enabled = options.filter((row) => !row.disabled)
  const active =
    enabled.find((row) => row.value === highlight) ??
    enabled.find((row) => row.value === value) ??
    enabled[0]
  const index = active ? enabled.indexOf(active) : -1
  useLayoutEffect(() => {
    if (focus) box.current?.focus()
  }, [focus])
  useEffect(() => {
    if (box.current?.ownerDocument.activeElement === box.current)
      box.current
        ?.querySelector('[data-active="true"]')
        ?.scrollIntoView?.({ block: 'nearest' })
  }, [active?.value])
  function navigate(e: KeyboardEvent) {
    let next: ListOption | undefined
    switch (e.key) {
      case 'ArrowDown':
        next = enabled[(index + 1) % enabled.length]
        break
      case 'ArrowUp':
        next = enabled[(index - 1 + enabled.length) % enabled.length]
        break
      case 'Home':
        next = enabled[0]
        break
      case 'End':
        next = enabled.at(-1)
        break
      case 'Enter':
      case ' ':
        if (active) onSelect(active.value)
        break
      case 'Escape':
        if (!onClose) return
        onClose()
        break
      default: {
        if (e.key.length !== 1 || e.altKey || e.ctrlKey || e.metaKey) return
        const now = Date.now(),
          key = e.key.toLocaleLowerCase()
        const prefix =
          now - typed.current.time < 500 ? typed.current.text + key : key
        typed.current = { text: prefix, time: now }
        const match = [
          ...enabled.slice(index + 1),
          ...enabled.slice(0, index + 1),
        ]
        const term = Array.from(prefix).every((c) => c === key) ? key : prefix
        next = match.find((row) =>
          row.label.toLocaleLowerCase().startsWith(term),
        )
      }
    }
    e.preventDefault()
    e.stopPropagation()
    if (next) setHighlight(next.value)
  }
  const isList = kind === 'GenericList',
    classic = kind === 'Dropdown'
  return (
    <div
      ref={box}
      role="listbox"
      aria-multiselectable={selectedValues ? true : undefined}
      tabIndex={0}
      aria-label={label ?? title ?? 'Options'}
      aria-activedescendant={
        active ? `${id}-${options.indexOf(active)}` : undefined
      }
      className={
        isList
          ? 'GenericList'
          : classic
            ? 'Dropdown-menu'
            : 'GenericDropdown-scrollbar'
      }
      onKeyDown={navigate}
    >
      {title && (
        <div className="GenericList-title">
          <span>{title}</span>
        </div>
      )}
      <div className={isList ? 'GenericList-content' : undefined}>
        {options.map((row, i) => {
          const current = row === active
          const rowClass = isList
            ? 'GenericList-content-item'
            : classic
              ? 'Dropdown-menu-item'
              : 'GenericDropdown-item-row'
          return (
            <Fragment key={row.value}>
              {row.section && row.section !== options[i - 1]?.section && (
                <div className="GenericList-title" role="presentation">
                  <span>{row.section}</span>
                </div>
              )}
              <div
                role="option"
                id={id + '-' + i}
                aria-selected={
                  selectedValues?.includes(row.value) ?? row.value === value
                }
                aria-disabled={row.disabled}
                data-active={current}
                className={`${rowClass} ${!isList && !classic ? 'GenericDropdown-row-' + i + (current ? ' selected' : '') + (row.disabled ? ' is-disabled' : '') : ''} ${row.disabled ? 'disabled' : ''} ${current && classic ? 'Dropdown-menu-item-highlighted' : ''}`}
                onMouseMove={() => {
                  if (!row.disabled) setHighlight(row.value)
                }}
                onClick={() => {
                  if (!row.disabled) onSelect(row.value)
                }}
              >
                <span
                  className={
                    classic
                      ? 'Dropdown-menu-item-text'
                      : isList
                        ? undefined
                        : 'GenericDropdown-item-row-value'
                  }
                >
                  {row.content ?? row.label}
                </span>
              </div>
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}
export function GenericList(props: ListProps) {
  return <Options {...props} kind="GenericList" />
}

export interface DropdownProps extends ListProps {
  placeholder?: string
  disabled?: boolean
}
export interface GenericDropdownProps extends DropdownProps {
  selectedValues?: readonly string[]
  onClear?: (value: string) => void
  multiSelectSeparator?: string
}
function Menu({
  kind,
  selectedValues,
  onClear,
  multiSelectSeparator,
  placeholder = 'Select',
  disabled,
  onSelect,
  onClose,
  ...props
}: GenericDropdownProps & { kind: Exclude<ListKind, 'GenericList'> }) {
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    onClose?.()
    trigger.current?.focus()
  }
  const show = open && !disabled
  useEffect(() => {
    const doc = container.current?.ownerDocument
    if (!show || !doc) return
    const outside = (e: PointerEvent) => {
      if (!container.current?.contains(e.target as Node)) {
        setOpen(false)
        onClose?.()
      }
    }
    doc.addEventListener('pointerdown', outside)
    return () => doc.removeEventListener('pointerdown', outside)
  }, [show, onClose])
  const selected = props.options.find((row) => row.value === props.value)
  const classic = kind === 'Dropdown'
  const options = (
    <Options
      {...props}
      kind={kind}
      selectedValues={selectedValues}
      focus
      onClose={close}
      onSelect={(v) => {
        onSelect(v)
        if (!selectedValues) close()
      }}
    />
  )
  return (
    <div
      style={{ position: 'relative' }}
      className={
        classic
          ? 'Dropdown' +
            (show ? ' Dropdown-open' : '') +
            (disabled ? ' Dropdown-disabled' : '')
          : undefined
      }
      ref={container}
      onBlur={(e) => {
        if (show && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <div className={classic ? 'Dropdown-button-wrapper' : undefined}>
        <button
          type="button"
          ref={trigger}
          className={
            classic
              ? 'Dropdown-button'
              : kind === 'GenericDropdown'
                ? 'GenericDropdown' +
                  (selectedValues?.length ? ' has-multi-select-items' : '')
                : 'DropdownSelector-button isClickable'
          }
          disabled={disabled}
          aria-label={props.label}
          aria-haspopup="listbox"
          aria-expanded={show}
          onClick={() => setOpen((v) => !v)}
          onKeyDown={(e) => {
            if ((e.key === 'Backspace' || e.key === 'Delete') && onClear) {
              const last = selectedValues?.at(-1) ?? props.value
              if (last) {
                e.preventDefault()
                onClear(last)
              }
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setOpen(true)
            }
          }}
        >
          <span
            className={
              kind === 'GenericDropdown' ? 'GenericDropdown-value' : undefined
            }
          >
            {selectedValues?.length ? (
              selectedValues.map((v, i) => (
                <span className="GenericDropdown-multi-select" key={v}>
                  <span className="GenericDropdown-selected-value-multi">
                    {props.options.find((o) => o.value === v)?.label ?? v}
                  </span>
                  {onClear && (
                    <span
                      className="GenericDropdown-close-button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onClear(v)
                      }}
                    >
                      ×
                    </span>
                  )}
                  {i + 1 < selectedValues.length && multiSelectSeparator}
                </span>
              ))
            ) : (
              <span
                className={
                  kind === 'GenericDropdown' && selected
                    ? 'GenericDropdown-selected-value'
                    : kind === 'GenericDropdown'
                      ? 'GenericDropdown-placeholder'
                      : undefined
                }
              >
                {selected?.label ?? placeholder}
              </span>
            )}
          </span>
          <span
            className={
              kind === 'GenericDropdown'
                ? 'GenericDropdown-icons-container'
                : undefined
            }
          >
            <span
              className={
                classic ? 'Dropdown-button-arrow' : kind + '-dropdown-button'
              }
            >
              <IconLegacyActionChevronDown size={12} />
            </span>
          </span>
        </button>
      </div>
      {show &&
        (classic ? (
          options
        ) : (
          <div
            {...darkScope}
            className="Tooltip placement-bottom GenericDropdown-items-list-tooltip"
          >
            <div className="Tooltip-inner">{options}</div>
          </div>
        ))}
    </div>
  )
}
export const Dropdown = (props: DropdownProps) => (
  <Menu {...props} kind="Dropdown" />
)
export const GenericDropdown = (props: GenericDropdownProps) => (
  <Menu {...props} kind="GenericDropdown" />
)
export const DropdownSelector = (props: DropdownProps) => (
  <Menu {...props} kind="DropdownSelector" />
)
