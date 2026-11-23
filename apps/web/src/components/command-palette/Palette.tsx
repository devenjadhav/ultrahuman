import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
} from 'react'
import type { Contact } from '@ultrahuman/core'
import { fuzzyScore } from '@ultrahuman/core/commands'
import type { AppCommand, CommandContext } from '../../commands/catalog'
import { keysFor } from '../../commands/catalog'
import type { CommandArgument } from '../../commands/intents'
import type { CommandMailbox } from '../../commands/mailbox'
import { commandPreferences, savePreferences } from '../../commands/preferences'
import { useContactsAutocomplete } from '../../data/hooks'
import { Key, Keys, platform } from './Key'
import { showHintTooltip } from '../hints/ShowHintTooltip'
import { CommandIcon } from './CommandIcon'
import { pickerRows, type PickerRow } from './pickers'
import { suggestions } from './suggestions'
import { paletteReducer, type PaletteState } from './state'
import './palette.css'

function Highlight({
  text,
  ranges = [],
}: {
  text: string
  ranges?: [number, number][]
}) {
  let index = 0
  const fragments = ranges.flatMap(([start, end]) => {
    const part = [
      text.slice(index, start),
      <strong key={start}>{text.slice(start, end)}</strong>,
    ]
    index = end
    return part
  })
  return (
    <>
      {fragments}
      {text.slice(index)}
    </>
  )
}
type Props = {
  state: PaletteState
  change: Dispatch<Parameters<typeof paletteReducer>[1]>
  commands: AppCommand[]
  context: CommandContext
  mail: CommandMailbox
  invoke: (id: string, arg?: CommandArgument) => void
}
function ContactPalette(props: Props) {
  const contacts = useContactsAutocomplete(props.state.query)
  return <PaletteView {...props} contacts={contacts} />
}
export function Palette(props: Props) {
  const command = props.commands.find((c) => c.id === props.state.type)
  return command?.picker === 'contact' ? (
    <ContactPalette {...props} />
  ) : (
    <PaletteView {...props} contacts={[]} />
  )
}
function PaletteView(props: Props & { contacts: Contact[] }) {
  const { state, change, commands, context, mail, invoke } = props
  const command = commands.find((c) => c.id === state.type)
  const root = state.type === 'COMMAND_PALETTE',
    type = state.type!
  const input = useRef<HTMLInputElement>(null),
    list = useRef<HTMLDivElement>(null),
    dropdown = useRef<HTMLButtonElement>(null)
  const outside = useRef(false),
    [nudge, setNudge] = useState(false),
    [confirm, setConfirm] = useState<PickerRow | null>(null)
  const [now] = useState(() => new Date()),
    contacts = props.contacts
  const detailId = mail.threadIds.length === 1 ? mail.threadIds[0] : undefined
  useEffect(() => {
    if (
      !detailId ||
      !['links', 'unsubscribe', 'importance'].includes(command?.picker ?? '')
    )
      return
    const controller = new AbortController()
    void mail.box.detail(detailId, controller.signal).catch((e) => {
      if (!controller.signal.aborted) mail.box.error(e)
    })
    return () => controller.abort()
  }, [mail.box, detailId, command?.picker])
  const timeKey =
    mail.accountId + '/' + (type === 'SEND_LATER' ? 'schedule' : 'reminder')
  const [condition, setCondition] = useState(
    commandPreferences().lastTime[timeKey]?.onlyIfNoReply ?? true,
  )
  const options = type === 'SEND_LATER' ? [false, true] : [true, false]
  const [menu, setMenu] = useState(false),
    [option, setOption] = useState(0)
  const hasDropdown =
    command?.picker === 'time' &&
    type !== 'JUMP_TO_DATE' &&
    (type !== 'SEND_LATER' || !!mail.draft?.inReplyToMessageId)
  useLayoutEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [type])
  useEffect(() => {
    if (!root || commandPreferences().nudgeSeen || !mail.list.ids.length) return
    const timer = setTimeout(() => setNudge(true), 3000)
    return () => {
      clearTimeout(timer)
      savePreferences({ nudgeSeen: true })
    }
  }, [root, mail.list.ids.length])
  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: 'nearest' })
  }, [state.highlight])
  const prompt = root
    ? 'Superhuman Command'
    : command?.picker === 'time'
      ? ({ SEND_LATER: 'Send later', JUMP_TO_DATE: 'Jump to Date' }[type] ??
        'Remind me')
      : ({
          LABEL: mail.labels.some(
            (l) =>
              l.type === 'user' &&
              mail.threads.length &&
              mail.threads.every((t) => t.labelIds.includes(l.id)),
          )
            ? 'Add or Remove label'
            : 'Add label',
          MOVE: 'Move to …',
          SWITCH_ACCOUNT_N: 'Accounts',
          OPEN: 'Open',
          MARK_SPAM: 'Mark Spam',
          GENERATE_MCP_TOKEN: 'Enter a name for the MCP token',
          NEW_SPLIT_INBOX: 'Split Inbox',
          RECOVER_DRAFT: 'Send failed',
        }[type] ?? command?.title)
  const hidden = [
    'filter',
    'spam',
    'unsubscribe',
    'account',
    'importance',
    'help',
    'support',
    'invite',
    'recover',
  ].includes(command?.picker ?? '')
  const matches = root ? suggestions(commands, context, state.query) : []
  let rows: PickerRow[] = root
    ? matches.map(({ command, title, ranges }) => ({
        id: command.id,
        title,
        ranges,
        link: command.link,
        keys: keysFor(command, platform, context.region)[0],
      }))
    : command
      ? pickerRows(command, mail, state.query, contacts, now)
      : []
  if (
    root &&
    context.ai &&
    context.askAIFromCommand &&
    navigator.onLine &&
    state.query.trim() &&
    matches.filter((r) => r.score >= 0.98).length < 5
  )
    rows.push({
      id: 'ASK_AI',
      title:
        'Ask AI "' +
        (state.query.length > 48
          ? state.query.slice(0, 48) + '…'
          : state.query) +
        '"',
      argument: { value: state.query },
    })
  if (!rows.length)
    rows = [
      {
        id: 'empty',
        title: root ? 'Try: “search”, “remind me”, “sent”' : 'No matches',
        inert: true,
        footer: true,
      },
    ]
  const index = Math.min(state.highlight, rows.length - 1)
  const choose = (
    row: PickerRow | undefined,
    alternate = false,
    confirmed = false,
  ) => {
    if (!row || row.inert) return
    if (
      !confirmed &&
      ((row.argument?.create && command?.picker === 'label') ||
        (command?.picker === 'importance' &&
          row.argument?.value !== 'conversation'))
    ) {
      setConfirm(row)
      return
    }
    if (row.link && (alternate || command?.picker === 'links')) {
      window.open(row.link, '_blank', 'noopener,noreferrer')
      change({ type: 'invoke' })
      return
    }
    if (command?.picker === 'help' && row.title === 'Shortcuts') {
      invoke('SHORTCUTS_HELP')
      return
    }
    if (
      type === 'MOVE' &&
      mail.threads.length === 1 &&
      ['__important', '__other'].includes(row.argument?.value ?? '')
    ) {
      invoke(
        row.argument!.value === '__important'
          ? 'MOVE_TO_IMPORTANT'
          : 'MOVE_TO_OTHER',
      )
      return
    }
    if (root) {
      invoke(row.id, row.argument)
      return
    }
    if (command?.picker === 'time' && row.argument?.at)
      savePreferences({
        lastTime: {
          ...commandPreferences().lastTime,
          [timeKey]: {
            date: row.argument.at,
            label: row.title,
            onlyIfNoReply: condition,
          },
        },
      })
    if (command?.picker === 'account' && row.argument?.value === 'add')
      invoke('ADD_ACCOUNT', {})
    else if (command?.picker === 'time' && row.argument?.value === 'remove')
      invoke('REMOVE_REMINDER', {})
    else
      invoke(type, {
        ...row.argument,
        ...(hasDropdown ? { onlyIfNoReply: condition } : {}),
      })
  }
  function showMenu() {
    setMenu(true)
    setOption(options.indexOf(condition))
    dropdown.current?.focus()
  }
  function hideMenu() {
    setMenu(false)
    input.current?.focus()
  }
  function keyDown(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    const mod = platform === 'mac' ? e.metaKey : e.ctrlKey
    const esc =
      e.key === 'Escape' ||
      (platform === 'mac' && e.ctrlKey && e.key === '[') ||
      (commandPreferences().backtick && e.key === '`')
    if (confirm) {
      if (esc) {
        setConfirm(null)
        requestAnimationFrame(() => input.current?.focus())
      } else if (e.key === 'Enter') choose(confirm, false, true)
      else return
    } else if (e.key === '/' && (platform === 'mac' ? e.ctrlKey : e.altKey)) {
      invoke('COPY_PRIVATE_CURRENT_LOCATION_LINK')
    } else if (mod && e.key.toLowerCase() === 'k') {
      if (root) change({ type: 'close' })
    } else if (menu) {
      if (esc || ['ArrowLeft', 'Tab'].includes(e.key)) hideMenu()
      else if (['ArrowUp', 'ArrowDown', 'j', 'k'].includes(e.key))
        setOption(1 - option)
      else if (e.key === 'Enter') {
        setCondition(options[option]!)
        hideMenu()
      } else return
    } else if (esc) change({ type: 'escape' })
    else if (
      hasDropdown &&
      mod &&
      e.shiftKey &&
      e.key.toLowerCase() === (type === 'SEND_LATER' ? 'l' : 'h')
    )
      setCondition(!condition)
    else if (
      (e.key === 'Tab' ||
        (e.key === 'ArrowRight' &&
          input.current?.selectionStart === state.query.length &&
          input.current?.selectionEnd === state.query.length)) &&
      hasDropdown
    )
      showMenu()
    else if (e.key === 'Enter' || e.key === 'Tab') {
      if (!e.repeat) choose(rows[index], mod || e.shiftKey)
    } else if (
      ['ArrowDown', 'ArrowUp'].includes(e.key) ||
      (e.ctrlKey && ['j', 'k'].includes(e.key))
    ) {
      const down = ['ArrowDown', 'j'].includes(e.key)
      change({
        type: 'highlight',
        index:
          mod && e.key.startsWith('Arrow')
            ? down
              ? rows.length - 1
              : 0
            : (index + (down ? 1 : -1) + rows.length) % rows.length,
      })
    } else if (
      context.developer &&
      mod &&
      e.key === 'c' &&
      input.current?.selectionStart === input.current?.selectionEnd
    )
      void navigator.clipboard?.writeText(rows[index]?.title ?? '')
    else if (mod && e.key === 'o' && type === 'OPEN') change({ type: 'close' })
    else if (mod && e.key === ';') invoke('USE_SNIPPETS')
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  const importance = command?.picker === 'importance',
    destination = type === 'MOVE_TO_IMPORTANT' ? 'Important' : 'Other'
  const noun = type === 'MOVE' && context.microsoft ? 'folder' : 'label'
  const confirmTitle = importance
    ? 'Move ' +
      (confirm?.argument?.value?.includes('@') ? 'sender' : 'domain') +
      ' to ' +
      destination
    : noun === 'folder'
      ? 'Create Folder'
      : 'Create Label'
  const rowView = (row: PickerRow, i: number) => (
    <div
      key={row.id}
      id={'command-row-' + i}
      role="option"
      aria-selected={i === index && !row.inert}
      aria-disabled={row.inert}
      className={[
        'Command-item',
        'Command-item-' + row.id,
        i === index && !row.inert && 'Command-item-active',
        row.inert && 'Command-item-inert',
      ]
        .filter(Boolean)
        .join(' ')}
      onMouseMove={() => {
        if (i !== index || !state.expanded)
          change({ type: 'highlight', index: i })
      }}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => choose(row, e.shiftKey || e.metaKey || e.ctrlKey)}
    >
      <span className="Command-item-meta-left">
        <CommandIcon id={root ? row.id : type} />
      </span>
      <span className="Command-item-title">
        <Highlight
          text={row.title}
          ranges={row.ranges ?? fuzzyScore(state.query, row.title)?.ranges}
        />
      </span>
      <span className="Command-item-meta-right">
        {row.inUse && <span className="Command-item-tick" />}
        {row.side && <span className="Command-item-sideTitle">{row.side}</span>}
        {row.keys && (
          <Keys
            combo={row.keys.replace(
              'ctralt',
              platform === 'mac' ? 'ctrl' : 'alt',
            )}
          />
        )}
      </span>
    </div>
  )
  return (
    <div
      className={`Command Command-font-operator Command-${type}${hidden ? ' Command-hide-input' : ''}`}
      onKeyDown={keyDown}
      onMouseDown={(e) => {
        outside.current = e.target === e.currentTarget
      }}
      onMouseUp={(e) => {
        if (!context.demo && outside.current && e.target === e.currentTarget)
          change({ type: 'close' })
      }}
    >
      <section
        className="Command-inner"
        role="dialog"
        aria-modal="true"
        aria-label={prompt}
        onClick={(e) => {
          if (!menu && !confirm && !(e.target as Element).closest('.Dropdown'))
            input.current?.focus()
        }}
      >
        <header className="Command-header">
          <span className="Command-header-icon">
            <CommandIcon id={type} />
          </span>
          <div className="Command-header-text">
            {confirm ? confirmTitle : prompt}
          </div>
        </header>
        {confirm ? (
          <div className="Command-confirm">
            <p>
              {importance
                ? 'Move all messages, including any future messages, from ' +
                  confirm.argument?.value +
                  '?'
                : 'Would you like to create the ' +
                  noun +
                  ' "' +
                  confirm.argument?.value +
                  '"?'}{' '}
            </p>
            <button autoFocus onClick={() => choose(confirm, false, true)}>
              {importance ? 'Move' : 'Create'}
            </button>
            <button
              onClick={() => {
                setConfirm(null)
                requestAnimationFrame(() => input.current?.focus())
              }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="Command-body">
            <div className="Command-input-container">
              {hasDropdown && (
                <div
                  className={'Dropdown' + (menu ? ' Dropdown-open' : '')}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget))
                      setMenu(false)
                  }}
                >
                  <div className="Dropdown-button-wrapper">
                    <button
                      className="Dropdown-button"
                      ref={dropdown}
                      aria-expanded={menu}
                      onClick={(e) => {
                        e.stopPropagation()
                        menu ? hideMenu() : showMenu()
                      }}
                    >
                      {condition ? 'if no reply' : 'regardless'}{' '}
                      <span className="Dropdown-button-arrow">⌄</span>
                    </button>
                  </div>
                  {menu && (
                    <div className="Dropdown-menu">
                      {options.map((condition, i) => (
                        <button
                          key={String(condition)}
                          className={
                            'Dropdown-menu-item' +
                            (i === option
                              ? ' Dropdown-menu-item-highlighted'
                              : '')
                          }
                          onMouseMove={() => setOption(i)}
                          onClick={() => {
                            setCondition(condition)
                            hideMenu()
                            if (!condition) showHintTooltip('REMIND_REGARDLESS')
                          }}
                        >
                          <span className="Dropdown-menu-item-text">
                            {condition ? 'if no reply' : 'regardless'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="Command-input-inner-container">
                <input
                  ref={input}
                  className={
                    'Command-input' +
                    (nudge && !state.query ? ' gradientText' : '')
                  }
                  role="combobox"
                  aria-label={prompt}
                  aria-controls="command-rows"
                  aria-expanded
                  aria-activedescendant={'command-row-' + index}
                  spellCheck={false}
                  autoComplete="off"
                  readOnly={hidden}
                  placeholder={
                    command?.picker === 'time'
                      ? type === 'JUMP_TO_DATE'
                        ? 'Try: nov 5, 2 weeks, 2028'
                        : 'Try: 8 am, 3 days, aug 7'
                      : type === 'NEW_SPLIT_INBOX'
                        ? 'Name'
                        : nudge
                          ? 'Try: label, folder, trash, or unread'
                          : ''
                  }
                  value={state.query}
                  onChange={(e) =>
                    change({ type: 'query', query: e.target.value })
                  }
                />
              </div>
            </div>
            <div
              className="Command-suggestions"
              ref={list}
              id="command-rows"
              role="listbox"
              onScroll={() => change({ type: 'expand' })}
            >
              {rows.map((r, i) =>
                !r.footer && (i < 10 || state.expanded) ? rowView(r, i) : null,
              )}
            </div>
            {rows.some((r) => r.footer) && (
              <div className="Command-footer">
                <div className="Command-break" />
                {rows.map((r, i) => (r.footer ? rowView(r, i) : null))}
              </div>
            )}
            {root && state.query.endsWith('j') && rows.length > 1 && (
              <div className="Command-footer">
                <div className="Command-break" />
                <div className="Command-item Command-item-inert">
                  Hint: hit <Key label="ctrl" />
                  <Key label="J" /> to move down!
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
