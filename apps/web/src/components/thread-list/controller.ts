import { snoozeNotice } from '../../commands/snooze'
import { canRetryThreadAction } from '../../data/modifiers'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { createStore, useStore } from 'zustand'
import type { ListId, Modifier } from '@ultrahuman/core'
import {
  useDispatchModifier,
  useKeyboardCursor,
  useMailbox,
  useSelection,
} from '../../data/hooks'
import { loadRemaining } from './paging'
import type { Mailbox } from '../../data/store'

export type UndoTicket = ReturnType<ReturnType<typeof useDispatchModifier>>
export interface ListCallbacks {
  onOpenThread?(id: string): void
  onListChange?(listId: ListId): void
  onSnooze?(threadIds: string[]): void
  onLabel?(threadIds: string[]): void
  onMoveToSplit?(threadIds: string[], splitId: string): void
  onCommand?(threadIds: string[]): void
  onUndoTicket?(ticket: UndoTicket, description: string): void
  onFolders?(): void
  onCompose?(): void
  onSearch?(): void
  onSplitSettings?(): void
  onEscape?(): void
}
interface ListBindings extends ListCallbacks {
  setSelectingAll(value: boolean): void
  switchSplit(delta: number): boolean
  showNewMessages(): void
  scrollToRank(rank: number): void
}
function useActions(listId: ListId, bindings: ListBindings) {
  const box = useMailbox(),
    cursor = useKeyboardCursor(listId),
    selection = useSelection(listId)
  const dispatch = useDispatchModifier()
  const latest = useRef(bindings)
  useLayoutEffect(() => {
    latest.current = bindings
  })
  const bulkGeneration = useRef(0)
  useEffect(
    () => () => {
      bulkGeneration.current++
    },
    [box, listId],
  )
  return useMemo(() => {
    const state = () => box.list(listId)
    const valid = (id: string) =>
      !!box.state.threads[id] && !state().departing.has(id)
    let loadingSelection: number | undefined
    const targets = (id?: string) =>
      loadingSelection === bulkGeneration.current
        ? []
        : (id
            ? [id]
            : state().selected.size
              ? [...state().selected]
              : state().ids.slice(state().focus, state().focus + 1)
          ).filter(valid)
    function focus(rank = state().focus, scroll = true) {
      if (!state().ids[rank] || state().departing.has(state().ids[rank]!))
        return
      if (state().focus !== rank) cursor.setFocus(rank)
      if (scroll) latest.current.scrollToRank(rank)
    }
    let rangeBase = new Set<string>()
    let rangeAnchor: string | undefined
    function extendRange(to: string) {
      const s = state(),
        anchor = s.selectionAnchor ?? s.ids[s.focus]
      if (!anchor) return
      if (anchor !== rangeAnchor) {
        rangeBase = new Set(s.selected)
        rangeBase.delete(anchor)
        rangeAnchor = anchor
      }
      selection.selectRange(to)
      if (rangeBase.size)
        box.patch(listId, {
          selected: new Set([...rangeBase, ...state().selected].filter(valid)),
        })
    }
    function step(delta: number, extend = false) {
      const s = state()
      let rank = s.focus + delta
      while (s.ids[rank] && s.departing.has(s.ids[rank]!)) rank += delta
      if (!s.ids[rank]) return
      if (extend) {
        bulkGeneration.current++
        extendRange(s.ids[rank]!)
      }
      focus(rank)
    }
    function send(m: Modifier, description: string) {
      if (!('threadIds' in m) || !m.threadIds.length) return
      const ticket = dispatch(
        m,
        canRetryThreadAction(m) ? () => send(m, description) : undefined,
      )
      latest.current.onUndoTicket?.(ticket, description)
      return ticket
    }
    function labels(
      add: string[],
      remove: string[],
      ids = targets(),
      description = 'Labels updated',
    ) {
      return send(
        {
          type: 'modifyLabels',
          accountId: box.id,
          threadIds: ids,
          add,
          remove,
        },
        description,
      )
    }
    function clearSelection() {
      bulkGeneration.current++
      rangeAnchor = undefined
      rangeBase.clear()
      selection.clear()
    }
    async function selectFrom(start: number, all: boolean) {
      const s = state(),
        cutoffId = s.ids[start],
        generation = ++bulkGeneration.current
      if (!cutoffId) return
      if (
        all &&
        !s.cursor &&
        s.selected.size === s.ids.length - s.departing.size
      )
        return clearSelection()
      if (s.cursor) {
        loadingSelection = generation
        latest.current.setSelectingAll(true)
      }
      try {
        // Resolve the explicit selection across pages before exposing it to commands.
        if (
          state().cursor &&
          !(await loadRemaining(
            box,
            listId,
            () => generation === bulkGeneration.current,
          ))
        )
          return
        if (generation !== bulkGeneration.current) return
        const rows = state(),
          index = all ? 0 : rows.ids.indexOf(cutoffId)
        if (index >= 0)
          box.patch(listId, {
            selected: new Set(
              [...rows.selected, ...rows.ids.slice(index)].filter(valid),
            ),
            selectionAnchor: rows.ids.at(-1),
          })
      } finally {
        if (loadingSelection === generation) {
          loadingSelection = undefined
          latest.current.setSelectingAll(false)
        }
      }
    }
    return {
      focus,
      focusNext: () => step(1),
      focusPrev: () => step(-1),
      extendSelection: (direction: 1 | -1) => step(direction, true),
      focusFirst: () => focus(state().ids.findIndex(valid)),
      focusLast: async () => {
        const generation = bulkGeneration.current
        if (
          state().cursor &&
          !(await loadRemaining(
            box,
            listId,
            () => generation === bulkGeneration.current,
          ))
        )
          return
        const rank = state().ids.indexOf(
          [...state().ids].reverse().find(valid) ?? '',
        )
        focus(rank)
        // React commits new virtual rows after the final page settles.
        if (generation === bulkGeneration.current)
          requestAnimationFrame(() => {
            if (generation === bulkGeneration.current && state().focus === rank)
              latest.current.scrollToRank(rank)
          })
      },
      open: (id = state().ids[state().focus]) => {
        if (id && valid(id)) latest.current.onOpenThread?.(id)
      },
      toggleSelect: (id = state().ids[state().focus]) => {
        bulkGeneration.current++
        rangeAnchor = undefined
        if (id) selection.toggle(id)
      },
      selectRange: (id: string) => {
        bulkGeneration.current++
        extendRange(id)
      },
      selectAll: () => selectFrom(0, true),
      selectAllFromHere: () => selectFrom(state().focus, false),
      clearSelection,
      targetIds: targets,
      archiveFocusedOrSelected: (id?: string, done = true) => {
        if (listId !== 'spam')
          return labels(
            done ? [] : ['INBOX'],
            done ? ['INBOX'] : [],
            targets(id),
            done ? 'Marked Done' : 'Moved to Inbox',
          )
      },
      trashFocusedOrSelected: (id?: string) =>
        send(
          {
            type: listId === 'trash' ? 'untrash' : 'trash',
            accountId: box.id,
            threadIds: targets(id),
          },
          listId === 'trash' ? 'Removed from trash' : 'Moved to Trash',
        ),
      toggleStar: (id?: string) => {
        const ids = targets(id),
          starred = ids.some((i) => !box.state.threads[i]?.isStarred)
        return send(
          { type: 'star', accountId: box.id, threadIds: ids, starred },
          starred ? 'Starred' : 'Unstarred',
        )
      },
      toggleRead: (id?: string) => {
        const ids = targets(id),
          read = ids.some((i) => !!box.state.threads[i]?.unreadCount)
        return send(
          { type: 'markRead', accountId: box.id, threadIds: ids, read },
          read ? 'Marked read' : 'Marked unread',
        )
      },
      snooze: (id?: string) => {
        const ids = targets(id)
        if (ids.length) latest.current.onSnooze?.(ids)
      },
      snoozeUntil: (until: number | null, ids = targets()) =>
        send(
          {
            type: 'snooze',
            accountId: box.id,
            threadIds: ids.filter(valid),
            until,
          },
          snoozeNotice(until, true, ids.length),
        ),
      label: () => latest.current.onLabel?.(targets()),
      modifyLabels: labels,
      moveToSplit: (splitId: string) => {
        const ids = targets()
        if (splitId === 'important' || splitId === 'other')
          return labels(
            splitId === 'important' ? ['IMPORTANT'] : [],
            splitId === 'other' ? ['IMPORTANT'] : [],
            ids,
            'Moved to ' + splitId,
          )
        const split = box.state.splits.find((s) => s.id === splitId)
        if (split?.rule.kind === 'label')
          return labels(split.rule.labelIds, [], ids, 'Moved to ' + split.name)
        latest.current.onMoveToSplit?.(ids, splitId)
      },
      command: (id?: string) => latest.current.onCommand?.(targets(id)),
      switchSplit: (delta: number) => latest.current.switchSplit(delta),
      showNewMessages: () => latest.current.showNewMessages(),
      goToList: (id: ListId) => latest.current.onListChange?.(id),
      escape: () =>
        state().selected.size || loadingSelection === bulkGeneration.current
          ? clearSelection()
          : latest.current.onEscape?.(),
    }
  }, [
    listId,
    box,
    cursor.setFocus,
    selection.toggle,
    selection.clear,
    selection.selectRange,
    dispatch,
  ])
}
export type ThreadListController = ReturnType<typeof useActions>
const controllers = new WeakMap<Mailbox, ReturnType<typeof createRegistry>>()
function createRegistry() {
  return createStore<Partial<Record<ListId, ThreadListController>>>(() => ({}))
}
function registry(box: Mailbox) {
  let store = controllers.get(box)
  if (!store) {
    store = createRegistry()
    controllers.set(box, store)
  }
  return store
}
export function useThreadListController(listId: ListId) {
  return useStore(registry(useMailbox()), (s) => s[listId])
}
export function useMountedController(listId: ListId, bindings: ListBindings) {
  const controller = useActions(listId, bindings),
    store = registry(useMailbox())
  useLayoutEffect(() => {
    store.setState({ [listId]: controller })
    return () => {
      if (store.getState()[listId] === controller)
        store.setState({ [listId]: undefined })
    }
  }, [controller, listId, store])
  return controller
}
