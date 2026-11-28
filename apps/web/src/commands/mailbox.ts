import { useMemo, useRef } from 'react'
import { flushSync } from 'react-dom'
import { useStore } from 'zustand'
import type { ListId, Modifier, Thread } from '@ultrahuman/core'
import {
  useAccounts,
  useMailbox,
  useRuntime,
  useLabels,
  useCatalog,
  useList,
  useSelection,
  useKeyboardCursor,
  useDispatchModifier,
} from '../data/hooks'
import { belongs } from '../data/local-rules'
import { preferences } from '../data/preferences'
import { navigate, closeThread, useRoute, parseRoute } from '../data/router'
import { emitIntent, type CommandArgument } from './intents'
import { toggleSearchFilter } from './filters'
import { snoozeNotice } from './snooze'
import { moveLabels, moveNotice, spamNotice } from './labels'
import { writeToggle } from './toggles'
import { savePreferences, commandPreferences } from './preferences'

const destinations: Record<string, ListId> = {
  GO_TO_INBOX: 'inbox',
  GO_TO_OTHER: 'other',
  GO_TO_ALL: 'all',
  GO_TO_SENT: 'sent',
  GO_TO_DONE: 'done',
  GO_TO_DRAFTS: 'drafts',
  GO_TO_REMINDERS: 'reminders',
  GO_TO_MUTED: 'label:MUTED',
  GO_TO_SPAM: 'spam',
  GO_TO_TRASH: 'trash',
  GO_TO_STARRED: 'starred',
  GO_TO_SCHEDULED: 'scheduled',
}
export function useCommandMailbox(
  listOverride?: ListId,
  activeDraftId?: string,
  messageId?: string,
) {
  const { modifiers } = useRuntime()
  const box = useMailbox(),
    accountId = box.id,
    route = useRoute(),
    accounts = useAccounts()
  const accountIndex = accounts.findIndex((a) => a.id === accountId)
  const background =
    route.kind === 'thread' && history.state?.background
      ? parseRoute(history.state.background)
      : route
  const filterQuery = background.kind === 'search' ? background.q : ''
  const listId =
    listOverride ??
    (background.kind === 'list'
      ? background.listId
      : background.kind === 'search'
        ? `search:${background.q}`
        : 'inbox')
  const list = useList(accountId, listId),
    selection = useSelection(listId),
    cursor = useKeyboardCursor(listId)
  const draftId =
    activeDraftId ?? (route.kind === 'compose' ? route.draftId : undefined)
  const draft = useStore(box.store, (s) =>
    draftId ? s.drafts[draftId] : undefined,
  )
  const entities = useStore(box.store, (s) => s.threads),
    labels = useLabels(accountId),
    { splits, snippets } = useCatalog(accountId)
  const theme = useStore(preferences, (s) => s.theme)
  const dispatch = useDispatchModifier(),
    ticket = useRef<ReturnType<typeof dispatch>>()
  const draftThread = useMemo(() => {
    if (!draftId || draft?.threadId) return draft?.threadId
    const local = 'draft:' + draftId
    if (entities[local]) return local
    return Object.values(entities).find((t) => t.meta.draftShares?.some((s) => s.draftId === draftId))?.id
  }, [draftId, draft?.threadId, entities])
  const id = draftId
    ? draftThread
    : route.kind === 'thread'
      ? route.threadId
      : list.ids[cursor.focus]
  const threadIds =
    !draftId && route.kind !== 'thread' && selection.selected.size
      ? [...selection.selected]
      : id
        ? [id]
        : []
  const threads = threadIds
    .map((id) => entities[id])
    .filter((t): t is Thread => !!t)
  function send(
    m: Modifier,
    notice?: { id: string; text: string; dismissReader?: boolean },
  ) {
    if (m.type === 'snooze' || m.type === 'remind') {
      notice = {
        id: m.type === 'snooze' ? 'SNOOZE' : 'REMIND_WITHOUT_ARCHIVING',
        dismissReader: m.type === 'snooze' && m.until != null,
        text: snoozeNotice(
          m.type === 'snooze' ? m.until : m.at,
          m.onlyIfNoReply,
          m.threadIds.length,
        ),
      }
    }
    const original = notice?.dismissReader && route.kind === 'thread'
      ? box.state.threads[route.threadId]
      : undefined
    const result = dispatch(m, notice ? () => send(m, notice) : undefined)
    if (result.canUndo) {
      ticket.current = result
      if (notice && 'threadIds' in m) {
        const updated = original && box.state.threads[original.id]
        emitIntent({
          type: 'command',
          id: notice.id,
          accountId: m.accountId,
          threadIds: m.threadIds,
          region: route.kind === 'thread' ? 'thread' : 'list',
          undoNotice: {
            ticket: result,
            text: notice.text,
            dismissReader:
              !!original && belongs(original, listId) && (!updated || !belongs(updated, listId)),
          },
        })
      }
    }
    return result
  }
  function go(listId: ListId, index = accountIndex) {
    navigate({ kind: 'list', accountIndex: index, listId })
  }
  function perform(
    command: string,
    arg: CommandArgument = {},
    region = 'list',
  ) {
    const intent = () =>
      emitIntent({
        type: 'command',
        id: command,
        accountId,
        threadIds,
        draftId,
        messageId,
        region,
        argument: arg,
      })
    const common = { accountId, threadIds }
    const outlook = accounts[accountIndex]?.provider === 'outlook'
    const readerNotice = (text: string) =>
      route.kind === 'thread'
        ? { id: command, text, dismissReader: true }
        : undefined
    const modify = (add: string[], remove: string[], text?: string) =>
      send(
        { type: 'modifyLabels', ...common, add, remove },
        text ? readerNotice(text) : undefined,
      )
    const move = (dest: string, name: string) =>
      send(
        { type: 'modifyLabels', ...common, ...moveLabels(listId, dest) },
        readerNotice(moveNotice(listId, dest, name, outlook)),
      )
    const open = (tid?: string) => {
      if (!tid) return
      box.openPrefetchedThread(tid)
      navigate({ kind: 'thread', accountIndex, threadId: tid })
    }
    const allHave = (label: string) =>
      threads.every((t) => t.labelIds.includes(label))
    const value = arg.value ?? ''
    const currentLabel = listId.startsWith('label:')
      ? listId.slice(6)
      : (
          {
            inbox: 'INBOX',
            starred: 'STARRED',
            important: 'IMPORTANT',
            spam: 'SPAM',
            trash: 'TRASH',
          } as Record<string, string>
        )[listId]
    if (writeToggle(accountId, command)) return intent()
    if (command === 'GO_TO_OTHER' && !splits.length) return go('inbox')
    if (command === 'GO_TO_INBOX' && splits.length) return go('important')
    if (destinations[command]) return go(destinations[command]!)
    if (command.startsWith('label:') || command.startsWith('split:'))
      return go(command as ListId)
    if (command.endsWith('_SETTINGS') || command === 'SETTINGS')
      return navigate({
        kind: 'settings',
        parts:
          command === 'SETTINGS'
            ? []
            : [command.toLowerCase().replaceAll('_', '-')],
      })
    if (command.startsWith('FILTER_') || command === 'FILTER') {
      const filter =
        command === 'FILTER'
          ? value
          : command.slice(7).toLowerCase().replace('_', '-')
      const q = toggleSearchFilter(filterQuery, filter)
      // The search bar focuses itself on mount. A keyboard filter keeps the
      // results in command scope, including when opened from a conversation.
      flushSync(() => navigate({ kind: 'search', accountIndex, q }))
      document
        .querySelector<HTMLElement>('.ThreadList')
        ?.focus({ preventScroll: true })
      return
    }
    switch (command) {
      case 'MARK_DONE':
        modify([], ['INBOX'])
        break
      case 'MARK_NOT_DONE':
        modify(['INBOX'], ['MUTED', '[Superhuman]/ru'])
        break
      case 'TRASH':
        send({ type: allHave('TRASH') ? 'untrash' : 'trash', ...common })
        break
      case 'MARK_SPAM':
        if (value && value !== 'spam') return intent()
        allHave('SPAM')
          ? modify(['INBOX'], ['SPAM', 'TRASH'], spamNotice(true, outlook))
          : modify(['SPAM'], ['INBOX', 'TRASH'], spamNotice(false, outlook))
        break
      case 'MUTE':
        allHave('MUTED') ? modify([], ['MUTED']) : modify(['MUTED'], ['INBOX'])
        break
      case 'STAR':
        send({ type: 'star', ...common, starred: !allHave('STARRED') })
        break
      case 'MARK_UNREAD':
        send({
          type: 'markRead',
          ...common,
          read: threads.some((t) => t.unreadCount > 0),
        })
        break
      case 'SNOOZE':
        send({
          type: 'snooze',
          ...common,
          until: arg.at ?? null,
          onlyIfNoReply: arg.onlyIfNoReply ?? true,
        })
        break
      case 'REMIND_WITHOUT_ARCHIVING':
        send({
          type: 'remind',
          ...common,
          at: arg.at ?? null,
          onlyIfNoReply: arg.onlyIfNoReply ?? true,
        })
        break
      case 'REMOVE_REMINDER':
        if (threads.some((t) => t.meta.snoozedUntil))
          send({ type: 'snooze', ...common, until: null })
        if (threads.some((t) => t.meta.reminder))
          send({ type: 'remind', ...common, at: null, onlyIfNoReply: false })
        break
      case 'NEW_SPLIT_INBOX':
        if (!arg.create && value) go(`split:${value}`)
        else intent()
        break
      case 'MOVE_TO_IMPORTANT':
      case 'MOVE_TO_OTHER':
        if (value === 'conversation') {
          const important = command === 'MOVE_TO_IMPORTANT'
          move(important ? '__important' : '__other', important ? 'Important' : 'Other')
        } else intent()
        break
      case 'OPEN':
        if (arg.link && /^https?:\/\//i.test(value))
          window.open(value, '_blank', 'noopener,noreferrer')
        else intent()
        break
      case 'LABEL':
      case 'MOVE': {
        if (!value) return
        const apply = (label: string) => {
          if (command === 'LABEL' && allHave(label)) modify([], [label])
          else if (command === 'MOVE') {
            const name = labels.find((l) => l.id === label)?.name ?? value
            move(label, name)
          } else modify([label], [])
          savePreferences({
            labelUsage: {
              ...commandPreferences().labelUsage,
              [accountId + '/' + label]: Date.now(),
            },
          })
        }
        if (arg.create) void modifiers.createLabelAndApply(accountId, value, apply)
        else apply(value)
        break
      }
      case 'REMOVE_ALL_LABELS':
        modify(
          [],
          [
            'INBOX',
            ...(listId === 'starred' ? ['STARRED'] : []),
            ...labels.filter((l) => l.type === 'user').map((l) => l.id),
          ],
        )
        break
      case 'REMOVE_FROM_LABEL':
      case 'REMOVE_LABEL_NEXT':
      case 'REMOVE_LABEL_PREVIOUS': {
        const remove = currentLabel ?? 'INBOX'
        const adjacent =
          list.ids[
            list.ids.indexOf(id ?? '') +
              (command === 'REMOVE_LABEL_PREVIOUS' ? -1 : 1)
          ]
        modify([], [remove])
        if (command !== 'REMOVE_FROM_LABEL') {
          if (route.kind === 'thread') adjacent ? open(adjacent) : closeThread()
          else if (adjacent)
            cursor.setFocus(box.list(listId).ids.indexOf(adjacent))
        }
        break
      }
      case 'USE_SNIPPETS':
        if (value && !arg.create)
          savePreferences({
            snippetUsage: {
              ...commandPreferences().snippetUsage,
              [accountId + '/' + value]: Date.now(),
            },
          })
        intent()
        break
      case 'UNDO':
        if (ticket.current && Date.now() <= ticket.current.expires) {
          void ticket.current.undo()
          ticket.current = undefined
        }
        break
      case 'UNSUBSCRIBE': {
        const messages = box.state.threads[threadIds[0] ?? '']?.messages
        const msg =
          messages?.find((m) => m.id === messageId) ??
          messages?.filter((m) => m.listUnsubscribe).at(-1)
        if (msg && value === 'unsubscribe')
          send({
            type: 'unsubscribe',
            accountId,
            threadId: msg.threadId,
            messageId: msg.id,
          })
        else intent()
        break
      }
      case 'CONFIRM_DIALOG': {
        const dialog = document.activeElement?.closest(
          '[data-dialog-id],[role=dialog]',
        )
        const button =
          dialog?.querySelector<HTMLButtonElement>(
            'button.primaryAction:not(:disabled)',
          ) ??
          dialog?.querySelector<HTMLButtonElement>(
            'button.Dialog-action:not(.isSecondary):not(.isTertiary):not(:disabled)',
          )
        if (button) button.click()
        else intent()
        break
      }
      case 'BACKTICK_AS_ESCAPE':
        return intent()
      case 'THREAD_OPEN':
      case 'MOVE_RIGHT':
        open(id)
        break
      case 'GO_TO_THREAD_LIST':
        if (route.kind === 'thread') closeThread()
        break
      case 'BACK':
        if (route.kind === 'thread') closeThread()
        else if (selection.selected.size) selection.clear()
        else if (route.kind === 'search') intent()
        break
      case 'SELECT_THREAD':
        if (id) selection.toggle(id)
        break
      case 'DESELECT_ALL':
        selection.clear()
        break
      case 'SELECT_ALL':
      case 'SELECT_ALL_FROM_HERE':
        if (
          command === 'SELECT_ALL' &&
          selection.selected.size &&
          list.ids.every(
            (id) => selection.selected.has(id) || list.departing.has(id),
          )
        ) {
          selection.clear()
          break
        }
        box.patch(listId, {
          selected: new Set(
            list.ids
              .slice(command === 'SELECT_ALL' ? 0 : cursor.focus)
              .filter((id) => !list.departing.has(id)),
          ),
        })
        break
      case 'NEXT_CONVERSATION':
      case 'PREVIOUS_CONVERSATION':
        open(
          list.ids[
            list.ids.indexOf(id ?? '') +
              (command === 'NEXT_CONVERSATION' ? 1 : -1)
          ],
        )
        break
      case 'MOVE_UP':
      case 'MOVE_DOWN':
      case 'EXTEND_SELECTION_UP':
      case 'EXTEND_SELECTION_DOWN':
      case 'PAGE_UP':
      case 'PAGE_DOWN':
      case 'JUMP_TOP':
      case 'JUMP_BOTTOM': {
        if (region === 'thread') return intent()
        const dir = command.endsWith('UP') ? -1 : 1
        const target =
          command === 'JUMP_TOP'
            ? 0
            : command === 'JUMP_BOTTOM'
              ? list.ids.length - 1
              : cursor.focus + dir * (command.startsWith('PAGE_') ? 10 : 1)
        const next = Math.max(0, Math.min(target, list.ids.length - 1))
        if (command.startsWith('EXTEND_') && list.ids[next])
          selection.selectRange(list.ids[next]!)
        cursor.setFocus(next)
        if (dir > 0) list.onRangeEnd(next)
        break
      }
      case 'NEXT_SPLIT':
      case 'PREVIOUS_SPLIT': {
        const tabs: ListId[] = [
          'inbox',
          ...splits.map((s) => `split:${s.id}` as const),
        ]
        go(
          tabs[
            (tabs.indexOf(listId) +
              (command === 'NEXT_SPLIT' ? 1 : -1) +
              tabs.length) %
              tabs.length
          ]!,
        )
        break
      }
      case 'SWITCH_ACCOUNT_N': {
        const index = arg.key
          ? Number(arg.key.slice(-1)) - 1
          : accounts.findIndex((a) => a.id === value)
        if (index === accountIndex) {
          cursor.setFocus(0)
          go(splits.length ? 'important' : 'inbox')
        } else if (accounts[index])
          go(
            preferences.getState().lastLists[accounts[index]!.id] ?? 'inbox',
            index,
          )
        break
      }
      case 'SEE_YOUR_WEEK':
        navigate({ kind: 'calendar', accountIndex, parts: ['week'] })
        break
      case 'COMPOSE':
        navigate({ kind: 'compose', draftId: crypto.randomUUID() })
        break
      case 'SEARCH': {
        if (route.kind === 'search') return intent()
        const split = splits.find((s) => 'split:' + s.id === listId)
        const prefill =
          listId === 'done'
            ? '-in:inbox'
            : listId === 'starred'
              ? 'is:starred'
              : split?.rule.kind === 'query'
                ? split.rule.query
                : ['inbox', 'other', 'important', 'all'].includes(listId) ||
                    split
                  ? ''
                  : 'in:' + listId.replace(/^label:/, '')
        selection.clear()
        navigate({
          kind: 'search',
          accountIndex,
          q: prefill ? prefill + ' ' : '',
        })
        break
      }
      case 'COPY_PRIVATE_CURRENT_LOCATION_LINK':
        if (navigator.clipboard)
          void navigator.clipboard.writeText(location.href).catch(box.error)
        else intent()
        break
      case 'TOGGLE_THEME':
      case 'DEVELOPER_TOGGLE_THEME':
      case 'SET_THEME_LIGHT':
      case 'SET_THEME_DARK':
      case 'SET_THEME_SNOW':
      case 'SET_THEME_CARBON':
        preferences.setState({
          theme: /_(DARK|CARBON)$/.test(command)
            ? 'carbon'
            : /_(LIGHT|SNOW)$/.test(command)
              ? 'snow'
              : theme === 'snow'
                ? 'carbon'
                : 'snow',
        })
        break
      case 'ENABLE_BACKTICK_AS_ESCAPE':
      case 'DISABLE_BACKTICK_AS_ESCAPE':
        savePreferences({ backtick: command.startsWith('ENABLE') })
        break
      case 'ELECTRON_PRINT':
        window.print()
        break
      default:
        intent()
    }
  }
  return {
    box,
    draft,
    draftId,
    messageId,
    accountId,
    accountIndex,
    route,
    filterQuery,
    listId,
    list,
    threads,
    threadIds,
    accounts,
    labels,
    splits,
    snippets,
    selection,
    cursor,
    theme,
    perform,
  }
}
export type CommandMailbox = ReturnType<typeof useCommandMailbox>
