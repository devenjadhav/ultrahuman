import { calendarCommands } from './calendar'
import { isSettingsCommand } from './settings'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { catalog, type CommandContext } from '../../commands/catalog'
import {
  useCommandSystem,
  onAppIntent,
  type AppIntent,
  type CommandArgument,
} from '../../commands/shortcuts'
import type { ThreadListController } from '../../components/thread-list'
import type { ThreadPaneController } from '../../components/thread-pane'
import type { ComposeCommands } from '../../components/compose'

export const listActions = {
  MOVE_DOWN: 'focusNext',
  MOVE_UP: 'focusPrev',
  JUMP_TOP: 'focusFirst',
  JUMP_BOTTOM: 'focusLast',
  SELECT_THREAD: 'toggleSelect',
  DESELECT_ALL: 'clearSelection',
  SELECT_ALL: 'selectAll',
  SELECT_ALL_FROM_HERE: 'selectAllFromHere',
  THREAD_OPEN: 'open',
  MOVE_RIGHT: 'open',
  MARK_DONE: 'archiveFocusedOrSelected',
  TRASH: 'trashFocusedOrSelected',
  STAR: 'toggleStar',
  MARK_UNREAD: 'toggleRead',
  BACK: 'escape',
} as const satisfies Record<string, keyof ThreadListController>
export const readerActions = {
  BACK: 'back',
  MARK_DONE: 'archive',
  MARK_NOT_DONE: 'unarchive',
  TRASH: 'trash',
  STAR: 'star',
  MARK_UNREAD: 'read',
  MESSAGE_NEXT: 'nextMessage',
  MESSAGE_PREVIOUS: 'prevMessage',
  THREAD_JUMP_TOP: 'firstMessage',
  THREAD_JUMP_BOTTOM: 'lastMessage',
  EXPAND_COLLAPSE_HEADER: 'toggleDetails',
  EXPAND_COLLAPSE_CURRENT: 'toggleExpansion',
  EXPAND_COLLAPSE_ALL: 'toggleAll',
  MUTE: 'mute',
  ELECTRON_PRINT: 'print',
  ACTION_PANE_BACK: 'back',
} as const satisfies Record<string, keyof ThreadPaneController>
export const editorActions = {
  TOGGLE_SHARE_DRAFT: 'toggleShare',
  ATTACH: 'attach',
  INSERT_IMAGE: 'insertImage',
  INSERT_EMOJI: 'insertEmoji',
  SEND: 'send',
  SEND_LATER: 'sendLater',
  REMIND_ME_DRAFT: 'remindMe',
  USE_SNIPPETS: 'insertSnippet',
  POP_OUT_DRAFT: 'pop',
  UNDO_SEND: 'undoSend',
  DISCARD_DRAFT: 'discard',
} as const satisfies Record<string, keyof ComposeCommands>

type CommandRoute = (
  id: string,
  context: CommandContext,
  arg?: CommandArgument,
) => boolean
export function useCommands(
  accountId: string,
  route: CommandRoute,
  receive: (intent: AppIntent) => boolean,
) {
  const latest = useRef({ route, receive })
  latest.current = { route, receive }
  const { register } = useCommandSystem()
  useLayoutEffect(() => {
    const ids = new Set([
      ...calendarCommands,
      ...Object.keys(listActions),
      ...Object.keys(readerActions),
      ...Object.keys(editorActions),
      'NEXT_SPLIT',
      'PREVIOUS_SPLIT',
      'EXTEND_SELECTION_UP',
      'EXTEND_SELECTION_DOWN',
      'COMPOSE',
      'SEARCH',
      'UNDO',
      'REPLY_ALL',
      'NEXT_CONVERSATION',
      'PREVIOUS_CONVERSATION',
      'PAGE_UP',
      'PAGE_DOWN',
    ])
    const disposers = catalog
      .filter((c) => ids.has(c.id) || isSettingsCommand(c.id))
      .map((c) =>
        register({
          ...c,
          ...(c.id === 'SWITCH_ACCOUNT_N' ? { picker: undefined } : {}),
          // The live editor owns its date/snippet picker and commits its argument.
          ...(c.picker &&
          c.id in editorActions &&
          c.scopes.every((region) => region === 'compose')
            ? { picker: undefined }
            : {}),
          run(context, arg) {
            if (!latest.current.route(c.id, context, arg)) c.run(context, arg)
          },
        }),
      )
    return () => disposers.forEach((dispose) => dispose())
  }, [register])
  useEffect(
    () =>
      onAppIntent((intent) => {
        if (
          intent.accountId === accountId &&
          !latest.current.receive(intent) &&
          import.meta.env.DEV
        )
          console.debug('[Ultrahuman shell] Unhandled intent', intent.id)
      }),
    [accountId],
  )
}
