import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { ShortcutEngine } from '@ultrahuman/core/shortcuts'
import type { ListId } from '@ultrahuman/core'
import { catalog, type AppCommand, type CommandContext } from './catalog'
import { bindingTable, bindRegion, engineScope } from './bindings'
import { commandPreferences } from './preferences'
import { useCommandMailbox } from './mailbox'
import type { CommandArgument } from './intents'
import { acceptsTyping } from './typing'
import { present } from './presentation'
import { Palette } from '../components/command-palette/Palette'
import {
  paletteReducer,
  initialState,
} from '../components/command-palette/state'
import { platform } from '../components/command-palette/Key'
import {
  ShortcutsHelp,
  ShortcutPanel,
} from '../components/shortcuts-help/Panels'
import type { HelpFlags } from '../components/shortcuts-help/groups'
import {
  ShowHintTooltip,
  showHintTooltip,
  type HintId,
} from '../components/hints/ShowHintTooltip'

interface Commands {
  invoke(id: string, arg?: CommandArgument): boolean
  push(region: string): () => void
  register(command: AppCommand): () => void
  region: string
}
const System = createContext<Commands | null>(null)
export function useCommandSystem() {
  const system = useContext(System)
  if (!system)
    throw new Error('Mount CommandSystemProvider inside the active mailbox.')
  return system
}
export function useScope(region: string) {
  const { push } = useCommandSystem()
  useLayoutEffect(() => push(region), [push, region])
}
export function useCommand(id: string) {
  const { invoke } = useCommandSystem()
  return useCallback((args?: CommandArgument) => invoke(id, args), [invoke, id])
}
const mouseHints: Partial<Record<string, HintId>> = {
  COMMAND_PALETTE: 'COMMAND_PALETTE',
  COMPOSE: 'COMPOSE',
  SEARCH: 'SEARCH',
  MARK_DONE: 'MARK_DONE',
  MARK_NOT_DONE: 'UNDO_MARK_DONE',
  SNOOZE: 'SNOOZE',
  UNDO: 'UNDO',
  MOVE: 'MOVE',
  NEXT_CONVERSATION: 'NEXT_THREAD',
  PREVIOUS_CONVERSATION: 'PREVIOUS_THREAD',
  REPLY: 'REPLY',
  FORWARD: 'FORWARD',
}
export function useMouseCommand(id: string) {
  const run = useCommand(id)
  return useCallback(
    (args?: CommandArgument) => {
      const accepted = run(args),
        hint = mouseHints[id]
      if (accepted && hint) showHintTooltip(hint)
      return accepted
    },
    [id, run],
  )
}
export function useRegionalCommand(command: AppCommand) {
  const { register } = useCommandSystem()
  useLayoutEffect(() => register(command), [register, command])
}
function priority(region: string) {
  return { global: 0, list: 1, thread: 2, compose: 3, dialog: 4, palette: 5 }[
    engineScope(region)
  ]
}
const repeatable =
  /^(MOVE_UP|MOVE_DOWN|PAGE_UP|PAGE_DOWN|NEXT_SPLIT|PREVIOUS_SPLIT|EXTEND_SELECTION_|MESSAGE_NEXT|MESSAGE_PREVIOUS|LABEL_SWITCHER_NAV|ACTION_PANE_UP_DOWN)/
export function CommandSystemProvider({
  children,
  listId,
  draftId,
  messageId,
  flags = {},
  panels = true,
  disabled = false,
}: PropsWithChildren<{
  listId?: ListId
  draftId?: string
  messageId?: string
  flags?: HelpFlags
  panels?: boolean
  disabled?: boolean
}>) {
  const mail = useCommandMailbox(listId, draftId, messageId)
  const [frames, setFrames] = useState<{ region: string }[]>([]),
    [extensions, setExtensions] = useState<AppCommand[]>([])
  const [help, setHelp] = useState(false),
    [go, setGo] = useState(false)
  const [palette, change] = useReducer(paletteReducer, initialState)
  const focus = useRef<HTMLElement | null>(null)
  const push = useCallback((region: string) => {
    const frame = { region }
    setFrames((f) => [...f, frame])
    return () => setFrames((f) => f.filter((x) => x !== frame))
  }, [])
  const register = useCallback((command: AppCommand) => {
    setExtensions((cs) => [command, ...cs])
    return () => setExtensions((cs) => cs.filter((c) => c !== command))
  }, [])
  const region =
    [...frames]
      .reverse()
      .sort((a, b) => priority(b.region) - priority(a.region))[0]?.region ??
    {
      thread: 'thread',
      compose: 'compose',
      calendar: 'calendar',
      settings: 'dialog',
    }[mail.route.kind as string] ??
    'list'
  const active = palette.type ? 'command' : help ? 'help' : region
  const provider = mail.accounts[mail.accountIndex]?.provider
  const microsoft = provider === 'outlook'
  const context: CommandContext = {
    ...flags,
    sendAndDone:
      flags.sendAndDone ??
      commandPreferences().toggles[mail.accountId + '/ENABLE_SEND_MARK_DONE'],
    accountId: mail.accountId,
    draftId: mail.draftId,
    messageId: mail.messageId,
    microsoft,
    gmail: provider === 'gmail',
    region,
    theme: mail.theme,
    listId: mail.listId,
    threads: mail.threads,
    selectionCount: region === 'list' ? mail.selection.selected.size : 0,
    perform: (id, arg) => mail.perform(id, arg, region),
  }
  const shareMeta = mail.threads[0]?.meta
  const sharedDraft = !!mail.draftId && shareMeta?.draftShares?.some(
    (s) => s.draftId === mail.draftId && s.status === 'team-shared',
  )
  const commands = useMemo(() => {
    const makeGo = (id: string, name: string): AppCommand => ({
      id,
      title: 'Go to ' + name,
      keys: [],
      section: 'Folders',
      scopes: ['list', 'thread'],
      operativeWord: name,
      scale: 0.5,
      defaultScore: 1,
      multiple: true,
      run: (c) => c.perform(id),
    })
    return [
      ...extensions,
      ...catalog,
      ...mail.labels
        .filter((l) => l.type === 'user')
        .map((l) => makeGo('label:' + l.id, l.name)),
      ...mail.splits.map((s) => makeGo('split:' + s.id, s.name + ' Inbox')),
    ].map((command) =>
      command.id === 'TOGGLE_SHARE_DRAFT' && sharedDraft
        ? { ...command, keys: [], title: 'Unshare Draft' }
        : command,
    )
  }, [extensions, mail.labels, mail.splits, sharedDraft])
  const pickerTarget = useRef<ReturnType<typeof useCommandMailbox> | null>(null)
  const find = (id: string) => {
    const c = commands.find(
      (c) =>
        c.id === id &&
        (c.scopes.includes(region) || c.scopes.includes('global')),
    )
    return c && (!c.when || c.when(context)) ? c : undefined
  }
  function invoke(id: string, arg?: CommandArgument): boolean {
    const target =
      palette.type === id && pickerTarget.current ? pickerTarget.current : mail
    const c = target === mail ? find(id) : commands.find((cmd) => cmd.id === id)
    if (!c) return false
    if (
      !open &&
      (c.picker || id === 'SHORTCUTS_HELP' || id === 'COMMAND_PALETTE')
    )
      focus.current = document.activeElement as HTMLElement
    if (
      microsoft &&
      ((id === 'LABEL' && !context.ai) || id === 'REMOVE_ALL_LABELS')
    ) {
      showHintTooltip('MOVE')
      return true
    }
    if (id === 'SEND' && context.sendAndDone)
      return invoke('SEND_AND_MARK_DONE', arg)
    if (id === 'COMMAND_PALETTE') {
      if (!palette.type) change({ type: 'open', id })
      else if (palette.type === id) change({ type: 'close' })
      return true
    }
    if (id === 'SHORTCUTS_HELP') {
      change({ type: 'invoke' })
      setHelp((h) => !h)
      return true
    }
    if (id === 'GO_TO_LABEL') {
      change({ type: 'open', id: 'COMMAND_PALETTE', query: 'go to ' })
      return true
    }
    if (
      c.picker &&
      !arg?.value &&
      arg?.at === undefined &&
      !(id === 'SWITCH_ACCOUNT_N' && arg?.key) &&
      !(
        id === 'MARK_SPAM' &&
        (microsoft || mail.threads.length !== 1 || mail.threads[0]?.isInSpam)
      )
    ) {
      if (!palette.type || palette.type === 'COMMAND_PALETTE')
        pickerTarget.current = mail
      change({
        type: 'open',
        id,
        nested: palette.type === 'COMMAND_PALETTE' || palette.origin,
      })
      return true
    }
    if (palette.type) change({ type: 'invoke' })
    c.run(
      target === mail
        ? context
        : {
            ...context,
            threads: target.threads,
            perform: (id, arg) => target.perform(id, arg, region),
          },
      arg,
    )
    return true
  }
  const latest = useRef({ invoke, find })
  latest.current = { invoke, find }
  const run = useCallback(
    (id: string, arg?: CommandArgument) => latest.current.invoke(id, arg),
    [],
  )
  const open = !!palette.type || help
  useLayoutEffect(() => {
    if (!open) return
    return () => {
      if (focus.current?.isConnected) focus.current.focus()
    }
  }, [open])
  const backtick = commandPreferences().backtick
  useEffect(() => {
    if (disabled) return
    const engine = new ShortcutEngine(platform)
    const bindings = bindingTable(
      commands,
      active,
      platform,
      !!flags.ai,
      backtick,
    )
    let autoHide: ReturnType<typeof setTimeout> | undefined
    let hold: ReturnType<typeof setTimeout> | undefined
    let repeat: ReturnType<typeof setTimeout> | undefined
    let repeatingKey = '',
      started = 0
    const clearRepeat = () => {
      clearTimeout(repeat)
      repeatingKey = ''
    }
    const clearHold = () => {
      clearTimeout(hold)
      clearTimeout(autoHide)
      setGo(false)
    }
    const dispose = bindRegion(engine, bindings, active, (id, key, e) => {
      const { find, invoke } = latest.current
      if (!find(id)) return false
      if (!acceptsTyping(id, active, e)) return false
      if (e.repeat) return true
      if (id === 'BACKTICK_AS_ESCAPE' && key === '`') id = 'COMPOSE_ESCAPE'
      if (id === 'UNDO' && active === 'compose') return false
      if (!open) focus.current = document.activeElement as HTMLElement
      if (repeatable.test(id)) {
        clearRepeat()
        repeatingKey = e.code || e.key
        started = Date.now()
        const tick = () => {
          if (Date.now() - started >= 2000) return
          latest.current.invoke(id, { key })
          repeat = setTimeout(tick, 65)
        }
        repeat = setTimeout(tick, 250)
      }
      return invoke(id, { key })
    })
    const keyDown = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        (e.target as HTMLElement)?.closest?.('#engagement-container')
      )
        return
      if (!e.repeat) {
        clearHold()
        clearRepeat()
        if (
          e.key === 'g' &&
          !e.ctrlKey &&
          !e.altKey &&
          !e.metaKey &&
          !e.shiftKey &&
          ['thread', 'list'].includes(active) &&
          !(e.target as HTMLElement)?.closest?.(
            'input,textarea,[contenteditable]',
          )
        )
          hold = setTimeout(() => {
            setGo(true)
            autoHide = setTimeout(clearHold, 2400)
          }, 200)
      }
      engine.dispatch(e)
      if (
        (platform === 'mac' ? e.metaKey : e.ctrlKey) &&
        ((e.key.toLowerCase() === 's' && !e.shiftKey) ||
          (e.key.toLowerCase() === 'h' && e.shiftKey))
      )
        e.preventDefault()
    }
    const keyUp = (e: KeyboardEvent) => {
      if ((e.code || e.key) === repeatingKey) clearRepeat()
      if (e.key.toLowerCase() === 'g') clearHold()
    }
    const reset = () => {
      clearRepeat()
      clearHold()
    }
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', reset)
    return () => {
      dispose()
      clearTimeout(hold)
      clearTimeout(autoHide)
      clearTimeout(repeat)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', reset)
    }
  }, [commands, active, flags.ai, backtick, open, disabled])
  const api = useMemo(
    () => ({ invoke: run, register, push, region }),
    [run, register, push, region],
  )
  return (
    <System.Provider value={api}>
      {children}
      {panels && !open && (go || context.selectionCount > 0) && (
        <div className="Command-right-pane">
          <ShortcutPanel
            go={go}
            selectAll={
              mail.list.ids.length > 0 &&
              mail.list.ids.every((id) => mail.selection.selected.has(id))
            }
            microsoft={microsoft}
            gmail={context.gmail}
            unified={!mail.splits.length}
          />
        </div>
      )}
      {help && <ShortcutsHelp flags={context} close={() => setHelp(false)} />}
      {palette.type && (
        <Palette
          key={palette.type}
          state={palette}
          change={change}
          commands={commands.flatMap((c) => {
            const item = present(c, context, platform, palette.query)
            return item ? [item] : []
          })}
          context={context}
          mail={
            palette.type === 'COMMAND_PALETTE' || !pickerTarget.current
              ? mail
              : {
                  ...pickerTarget.current,
                  labels: mail.labels,
                  threads: pickerTarget.current.threadIds.flatMap(
                    (id) => mail.box.state.threads[id] ?? [],
                  ),
                }
          }
          invoke={invoke}
        />
      )}
      <ShowHintTooltip demo={flags.demo} />
    </System.Provider>
  )
}
