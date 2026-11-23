import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { createStore, useStore } from 'zustand'
import type { ListId, Modifier } from '@ultrahuman/core'
import { useDispatchModifier, useKeyboardCursor, useMailbox, useSelection } from '../../data/hooks'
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
  switchSplit(delta: number): boolean
  showNewMessages(): void
  scrollToRank(rank: number): void
}
function useActions(listId: ListId, bindings: ListBindings) {
  const box = useMailbox(), cursor = useKeyboardCursor(listId), selection = useSelection(listId)
  const dispatch = useDispatchModifier()
  const latest = useRef(bindings)
  useLayoutEffect(() => { latest.current = bindings })
  const bulkGeneration = useRef(0)
  useEffect(() => () => { bulkGeneration.current++ }, [box, listId])
  return useMemo(() => {
    const state = () => box.list(listId)
    const valid = (id: string) => !!box.state.threads[id] && !state().departing.has(id)
    const targets = (id?: string) => (id ? [id] : state().selected.size ? [...state().selected] : state().ids.slice(state().focus,state().focus + 1)).filter(valid)
    function focus(rank: number, scroll = true) {
      if (!state().ids[rank] || state().departing.has(state().ids[rank]!)) return
      if (state().focus !== rank) cursor.setFocus(rank)
      if (scroll) latest.current.scrollToRank(rank)
    }
    function step(delta: number, extend = false) {
      const s = state()
      let rank = s.focus + delta
      while (s.ids[rank] && s.departing.has(s.ids[rank]!)) rank += delta
      if (!s.ids[rank]) return
      if (extend) { bulkGeneration.current++; selection.selectRange(s.ids[rank]!) }
      focus(rank)
    }
    function send(m: Modifier, description: string) {
      if (!('threadIds' in m) || !m.threadIds.length) return
      const ticket = dispatch(m)
      latest.current.onUndoTicket?.(ticket, description)
      return ticket
    }
    function labels(add: string[], remove: string[], ids = targets(), description = 'Labels updated') {
      return send({type:'modifyLabels', accountId:box.id, threadIds:ids,add,remove},description)
    }
    function clearSelection() { bulkGeneration.current++; selection.clear() }
    async function selectFrom(start: number, all: boolean) {
      const s = state(), cutoffId = s.ids[start], generation = ++bulkGeneration.current
      if (!cutoffId) return
      if (all && !s.cursor && s.selected.size === s.ids.length - s.departing.size) return clearSelection()
      // Resolve the explicit selection across pages before exposing it to commands.
      while (state().cursor) {
        if (state().pending) { await new Promise<void>(resolve => {
          const off = box.store.subscribe(() => { if (!state().pending) { off(); resolve() } })
        }) } else { await box.load(listId, 'more') }
        if (generation !== bulkGeneration.current || state().error) return
      }
      const rows = state(), index = all ? 0 : rows.ids.indexOf(cutoffId)
      if (index >= 0) box.patch(listId,{selected:new Set(rows.ids.slice(index).filter(valid)),selectionAnchor:cutoffId})
    }
    return {
      focus, focusNext: () => step(1), focusPrev: () => step(-1),
      extendSelection: (direction: 1|-1) => step(direction,true),
      focusFirst: () => focus(state().ids.findIndex(valid)),
      focusLast: () => focus(state().ids.indexOf([...state().ids].reverse().find(valid) ?? '')),
      open: (id = state().ids[state().focus]) => { if (id && valid(id)) latest.current.onOpenThread?.(id) },
      toggleSelect: (id = state().ids[state().focus]) => { bulkGeneration.current++; if (id) selection.toggle(id) },
      selectRange: (id: string) => { bulkGeneration.current++; selection.selectRange(id) },
      selectAll: () => selectFrom(0,true), selectAllFromHere: () => selectFrom(state().focus,false), clearSelection,
      targetIds: targets,
      archiveFocusedOrSelected: (id?: string, done = true) => {
        if (listId !== 'spam') return labels(done ? [] : ['INBOX'],done ? ['INBOX'] : [], targets(id),done ? 'Marked Done' : 'Moved to Inbox')
      },
      trashFocusedOrSelected: (id?: string) => send({type:listId === 'trash' ? 'untrash' : 'trash', accountId:box.id, threadIds:targets(id)},listId === 'trash' ? 'Removed from trash' : 'Moved to Trash'),
      toggleStar: (id?: string) => {
        const ids = targets(id), starred = ids.some(i => !box.state.threads[i]?.isStarred)
        return send({type:'star', accountId:box.id, threadIds:ids, starred},starred ? 'Starred' : 'Unstarred')
      },
      toggleRead: (id?: string) => {
        const ids = targets(id), read = ids.some(i => !!box.state.threads[i]?.unreadCount)
        return send({type:'markRead', accountId:box.id, threadIds:ids,read},read ? 'Marked read' : 'Marked unread')
      },
      snooze: (id?:string) => { const ids = targets(id); if (ids.length) latest.current.onSnooze?.(ids) },
      snoozeUntil: (until: number|null, ids = targets()) => send({type:'snooze', accountId:box.id,threadIds:ids.filter(valid),until},until ? 'Reminder set' : 'Reminder removed'),
      label: () => latest.current.onLabel?.(targets()), modifyLabels: labels,
      moveToSplit: (splitId:string) => {
        const ids = targets()
        if (splitId === 'important' || splitId === 'other') return labels(splitId === 'important' ? ['IMPORTANT'] : [],splitId === 'other' ? ['IMPORTANT'] : [],ids,'Moved to ' + splitId)
        const split = box.state.splits.find(s => s.id === splitId)
        if (split?.rule.kind === 'label') return labels(split.rule.labelIds,[],ids,'Moved to ' + split.name)
        latest.current.onMoveToSplit?.(ids,splitId)
      },
      command: (id?:string) => latest.current.onCommand?.(targets(id)),
      switchSplit: (delta: number) => latest.current.switchSplit(delta),
      showNewMessages: () => latest.current.showNewMessages(),
      goToList: (id:ListId) => latest.current.onListChange?.(id),
      escape: () => state().selected.size ? clearSelection() : latest.current.onEscape?.(),
    }
  }, [listId,box,cursor.setFocus,selection.toggle,selection.clear,selection.selectRange,dispatch])
}
export type ThreadListController = ReturnType<typeof useActions>
const controllers = new WeakMap<Mailbox, ReturnType<typeof createRegistry>>()
function createRegistry() { return createStore<Partial<Record<ListId,ThreadListController>>>(() => ({})) }
function registry(box:Mailbox) {
  let store = controllers.get(box)
  if (!store) { store = createRegistry(); controllers.set(box,store) }
  return store
}
export function useThreadListController(listId: ListId) {
  return useStore(registry(useMailbox()), s => s[listId])
}
export function useMountedController(listId:ListId, bindings:ListBindings) {
  const controller = useActions(listId,bindings), store = registry(useMailbox())
  useLayoutEffect(() => {
    store.setState({[listId]:controller})
    return () => { if (store.getState()[listId] === controller) store.setState({[listId]:undefined}) }
  },[controller,listId,store])
  return controller
}
