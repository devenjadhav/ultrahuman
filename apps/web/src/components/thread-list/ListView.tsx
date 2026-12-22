import {
  IconLegacyHeaderCompose204740,
  IconLegacyHeaderSearch204703,
  IconPencilSquircle181793,
  IconSearch,
} from '@ultrahuman/ui/icons'
import { prepareBodyParts } from '../thread-pane/bodyParts'
import { LoadFailure } from '../LoadFailure'
import { MailboxErrors } from '../MailboxErrors'
import { Dialog, QueuedMessage } from '@ultrahuman/ui'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { observeElementOffset, useVirtualizer } from '@tanstack/react-virtual'
import type { ListId, Attachment } from '@ultrahuman/core'
import { getSnoozePresets } from '@ultrahuman/core/dates'
import {
  AccountContext,
  useAccounts,
  useCatalog,
  useLabels,
  useList,
  useMailbox,
  useSyncStatus,
} from '../../data/hooks'
import { navigate } from '../../data/router'
import { SplitTabs, useFolders } from '../split-inbox/SplitTabs'
import { useSettings } from '../settings/store'
import {
  useMountedController,
  type ListCallbacks,
  type UndoTicket,
} from './controller'
import { ThreadListItem, ThreadActions } from './ThreadListItem'
import { bindListKeys } from './preview/keys'
import { rowKeys } from './rowKeys'
import { useColumns } from './columns'
import { ContextMenu } from './ContextMenu'
import { useRowHover } from './pointer'
import { GetMeToZero } from './GetMeToZero'
import { CheckBox, Icon } from './ListGlyph'
import { emptyMessage, inboxFamily, listDateFormatter, listEntries, listTitle, rowLabelSelector } from './model'
import './source.css'
import '../search/search-icon.css'
import './list.css'

export interface ListViewProps extends ListCallbacks {
  accountId: string
  listId: ListId
  /** The integrated shell presents transport errors across routes. */
  externalErrorFeedback?: boolean
  showLoadError?: boolean
  localKeys?: boolean
  unreadMode?: boolean
  hideEmptySplits?: boolean
  backdropUrl?: string
  onPreviewThread?(id: string): void
  onReply?(id: string, mode: 'reply' | 'replyAll' | 'forward'): void
  onPreviewAttachment?(threadId: string, attachment: Attachment): void
  onSpotlight?(): void
  onAchievements?(): void
}
export function ListView(props: ListViewProps) {
  return (
    <AccountContext.Provider value={props.accountId}>
      <ThreadList
        key={JSON.stringify([props.accountId, props.listId])}
        {...props}
      />
    </AccountContext.Provider>
  )
}

type Menu =
  | { kind: 'snooze' | 'label' | 'command'; ids: string[] }
  | { kind: 'settings' | 'folders' | 'achievements' | 'zero' }
export function ListDialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog title={title} onClose={close}>
      <div
        className="ThreadList-dialog-content"
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
          const buttons = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
              ':scope > button:not(:disabled)',
            ),
          )
          if (!buttons.length) return
          e.preventDefault()
          buttons[
            (buttons.indexOf(document.activeElement as HTMLButtonElement) +
              (e.key === 'ArrowUp' ? -1 : 1) +
              buttons.length) %
              buttons.length
          ]?.focus()
        }}
      >
        {children}
      </div>
    </Dialog>
  )
}

// .ThreadList has 2px of top padding (web_style.page.css:154639).
// Virtual offsets include this inset. Rows and the highlight already inherit it in CSS.
const listInset = 2

function ThreadList(props: ListViewProps) {
  const { accountId, listId, unreadMode = false } = props
  const box = useMailbox(),
    accounts = useAccounts(),
    accountIndex = Math.max(
      0,
      accounts.findIndex((a) => a.id === accountId),
    )
  const account = accounts[accountIndex],
    list = useList(accountId, listId),
    labels = useLabels(accountId),
    { splits } = useCatalog(accountId)
  useEffect(() => {
    const controller = new AbortController()
    // Superhuman schedules listPreload work during idle time (page.js 245947).
    const warm = async () => {
      const thread = await box.prefetchThreads([
        list.ids[list.focus],
        list.ids[list.focus - 1],
        list.ids[list.focus + 1],
      ])
      if (thread?.messages) prepareBodyParts(thread.messages, box, controller.signal)
    }
    const cancel = typeof requestIdleCallback === 'function'
      ? cancelIdleCallback
      : clearTimeout
    const task = typeof requestIdleCallback === 'function'
      ? requestIdleCallback(warm, { timeout: 100 })
      : window.setTimeout(warm, 0)
    return () => {
      cancel(task)
      controller.abort()
    }
  }, [box, list.ids, list.focus])
  useEffect(() => () => { void box.prefetchThreads([]) }, [box])
  const sync = useSyncStatus()
  const [hideEmpty, setHideEmpty] = useState(
    () => localStorage.getItem(accountId + ':hideEmptySplits') === 'true',
  )
  const folders = useFolders(
    listId,
    splits,
    props.hideEmptySplits ?? hideEmpty,
    unreadMode,
    useSettings(accountId).flags.hideOtherWhenEmpty,
  )
  const [selectingAll, setSelectingAll] = useState(false)
  const [scanning, setScanning] = useState(false),
    [headerFocus, setHeaderFocus] = useState(false)
  const header = useRef<HTMLElement>(null)
  const [menu, setMenu] = useState<Menu | null>(null),
    [ticket, setTicket] = useState<{
      value: UndoTicket
      description: string
    } | null>(null)
  const [context, setContext] = useState<{
    x: number
    y: number
    id: string
  } | null>(null)
  const closeContext = useCallback(() => setContext(null), [])
  const [showBanner, setShowBanner] = useState(false),
    [shadow, setShadow] = useState(list.anchor > 0)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  const dateFormatter = useMemo(() => listDateFormatter(now), [now])
  const today = new Date(now).toDateString()
  const entries = useMemo(
    () => listEntries(list.ids, list.getThreadAt, listId, new Date(today)),
    [list.ids, list.getThreadAt, listId, today],
  )
  const indexByRank = useMemo(() => {
    const map: number[] = []
    entries.forEach((e, i) => {
      if (!e.heading) map[e.rank] = i
    })
    return map
  }, [entries])
  const scroll = useRef<HTMLDivElement>(null)
  const estimateSize = useCallback((i: number) => entries[i]!.height, [entries])
  const getItemKey = useCallback((i: number) => entries[i]!.id, [entries])
  const offset = useRef(list.anchor)
  const anchorTimer = useRef<ReturnType<typeof setTimeout>>()
  const setAnchor = list.setAnchor
  const v = useVirtualizer({
    count: entries.length,
    getScrollElement: () => scroll.current,
    estimateSize,
    getItemKey,
    overscan: 6,
    scrollMargin: listInset,
    initialOffset: list.anchor,
    // Share the native offset read. Reading scrollTop after the virtual window
    // commits would force layout of the newly recycled rows.
    observeElementOffset: (instance, notify) =>
      observeElementOffset(instance, (top, scrolling) => {
        if (scrolling) {
          offset.current = top
          setShadow(top > 0)
          if (!top) setShowBanner(false)
          setContext(null)
          clearTimeout(anchorTimer.current)
          anchorTimer.current = setTimeout(() => setAnchor(offset.current), 100)
        }
        notify(top, scrolling)
      }),
  })
  const items = v.getVirtualItems()
  const committedKeys = useRef(new Map<string, number>())
  const activeControl = document.activeElement
  const focusedRow = activeControl?.closest('.ThreadListItem')
  const focusedRowId =
    focusedRow && scroll.current?.contains(focusedRow)
      ? focusedRow.id.slice('ThreadListItem-'.length)
      : undefined
  const keys = useMemo(
    () => rowKeys(
      committedKeys.current,
      items.map((item) => entries[item.index]!.id),
      focusedRowId,
    ),
    [items, entries, focusedRowId],
  )
  useLayoutEffect(() => {
    committedKeys.current = keys
    // Moving a retained row can blur its button. An evicted row returns focus
    // to the grid so the next key cannot act on a different conversation.
    if (focusedRowId && document.activeElement === document.body) {
      const target = activeControl instanceof HTMLElement && activeControl.isConnected
        ? activeControl
        : scroll.current
      target?.focus({ preventScroll: true })
    }
  }, [keys, focusedRowId, activeControl])
  const first = items[0],
    last = items.at(-1),
    end = last ? entries[last.index]?.rank : undefined
  useEffect(() => {
    if (end !== undefined && list.cursor && !list.error && !list.pending)
      list.onRangeEnd(end)
  }, [end, list.cursor, list.onRangeEnd, list.pending, list.error])
  const startId = useRef(list.ids[0])
  useLayoutEffect(() => {
    const head = list.ids[0],
      previous = startId.current
    startId.current = head
    if (
      previous &&
      head !== previous &&
      list.ids.includes(previous) &&
      offset.current > 0
    ) {
      const index = indexByRank[list.ids.indexOf(previous)]
      const shift =
        index === undefined
          ? 0
          : Math.max(0, (v.getOffsetForIndex(index, 'start')?.[0] ?? 0) - listInset)
      if (shift) v.scrollToOffset(offset.current + shift)
      setShowBanner(true)
    }
  }, [list.ids, indexByRank, v])
  const previousRows = useRef({ ids: list.ids, departing: list.departing })
  const [arrivals, setArrivals] = useState<Set<string>>(() => new Set())
  useLayoutEffect(() => {
    const previous = previousRows.current
    previousRows.current = { ids: list.ids, departing: list.departing }
    if (
      !previous.ids.length ||
      (previous.ids === list.ids && previous.departing === list.departing)
    )
      return
    const known = new Set(previous.ids)
    const oldTail = list.ids.indexOf(previous.ids.at(-1)!)
    const added = list.ids.filter(
      (id, i) =>
        (!known.has(id) && i < oldTail) ||
        (previous.departing.has(id) && !list.departing.has(id)),
    )
    if (added.length) setArrivals(new Set(added))
    if (
      list.departing.size > previous.departing.size &&
      indexByRank[list.focus] !== undefined
    ) {
      v.scrollToIndex(indexByRank[list.focus]!, { align: 'auto' })
    }
  }, [list.ids, list.departing, indexByRank, list.focus, v])
  useEffect(() => {
    if (arrivals.size) {
      const timer = setTimeout(() => setArrivals(new Set()), 400)
      return () => clearTimeout(timer)
    }
  }, [arrivals])
  useEffect(() => () => {
    clearTimeout(anchorTimer.current)
    setAnchor(offset.current)
  }, [setAnchor])
  const go =
    props.onListChange ??
    ((id: ListId) =>
      navigate(
        id.startsWith('search:')
          ? { kind: 'search', accountIndex, q: id.slice(7) }
          : { kind: 'list', accountIndex, listId: id },
      ))
  function choose(id: ListId) {
    setMenu(null)
    go(id)
  }
  const undo = useCallback(() => {
    if (ticket?.value.canUndo) {
      void ticket.value.undo()
      setTicket(null)
    }
  }, [ticket])
  useEffect(() => {
    if (ticket) {
      void ticket.value.settled.then((ok) => {
        if (!ok) setTicket((current) => (current === ticket ? null : current))
      })
      const timer = setTimeout(() => setTicket(null), 8000)
      return () => clearTimeout(timer)
    }
  }, [ticket])
  const c = useMountedController(listId, {
    ...props,
    setSelectingAll,
    onListChange: choose,
    onOpenThread:
      props.onOpenThread ??
      ((threadId) => navigate({ kind: 'thread', accountIndex, threadId })),
    onUndoTicket:
      props.onUndoTicket ??
      ((value, description) => setTicket({ value, description })),
    onLabel: props.onLabel ?? ((ids) => setMenu({ kind: 'label', ids })),
    onCommand: props.onCommand ?? ((ids) => setMenu({ kind: 'command', ids })),
    onSnooze: props.onSnooze ?? ((ids) => setMenu({ kind: 'snooze', ids })),
    scrollToRank(rank) {
      const i = indexByRank[rank]
      if (i !== undefined) v.scrollToIndex(i, { align: 'auto' })
      if (
        header.current?.contains(document.activeElement) ||
        scroll.current?.contains(document.activeElement)
      ) {
        scroll.current?.focus({ preventScroll: true })
      }
    },
    showNewMessages() {
      v.scrollToOffset(0)
      c.focusFirst()
      setShowBanner(false)
    },
    switchSplit(delta) {
      const visible = folders.filter((f) => !f.hidden),
        i = visible.findIndex((f) => f.id === listId)
      if (i < 0 || visible.length < 2) return false
      choose(visible[(i + delta + visible.length) % visible.length]!.id)
      return true
    },
    onEscape:
      props.onEscape ??
      (() => {
        if (listId !== 'inbox') choose('inbox')
      }),
  })
  useEffect(() => {
    if (!props.localKeys || menu || context) return
    return bindListKeys(
      c,
      (delta) => {
        const l = box.list(listId),
          n = Math.max(1, Math.floor((scroll.current?.clientHeight ?? 36) / 36))
        c.focus(Math.max(0, Math.min(l.ids.length - 1, l.focus + delta * n)))
      },
      undo,
      () =>
        header.current
          ?.querySelector<HTMLButtonElement>('.Folder-name.isSelected')
          ?.focus(),
      () => box.list(listId).focus === 0,
      { scan: setScanning, compose: props.onCompose, search: props.onSearch },
    )
  }, [
    props.localKeys,
    props.onCompose,
    props.onSearch,
    c,
    menu,
    context,
    undo,
    box,
    listId,
  ])
  const hover = useRowHover(c, props.onPreviewThread)
  const highlighted = items.find(
    (item) => item.index === indexByRank[list.focus],
  )
  const transform = highlighted
    ? `translateY(${highlighted.start - listInset}px) scaleY(${highlighted.size / 36})`
    : ''
  const focusedId = list.ids[list.focus],
    selected = list.selected.size
  const activeSplit = splits.find((s) => 'split:' + s.id === listId)
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem('workflowSplitsEmptyDismissed') === 'true',
  )
  const empty = emptyMessage(
    listId,
    sync.phase === 'offline',
    dismissed ? undefined : activeSplit?.template,
  )
  const zero =
    list.loaded &&
    !list.error &&
    !list.ids.length &&
    empty === "You've hit Inbox Zero!"
  useEffect(() => {
    if (zero) {
      document.documentElement.classList.add('isInboxZero')
      return () => document.documentElement.classList.remove('isInboxZero')
    }
  }, [zero])
  const labelsForRow = useMemo(() => rowLabelSelector(labels, listId), [labels, listId])
  const title = listTitle(listId, labels, splits)
  const { senderWidth, centerWidth } = useColumns(scroll)
  const foldersMenu = props.onFolders ?? (() => setMenu({ kind: 'folders' }))
  return (
    <section
      className={
        'ThreadListView ' +
        (headerFocus ? 'Focus-THREAD_LIST_HEADER ' : 'Focus-THREAD_LIST ') +
        (list.loaded ? 'isVisible' : 'isLoadingSkeleton')
      }
      aria-label={title}
      onKeyDown={(e) => {
        // Let the browser activate a focused control before window-level list shortcuts.
        if (
          (e.key === 'Enter' || e.key === ' ') &&
          e.currentTarget.contains(e.target as Node) &&
          (e.target as Element).closest('button, a[href]') &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !e.shiftKey
        )
          e.stopPropagation()
      }}
    >
      {zero && (
        <div
          className="Backdrop"
          style={
            props.backdropUrl
              ? {
                  backgroundImage:
                    'url(' + JSON.stringify(props.backdropUrl) + ')',
                }
              : undefined
          }
        >
          <div className="shadows" />
        </div>
      )}
      <header
        ref={header}
        className="ThreadListHeader"
        onFocus={() => setHeaderFocus(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setHeaderFocus(false)
        }}
        onKeyDown={(e) => {
          if (!props.localKeys || e.ctrlKey || e.metaKey || e.altKey) return
          if (['ArrowDown', 'j', 'Escape'].includes(e.key)) {
            e.preventDefault()
            e.stopPropagation()
            scroll.current?.focus({ preventScroll: true })
          }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.stopPropagation()
            e.preventDefault()
            const buttons = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>(
                'button:not([tabindex="-1"])',
              ),
            )
            const pos = buttons.indexOf(
              document.activeElement as HTMLButtonElement,
            )
            buttons[
              Math.min(
                buttons.length - 1,
                Math.max(0, pos + (e.key === 'ArrowLeft' ? -1 : 1)),
              )
            ]?.focus()
          }
        }}
        onClick={(e) => {
          if (!(e.target as Element).closest('button')) c.clearSelection()
        }}
      >
        <div className="ThreadList-header-wrapper">
          {selected ? (
            <div className="ThreadList-bulk-actions">
              <span>{selected} selected</span>
              <button onClick={() => void c.selectAllFromHere()}>
                Select All From Here
              </button>
              <ThreadActions c={c} unreadMode />
            </div>
          ) : (
            <span className="ThreadList-header-actions">
              <button
                aria-label="Compose"
                title="Compose  C"
                className="ThreadListView-compose"
                onClick={
                  props.onCompose ??
                  (() => navigate({ kind: 'compose', draftId: 'new' }))
                }
              >
                <span className="ThreadList-compose-focus">
                  <span className="ThreadListView-compose-icon">
                    <IconLegacyHeaderCompose204740 />
                    <IconPencilSquircle181793 className="origin-icon" size={16} />
                  </span>
                </span>
              </button>
              <button
                aria-label="Search"
                title="Search  /"
                className="SearchIcon"
                onClick={props.onSearch ?? (() => choose('search:'))}
              >
                <span className="SearchIcon-focus">
                  <span className="SearchIcon-icon">
                    <IconLegacyHeaderSearch204703 />
                    <IconSearch className="origin-icon" size={16} />
                  </span>
                </span>
              </button>
            </span>
          )}
          <button
            className="ThreadListView-hamburger-menu"
            aria-label="Switch folders"
            title="Folders"
            onClick={foldersMenu}
          >
            <Icon name="folders" />
          </button>
          <div className="ThreadList-header">
            <div className="ThreadList-header-container">
              {!!selected && (
                <button
                  className="ThreadListHeader-checkmark"
                  onClick={() => void c.selectAll()}
                  aria-label="Select All"
                  title="Select All"
                >
                  <CheckBox checked={selected === list.total} />
                </button>
              )}
              {inboxFamily(listId) ? (
                <>
                  <SplitTabs
                    folders={folders}
                    active={listId}
                    onChange={choose}
                    onFolders={foldersMenu}
                  />
                  <button
                    className="ThreadList-split-settings-clickable"
                    aria-label="Split Inbox Settings"
                    title="Split Inbox Settings"
                    onClick={
                      props.onSplitSettings ??
                      (() => setMenu({ kind: 'settings' }))
                    }
                  >
                    <Icon name="settings" />
                  </button>
                </>
              ) : (
                <div className="ThreadList-header-label">
                  <button
                    className="Folder-name isSelected"
                    onClick={foldersMenu}
                  >
                    <span className="Folder-name-label">{title}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div
          className={'ThreadListView-header-gradient' + (shadow ? ' show' : '')}
        />
      </header>
      {showBanner && (
        <button
          className="ShowNewMessages isVisible"
          onClick={c.showNewMessages}
          title="Shift N"
        >
          <span className="ShowNewMessages-inner">Show New Messages</span>
        </button>
      )}
      <div
        ref={scroll}
        {...hover}
        onContextMenu={(e) => {
          const row = (e.target as Element).closest<HTMLElement>(
            '.ThreadListItem[rank]',
          )
          if (!row) return
          const id = row.id.slice('ThreadListItem-'.length)
          if (list.departing.has(id)) return
          e.preventDefault()
          if (!list.selected.has(id)) c.clearSelection()
          c.focus(Number(row.getAttribute('rank')), false)
          setContext({ x: e.clientX, y: e.clientY, id })
        }}
        className={'ThreadList' + (unreadMode ? ' isUnreadMode' : '')}
        role={list.ids.length ? 'grid' : 'region'}
        aria-label={title + ' conversations'}
        aria-multiselectable={list.ids.length ? true : undefined}
        aria-activedescendant={
          highlighted ? 'ThreadListItem-' + focusedId : undefined
        }
        tabIndex={0}
        onDragStart={(e) => e.preventDefault()}
      >
        <span
          className={
            'ThreadListHighlight' +
            (!highlighted || scanning ? ' isHidden' : '') +
            (list.selected.has(focusedId ?? '') ? ' isSelected' : '')
          }
          aria-hidden="true"
        >
          {['background', 'bar'].map((part) => (
            <span
              key={part}
              className={
                'ThreadListHighlight-component ThreadListHighlight-' + part
              }
              style={{ transform }}
            />
          ))}
        </span>
        <div className="ThreadList-window" style={{ height: v.getTotalSize() }}>
          <div
            className="ThreadList-window-items"
            style={{ transform: `translateY(${(first?.start ?? listInset) - listInset}px)` }}
          >
            {items.map((item) => {
              const row = entries[item.index]!
              return row.heading ? (
                <div className="ThreadListSeparator" role="row" key={keys.get(row.id)}>
                  <time
                    role="gridcell"
                    dateTime={new Date(row.date!).toISOString()}
                  >
                    {row.heading}
                  </time>
                </div>
              ) : (
                <ThreadListItem
                  match={list.matches?.[row.id]}
                  onPreviewAttachment={props.onPreviewAttachment}
                  key={keys.get(row.id)}
                  {...{
                    ...row,
                    listId,
                    labelsForRow,
                    account,
                    c,
                    unreadMode,
                    senderWidth,
                    centerWidth,
                    dateFormatter,
                    now,
                  }}
                  selected={list.selected.has(row.id)}
                  highlighted={!scanning && row.rank === list.focus}
                  multi={!!selected}
                  departing={list.departing.has(row.id)}
                  arriving={arrivals.has(row.id)}
                />
              )
            })}
          </div>
        </div>
        {list.error ? (
          props.showLoadError !== false && (
            <LoadFailure
              className="ThreadList-status"
              message={list.error}
              retry={() => {
                scroll.current?.focus({ preventScroll: true })
                void (list.retryMore ? list.loadMore() : list.refresh())
              }}
            />
          )
        ) : list.pending ? (
          <div
            className="ThreadList-loading"
            role="status"
            aria-label={list.loaded ? 'Loading conversations' : 'Loading'}
          >
            <div className="ThreadList-spinner visible" />
          </div>
        ) : (
          !list.ids.length &&
          !zero && (
            <div className="ThreadList-status" role="status">
              {empty}
              {(empty === 'Nothing to respond to yet.' ||
                empty === 'No new updates yet.') && (
                <div>
                  We'll surface new emails here as soon as{' '}
                  {activeSplit?.template === 'respond'
                    ? 'they need your attention.'
                    : 'new ones come in.'}{' '}
                  <button
                    onClick={() => {
                      setDismissed(true)
                      localStorage.setItem(
                        'workflowSplitsEmptyDismissed',
                        'true',
                      )
                    }}
                  >
                    Got it
                  </button>
                </div>
              )}
            </div>
          )
        )}
        {sync.phase === 'offline' && !list.error && list.ids.length > 0 && (
          <div className="ThreadList-status">
            {listId.startsWith('search:')
              ? 'Search results may be partial when offline.'
              : 'Earlier conversations are not available offline.'}
          </div>
        )}
      </div>
      {zero && (
        <div className="ShareInboxZero-container">
          <div className="ShareInboxZero">
            <button
              className="ShareInboxZero-clickable"
              title="Achievements 🎉"
              onClick={
                props.onAchievements ??
                (() => setMenu({ kind: 'achievements' }))
              }
            >
              <span className="ShareInboxZero-copy">{empty}</span>
              <span className="ShareInboxZero-icon">
                <Icon name="flame" />
              </span>
            </button>
            {props.onSpotlight && (
              <button
                className="InboxZeroSpotlight"
                title="Inbox Zero image"
                aria-label="Inbox Zero image"
                onClick={props.onSpotlight}
              >
                <Icon name="camera" />
              </button>
            )}
          </div>
        </div>
      )}
      {selectingAll && (
        <div className="ThreadListHint" role="status">
          Selecting conversations…
        </div>
      )}
      {!!selected && !selectingAll && (
        <div className="ThreadListHint">
          <div className="ThreadListHint-content">
            Selected {selected} conversation{selected === 1 ? '' : 's'} in{' '}
            {listId.startsWith('search:') ? 'this search' : title}.
          </div>
        </div>
      )}
      {!props.externalErrorFeedback && <MailboxErrors />}
      {ticket && (
        <QueuedMessage
          duration={0}
          onClose={() => setTicket(null)}
          onUndo={ticket.value.canUndo ? undo : undefined}
        >
          {ticket.description}
        </QueuedMessage>
      )}
      {context && box.state.threads[context.id] && (
        <ContextMenu
          {...context}
          c={c}
          thread={box.state.threads[context.id]!}
          close={closeContext}
          onReply={props.onReply}
        />
      )}
      {menu && (
        <ListDialog
          title={
            {
              snooze: 'Remind Me',
              label: 'Label',
              command: 'Thread actions',
              settings: 'Split Inbox Settings',
              folders: 'Folders',
              achievements: 'Achievements 🎉',
              zero: 'Get Me To Zero',
            }[menu.kind]
          }
          close={() => setMenu(null)}
        >
          {menu.kind === 'snooze' &&
            getSnoozePresets(Date.now()).map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  c.snoozeUntil(+p.date, menu.ids)
                  setMenu(null)
                }}
              >
                {p.label}
              </button>
            ))}
          {menu.kind === 'label' &&
            labels
              .filter((l) => l.type === 'user')
              .map((l) => {
                const has = menu.ids.every((id) =>
                  box.state.threads[id]?.labelIds.includes(l.id),
                )
                return (
                  <button
                    key={l.id}
                    onClick={() => {
                      c.modifyLabels(
                        has ? [] : [l.id],
                        has ? [l.id] : [],
                        menu.ids,
                      )
                      setMenu(null)
                    }}
                  >
                    {has ? 'Remove' : 'Add'} {l.name}
                  </button>
                )
              })}
          {menu.kind === 'zero' && (
            <GetMeToZero c={c} close={() => setMenu(null)} />
          )}
          {menu.kind === 'command' && (
            <>
              {inboxFamily(listId) && (
                <button onClick={() => setMenu({ kind: 'zero' })}>
                  Get Me To Zero
                </button>
              )}
              <button
                onClick={() => {
                  const ids = menu.ids
                  setMenu({ kind: 'label', ids })
                }}
              >
                Label
              </button>
              <button
                onClick={() => {
                  c.toggleStar(menu.ids.length === 1 ? menu.ids[0] : undefined)
                  setMenu(null)
                }}
              >
                Toggle star
              </button>
              <button
                onClick={() => {
                  c.trashFocusedOrSelected(
                    menu.ids.length === 1 ? menu.ids[0] : undefined,
                  )
                  setMenu(null)
                }}
              >
                Trash
              </button>
            </>
          )}
          {menu.kind === 'settings' && (
            <label>
              <input
                type="checkbox"
                checked={props.hideEmptySplits ?? hideEmpty}
                disabled={props.hideEmptySplits !== undefined}
                onChange={(e) => {
                  setHideEmpty(e.target.checked)
                  localStorage.setItem(
                    accountId + ':hideEmptySplits',
                    String(e.target.checked),
                  )
                }}
              />
              Hide empty Split Inboxes
            </label>
          )}
          {menu.kind === 'folders' &&
            (
              [
                'inbox',
                'starred',
                'snoozed',
                'reminders',
                'done',
                'drafts',
                'sent',
                'scheduled',
                'spam',
                'trash',
                'all',
              ] as const
            ).map((id) => (
              <button key={id} onClick={() => choose(id)}>
                {listTitle(id)}
              </button>
            ))}
          {menu.kind === 'achievements' && <p>You've hit Inbox Zero!</p>}
        </ListDialog>
      )}
    </section>
  )
}
