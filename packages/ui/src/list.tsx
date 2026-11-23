import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type ButtonHTMLAttributes,
  type RefObject,
} from 'react'
import { IconLegacyActionChevronDown } from './icons/IconLegacyActionChevronDown'
import { createPortal } from 'react-dom'
import { layerTarget } from './portal'
import { IconX } from './icons/IconX'
import { darkScope } from './theme'

export interface ListOption {
  value: string
  label: string
  hasDivider?: boolean
  className?: string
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
  commandKeys,
  actions = false,
}: ListProps & {
  actions?: boolean
  kind: ListKind
  commandKeys?: boolean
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
    const key = commandKeys
      ? ({ j: 'ArrowDown', k: 'ArrowUp', ArrowLeft: 'Escape', Tab: 'Escape' }[
          e.key
        ] ?? e.key)
      : e.key
    switch (key) {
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
      role={actions ? 'menu' : 'listbox'}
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
          {onClose && isList && (
            <button
              type="button"
              className="GenericList-close"
              aria-label="Close"
              onClick={onClose}
            >
              <IconX size={12} />
            </button>
          )}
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
              {row.hasDivider && <hr className="GenericList-divider" />}
              {row.section && row.section !== options[i - 1]?.section && (
                <div className="GenericList-title" role="presentation">
                  <span>{row.section}</span>
                </div>
              )}
              <div
                role={actions ? 'menuitem' : 'option'}
                id={id + '-' + i}
                aria-selected={
                  actions
                    ? undefined
                    : (selectedValues?.includes(row.value) ??
                      row.value === value)
                }
                aria-disabled={row.disabled}
                data-active={current}
                className={`${rowClass} ${row.className ?? ''} ${!isList && !classic ? 'GenericDropdown-row-' + i + (current ? ' selected' : '') + (row.disabled ? ' is-disabled' : '') : ''} ${row.disabled ? 'disabled' : ''} ${current && classic ? 'Dropdown-menu-item-highlighted' : ''}`}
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
  triggerRef?: RefObject<HTMLButtonElement>
  triggerProps?: ButtonHTMLAttributes<HTMLButtonElement> & {
    'data-field'?: string
  }
  openOnFocus?: boolean
  commandKeys?: boolean
  placeholder?: string
  disabled?: boolean
}
export interface GenericDropdownProps extends DropdownProps {
  selectedValues?: readonly string[]
  onClear?: (value: string) => void
  popoverMode?: 'adaptive' | 'dark'
  multiSelectSeparator?: string
}
interface ActionMenuProps {
  label: string
  trigger: ReactNode
  actions: readonly { label: string; run: () => void; keepOpen?: boolean }[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
  layer?: Parameters<typeof layerTarget>[0]
}

function Menu({
  kind,
  selectedValues,
  triggerRef,
  triggerProps,
  openOnFocus,
  commandKeys,
  onClear,
  multiSelectSeparator,
  popoverMode = 'adaptive',
  placeholder = 'Select',
  disabled,
  onSelect,
  onClose,
  actionMenu,
  ...props
}: Omit<GenericDropdownProps, 'onSelect'> & {
  onSelect?: ListProps['onSelect']
  kind: Exclude<ListKind, 'GenericList'>
  actionMenu?: ActionMenuProps
}) {
  const [localOpen, setLocalOpen] = useState(false)
  const open = actionMenu?.open ?? localOpen
  const setOpen = (value: boolean) => {
    setLocalOpen(value)
    actionMenu?.onOpenChange?.(value)
  }
  const container = useRef<HTMLDivElement>(null)
  const localTrigger = useRef<HTMLButtonElement>(null)
  const trigger = triggerRef ?? localTrigger
  const restoring = useRef(false)
  const popup = useRef<HTMLDivElement>(null)
  const owner = useId()
  const [position, setPosition] = useState({ left: 0, top: 0 })
  const close = () => {
    setOpen(false)
    restoring.current = true
    trigger.current?.focus()
    restoring.current = false
    onClose?.()
  }
  const show = open && !disabled
  useLayoutEffect(() => {
    const node = trigger.current,
      menu = popup.current
    if (!show || !node || !menu) return
    const win = node.ownerDocument.defaultView!
    function update() {
      const a = node!.getBoundingClientRect(),
        b = menu!.getBoundingClientRect()
      const top =
        a.bottom + b.height + 2 > win.innerHeight && a.top > b.height
          ? a.top - b.height - 2
          : a.bottom + 2
      setPosition({
        left: Math.max(
          0,
          Math.min(a.left + (a.width - b.width) / 2, win.innerWidth - b.width),
        ),
        top: Math.max(0, Math.min(top, win.innerHeight - b.height)),
      })
    }
    update()
    win.addEventListener('resize', update)
    win.addEventListener('scroll', update, true)
    return () => {
      win.removeEventListener('resize', update)
      win.removeEventListener('scroll', update, true)
    }
  }, [show, props.options])
  useEffect(() => {
    const doc = container.current?.ownerDocument
    if (!show || !doc) return
    const outside = (e: PointerEvent) => {
      if (
        !container.current?.contains(e.target as Node) &&
        !popup.current?.contains(e.target as Node)
      ) {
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
      actions={!!actionMenu}
      commandKeys={commandKeys}
      selectedValues={selectedValues}
      focus
      onClose={close}
      onSelect={(v) => {
        if (actionMenu) {
          const action = actionMenu.actions.find((row) => row.label === v)
          if (!action?.keepOpen) close()
          action?.run()
          return
        }
        onSelect?.(v)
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
        if (
          show &&
          !e.currentTarget.contains(e.relatedTarget) &&
          e.relatedTarget
            ?.closest('[data-menu-owner]')
            ?.getAttribute('data-menu-owner') !== owner
        )
          setOpen(false)
      }}
    >
      <div className={classic ? 'Dropdown-button-wrapper' : undefined}>
        <button
          type="button"
          {...triggerProps}
          ref={trigger}
          onFocus={() => {
            if (openOnFocus && !restoring.current) setOpen(true)
          }}
          className={
            actionMenu
              ? 'DropdownSelector-action-button'
              : classic
                ? 'Dropdown-button'
                : kind === 'GenericDropdown'
                  ? 'GenericDropdown' +
                    (selectedValues?.length ? ' has-multi-select-items' : '')
                  : 'DropdownSelector-button isClickable'
          }
          disabled={disabled}
          aria-label={props.label}
          aria-haspopup={actionMenu ? 'menu' : 'listbox'}
          aria-expanded={show}
          onClick={() => setOpen(!!openOnFocus || !open)}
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
          {actionMenu ? (
            actionMenu.trigger
          ) : (
            <>
              <span
                className={
                  kind === 'GenericDropdown'
                    ? 'GenericDropdown-value'
                    : kind === 'DropdownSelector'
                      ? 'DropdownSelector-default-value'
                      : undefined
                }
              >
                {selectedValues?.length ? (
                  selectedValues.map((v, i) => (
                    <span className="GenericDropdown-multi-select" key={v}>
                      <span className="GenericDropdown-multi-select-value">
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
                      </span>
                      {i + 1 < selectedValues.length && (
                        <span className="GenericDropdown-multi-select-separator">
                          {multiSelectSeparator}
                        </span>
                      )}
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
                    classic
                      ? 'Dropdown-button-arrow'
                      : kind + '-dropdown-button'
                  }
                >
                  <IconLegacyActionChevronDown size={12} />
                </span>
              </span>
            </>
          )}
        </button>
      </div>
      {show &&
        (classic
          ? options
          : trigger.current &&
            createPortal(
              <div
                ref={popup}
                data-menu-owner={owner}
                style={{ position: 'fixed', ...position }}
                {...(popoverMode === 'dark' ? darkScope : {})}
                className="Tooltip placement-bottom GenericDropdown-items-list-tooltip"
              >
                <div className="Tooltip-inner">{options}</div>
              </div>,
              trigger.current.closest('[role=dialog],[role=alertdialog]') ??
                layerTarget(
                  actionMenu?.layer ?? 'tethered',
                  trigger.current.ownerDocument,
                ),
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

/** A menu of commands using the same positioning and keyboard handling as a selector. */
export function ActionMenu(props: ActionMenuProps) {
  return (
    <Menu
      kind="DropdownSelector"
      label={props.label}
      actionMenu={props}
      options={props.actions.map(({ label }) => ({ label, value: label }))}
    />
  )
}
