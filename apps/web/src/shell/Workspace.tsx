import { MailboxErrors } from '../components/MailboxErrors'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useStore } from 'zustand'
import { Alert, MessageBar, useMessageBar } from '@ultrahuman/ui'
import type { Account, ListId } from '@ultrahuman/core'
import {
  useAccounts,
  useMailbox,
  useList,
  useMessageBody,
  useRuntime,
} from '../data/hooks'
import {
  navigate,
  closeThread,
  href,
  parseRoute,
  useRoute,
} from '../data/router'
import { preferences } from '../data/preferences'
import { CalendarInvite, useRoutedCalendarController, validDay } from '../components/calendar'
import {
  routeCalendar,
  useShellCalendar,
  calendarTitle,
} from './adapters/calendar'
import {
  composeFrame,
  AvailabilityDialog,
  pasteAvailability,
} from './adapters/availability'
import type { CommandArgument } from '../commands/intents'
import { routeSettings } from './adapters/settings'
import { openSettings } from '../components/settings/controller'
import {
  accountAliases,
  settings,
  useSettings,
} from '../components/settings/store'
import zeroImage from '../components/thread-list/preview/inbox-zero.jpg'
import { emptyMessage } from '../components/thread-list/model'
import { commandPreferences } from '../commands/preferences'
import { useSearchController } from '../components/search'
import {
  useThreadListController,
  type UndoTicket,
} from '../components/thread-list'
import {
  type ThreadPaneController,
  type ComposeIntent,
  type ComposeKind,
} from '../components/thread-pane'
import { PaneBack, Tool } from '../components/thread-pane/primitives'
import { ContactPane, SenderProfile, type ContactIntent } from '../components/contacts'
import {
  ComposeForm,
  type ComposeCommands,
  type ComposeFormProps,
} from '../components/compose'
import { createDraft } from '../components/compose/model'
import { textToHtml } from '@ultrahuman/mail-render'
import { MailView, type ReplyRequest } from '../views/MailView'
import { CalendarView } from '../views/CalendarView'
import { SettingsView } from '../views/SettingsView'
import {
  listActions,
  readerActions,
  editorActions,
  useCommands,
} from './adapters/commands'
import { nativeApi } from './platform'
import { useNative } from './native'
import { Rail, Folders, Resize, Footer, paneStyle } from './Chrome'
import { Focus } from './Focus'

function InlineDraft({
  intent,
  ...props
}: { intent: ComposeIntent } & Omit<ComposeFormProps, 'kind'>) {
  const box = useMailbox()
  const saved = useStore(box.store, (s) => intent.draftId ? s.drafts[intent.draftId] : undefined)
  const message = useMessageBody(intent.draftId ? saved?.inReplyToMessageId ?? '' : intent.messageId)
  return intent.draftId || message ? (
    <ComposeForm {...props} message={message} kind={saved?.kind ?? intent.kind} />
  ) : null
}
export interface WorkspaceProps {
  account: Account
  index: number
  listId: ListId
  offline: boolean
  windowDraft: string | null
  contactHighlight: string | null
  setDraftId(id?: string): void
}
export function Workspace({
  account,
  index,
  listId,
  offline,
  windowDraft,
  setDraftId,
  contactHighlight,
}: WorkspaceProps) {
  const route = useRoute(),
    box = useMailbox(),
    accounts = useAccounts(),
    search = useSearchController()
  const list = useThreadListController(listId),
    data = useList(account.id, listId)
  const reader = useRef<ThreadPaneController | null>(null),
    editor = useRef<ComposeCommands>(null)
  const failedSend = useStore(box.store, (s) => s.failedSends[0])
  const runtime = useRuntime()
  const calendarController = useRoutedCalendarController(index)
  const provider = useShellCalendar(account, runtime.api.base)
  const [sharing, setSharing] = useState(false)
  const isCalendar = route.kind === 'calendar'
  const settingsBackground =
    route.kind === 'settings' ? history.state?.settingsBackground : undefined
  const backgroundCalendar =
    settingsBackground && parseRoute(settingsBackground).kind === 'calendar'
      ? String(settingsBackground)
      : undefined

  const background = useRef<{ url: string; state: unknown }>()
  if (!isCalendar && route.kind !== 'settings')
    background.current = {
      url: location.pathname + location.search,
      state: history.state,
    }

  const [messageId, setMessageId] = useState('')
  const readerRef = useCallback((instance: ThreadPaneController | null) => {
    reader.current = instance
    if (instance) setMessageId(instance.messageId)
  }, [])
  const intro = useRef(false)
  const sender = useStore(box.store, (s) => s.messages[messageId]?.from)
  const right = useStore(
    preferences,
    (s) => !s.contactsCollapsed,
  )
  const toggleRight = () =>
    preferences.setState((s) => ({ ...s, contactsCollapsed: right }))
  function contactIntent(intent: ContactIntent) {
    if (intent.type === 'edit-profile') {
      openSettings('edit-profile')
      return
    }
    if (intent.type === 'instant-intro' && reader.current) {
      intro.current = true
      reader.current.replyAll()
      return
    }
    const id = crypto.randomUUID()
    const seeded = createDraft(id, 'new', account)
    seeded.to = [{ email: intent.email }]
    runtime.modifiers.dispatchModifier({
      type: 'saveDraft',
      accountId: account.id,
      draft: seeded,
    })
    compose(false, id)
  }
  const [folders, setFolders] = useState(false)
  const rightWidth = useStore(preferences, (s) => s.paneWidths.right)
  const [request, setRequest] = useState<ReplyRequest | null>(null)
  const [inline, setInline] = useState<{
    id: string
    thread: string
    session: number
    detachedId?: string
    discarding?: boolean
  } | null>(null)
  const [pop, setPop] = useState(false)
  const [popHost, setPopHost] = useState<HTMLDivElement | null>(null)
  const enqueue = useMessageBar()
  const lastNotice = useRef<{ ticket: UndoTicket; remove(): void }>()
  function setNotice({ ticket, text }: { ticket: UndoTicket; text: string }) {
    const { remove } = enqueue({
      children: text,
      duration: 0,
      expiresAt: ticket.expires,
      onUndo: ticket.canUndo
        ? () => {
            if (ticket.canUndo && Date.now() <= ticket.expires)
              void ticket.undo()
          }
        : undefined,
      onClose: () => {
        if (lastNotice.current?.ticket === ticket)
          lastNotice.current = undefined
      },
    })
    lastNotice.current = { ticket, remove }
    void ticket.settled.then((ok) => {
      if (ok) return
      remove()
      if (lastNotice.current?.ticket === ticket) lastNotice.current = undefined
    })
  }
  const accountSettings = useSettings(account.id)
  const visible = settings.visibleAccounts(accounts)
  const showSettings = route.kind === 'settings'
  const rightPaneHidden = !showSettings && (isCalendar || !right || !!windowDraft)
  const previousRoute = useRef(route)
  if (!showSettings && !isCalendar) previousRoute.current = route
  const mailRoute = previousRoute.current
  const [discardingId, setDiscardingId] = useState<string | null>(null)
  const discardingCompose = mailRoute.kind === 'compose' && mailRoute.draftId === discardingId
  const visibleMailRoute = discardingCompose
    ? parseRoute(history.state?.composeFrom ?? '/' + index + '/inbox')
    : mailRoute
  const threadId = visibleMailRoute.kind === 'thread' ? visibleMailRoute.threadId : undefined
  const composing = visibleMailRoute.kind === 'compose' && !pop && !windowDraft
  const sidebarEmail = threadId
    ? sender?.email
    : search.active
      ? contactHighlight
      : null
  const [detached, setDetached] = useState<string | null>(null)
  const draft =
    mailRoute.kind === 'compose' ? mailRoute.draftId : (windowDraft ?? detached)
  const inlineId =
    threadId && inline?.thread === threadId ? inline.id : undefined
  const discardingInline = !!inlineId && !!inline?.discarding
  const setInlineDiscardPending = useCallback((pendingId: string | null) => {
    setInline((current) => {
      if (!current || current.id !== inlineId || !!current.discarding === !!pendingId)
        return current
      return { ...current, discarding: !!pendingId }
    })
  }, [inlineId])
  useLayoutEffect(() => {
    if (discardingCompose || discardingInline)
      document.querySelector<HTMLElement>(
        threadId ? '.ThreadPaneView.isVisible:not(.shell-draft)' : '.ThreadList[role="grid"]',
      )?.focus({ preventScroll: true })
  }, [discardingCompose, discardingInline, threadId])
  const activeInlineId = inlineId && !discardingInline ? inline?.detachedId ?? inlineId : undefined
  useLayoutEffect(() => {
    setDraftId(draft ?? activeInlineId)
  }, [draft, activeInlineId, setDraftId])
  useLayoutEffect(() => {
    setInline(null)
  }, [threadId])
  useEffect(() => {
    if (route.kind === 'list')
      preferences.setState((s) => ({
        lastLists: { ...s.lastLists, [account.id]: listId },
      }))
  }, [route.kind, listId, account.id])
  const go = (listId: ListId) => {
    setFolders(false)
    navigate({ kind: 'list', accountIndex: index, listId })
  }
  const mail = () => go(preferences.getState().lastLists[account.id] ?? 'inbox')
  const calendar = () => calendarController.setView('week')
  function closeCalendar() {
    if (!background.current) {
      mail()
      return
    }
    history.replaceState(background.current.state, '', background.current.url)
    window.dispatchEvent(new Event('popstate'))
  }
  function share() {
    if (!draft && !inlineId && threadId && !isCalendar)
      reader.current?.replyAll()
    setSharing(true)
  }
  const shareHandler = useRef(share)
  shareHandler.current = share
  function insertAvailability(html: string, text: string) {
    const frame = composeFrame()
    if (draft || inlineId) {
      if (!frame || !pasteAvailability(frame, html, text)) return false
      if (isCalendar) closeCalendar()
    } else {
      const id = crypto.randomUUID()
      const seeded = createDraft(id, 'new', account)
      seeded.bodyHtml = html + seeded.bodyHtml
      runtime.modifiers.dispatchModifier({
        type: 'saveDraft',
        accountId: account.id,
        draft: seeded,
      })
      compose(false, id)
    }
    return true
  }
  function workspaceIntent(id: string, arg?: CommandArgument) {
    if (id === 'SWITCH_ACCOUNT_N') {
      const choice = arg?.key
        ? visible[Number(arg.key.slice(-1)) - 1]
        : visible.find((a) => a.id === arg?.value)
      if (choice)
        navigate({
          kind: 'list',
          accountIndex: accounts.findIndex((a) => a.id === choice.id),
          listId: preferences.getState().lastLists[choice.id] ?? 'inbox',
        })
      else if (!arg?.key) openSettings('add-account')
      return true
    }
    if (routeSettings(id, account.id)) return true
    return routeCalendar(
      id,
      arg,
      calendarController,
      isCalendar,
      closeCalendar,
      share,
    )
  }
  const currentDraft = useStore(box.store, (s) =>
    draft || inlineId ? s.drafts[(draft || inlineId)!] : undefined,
  )
  const currentMessage = box.state.messages[messageId]
  const selectedThread =
    box.state.threads[threadId ?? data.ids[box.list(listId).focus] ?? '']
  const attendees = currentDraft
    ? [...currentDraft.to, ...currentDraft.cc]
    : currentMessage
      ? [currentMessage.from, ...currentMessage.to, ...currentMessage.cc]
      : []

  const open = (id: string) => {
    if (search.active) {
      search.recordResultOpen()
      if (search.resultQuery !== search.committed)
        history.replaceState(
          history.state,
          '',
          href({ kind: 'search', accountIndex: index, q: search.resultQuery }),
        )
    }
    const rank = box.list(listId).ids.indexOf(id)
    if (rank >= 0) list?.focus(rank, false)
    box.openPrefetchedThread(id)
    navigate({ kind: 'thread', accountIndex: index, threadId: id })
  }
  function adjacent(direction: 1 | -1, afterAction = false) {
    const state = box.list(listId),
      position = state.ids.indexOf(threadId ?? '')
    const candidates =
      position < 0
        ? state.ids.slice(state.focus)
        : direction === 1
          ? state.ids.slice(position + 1)
          : state.ids.slice(0, position).reverse()
    const next = candidates.find((id) => !state.departing.has(id))
    if (next) {
      list?.focus(state.ids.indexOf(next))
      open(next)
    } else if (afterAction) closeThread()
  }
  function compose(popped = false, id = crypto.randomUUID() as string) {
    if (popped && nativeApi() && !windowDraft) {
      void nativeApi()!.popOutCompose().catch(box.error)
      return
    }
    const origin = location.pathname + location.search
    navigate({ kind: 'compose', draftId: id })
    history.replaceState(
      { ...history.state, composeFrom: origin, accountId: account.id, popped },
      '',
    )
    setPop(popped)
    setDetached(popped ? id : null)
  }
  function closeDraft() {
    if (windowDraft) {
      window.close()
      return
    }
    setPop(false)
    setDetached(null)
    if (route.kind !== 'compose') return
    if (history.state?.composeFrom) history.back()
    else mail()
  }
  function leaveDraft() {
    if (editor.current) editor.current.leave()
    else closeDraft()
  }
  function navigateFromDraft(direction: -1 | 1) {
    const state = box.list(listId)
    const thread = draft && box.state.drafts[draft]?.threadId
    const rank = thread ? state.ids.indexOf(thread) : -1
    const neighbors =
      rank < 0
        ? []
        : direction === 1
          ? state.ids.slice(rank + 1)
          : state.ids.slice(0, rank).reverse()
    const next = neighbors.find((id) => !state.departing.has(id))
    editor.current?.leave(() => {
      setDetached(null)
      if (next) open(next)
      else go(listId)
    })
  }
  function reply(id: string, kind: ComposeKind, popped = false) {
    setRequest({ threadId: id, kind, popped })
    setPop(popped)
    if (threadId !== id) open(id)
  }
  function undo() {
    const notice = lastNotice.current
    if (!notice?.ticket.canUndo || Date.now() > notice.ticket.expires)
      return false
    void notice.ticket.undo()
    notice.remove()
    lastNotice.current = undefined
    return true
  }
  const unreadMode = useStore(
    preferences,
    () =>
      commandPreferences().toggles[account.id + '/INCREASE_UNREAD_CONTRAST'],
  )
  const template = useStore(
    box.store,
    (s) => s.splits.find((split) => 'split:' + split.id === listId)?.template,
  )
  const zero =
    !threadId &&
    !draft &&
    route.kind === 'list' &&
    data.loaded &&
    !data.ids.length &&
    !data.error &&
    emptyMessage(listId, offline, template) ===
      "You've hit Inbox Zero!"
  const calendarDate = new URLSearchParams(location.search).get('date')
  const tabCalendar = isCalendar
    ? calendarTitle(
        validDay(calendarDate)
          ? calendarDate
          : calendarController.snapshot().date,
        route.parts[0] === 'day',
        account.email,
      )
    : undefined
  useNative(
    account,
    visible.length > 1,
    listId,
    route.kind,
    (event) => {
      if (event.accountId && event.accountId !== account.id) return
      if (event.type === 'add-account') {
        openSettings('add-account')
        return
      }
      if (event.type === 'thread') {
        if (route.kind !== 'thread' || event.threadId !== threadId)
          open(event.threadId)
        return
      }
      const id = windowDraft ?? crypto.randomUUID()
      const seeded = createDraft(id, 'new', account)
      for (const field of ['to', 'cc', 'bcc'] as const)
        seeded[field] = event[field].map((email) => ({ email }))
      seeded.subject = event.subject
      seeded.bodyHtml = textToHtml(event.body) + seeded.bodyHtml
      runtime.modifiers.dispatchModifier({
        type: 'saveDraft',
        accountId: account.id,
        draft: seeded,
      })
      if (!windowDraft) compose(false, id)
    },
    zero,
    tabCalendar,
  )
  useCommands(
    account.id,
    (id, ctx, arg) => {
      if (workspaceIntent(id, arg)) return true
      if (id === 'COMPOSE') {
        compose()
        return true
      }
      if (id === 'SEARCH') {
        search.focus()
        return true
      }
      if (id === 'UNDO') return undo()
      if (ctx.region === 'compose' && editor.current && id in editorActions) {
        editor.current[editorActions[id as keyof typeof editorActions]]()
        return true
      }
      if (ctx.region === 'action-pane' && id === 'BACK') {
        if (composing) leaveDraft()
        else if (reader.current) reader.current.back()
        else closeThread()
        return true
      }
      if (ctx.region === 'thread') {
        if (id === 'NEXT_CONVERSATION' || id === 'PREVIOUS_CONVERSATION') {
          adjacent(id === 'NEXT_CONVERSATION' ? 1 : -1)
          return true
        }
        if (!reader.current) return false
        if (id === 'REPLY_ALL' && arg?.key === 'enter') {
          reader.current.enter()
          return true
        }
        if (id === 'PAGE_DOWN' || id === 'PAGE_UP') {
          reader.current.scrollPage(id === 'PAGE_DOWN' ? 1 : -1)
          return true
        }
        if (id in readerActions) {
          reader.current[readerActions[id as keyof typeof readerActions]]()
          return true
        }
      }
      if (ctx.region === 'list' && list) {
        if (id in listActions) {
          list[listActions[id as keyof typeof listActions]]()
          return true
        }
        if (id === 'NEXT_SPLIT' || id === 'PREVIOUS_SPLIT')
          return list.switchSplit(id === 'NEXT_SPLIT' ? 1 : -1)
        if (id.startsWith('EXTEND_SELECTION_')) {
          list.extendSelection(id.endsWith('UP') ? -1 : 1)
          return true
        }
      }
      return false
    },
    (intent) => {
      if (intent.undoNotice) {
        setNotice(intent.undoNotice)
        if (
          intent.undoNotice.dismissReader &&
          route.kind === 'thread' &&
          intent.threadIds.includes(route.threadId)
        ) {
          void intent.undoNotice.ticket.submitted.then((id) => {
            const current = parseRoute(location.href)
            if (
              id &&
              current.kind === 'thread' &&
              current.accountIndex === route.accountIndex &&
              current.threadId === route.threadId
            )
              adjacent(1, true)
          })
        }
        return true
      }
      const { id, threadIds } = intent
      if (workspaceIntent(id, intent.argument)) return true
      if (id.match(/^(REPLY(_ALL)?|FORWARD)(_POP_OUT)?$/) && threadIds[0])
        reply(
          threadIds[0],
          id.startsWith('REPLY_ALL')
            ? 'replyAll'
            : id.startsWith('FORWARD')
              ? 'forward'
              : 'reply',
          id.endsWith('POP_OUT'),
        )
      else if (id === 'INSTANT_INTRO' && sender)
        contactIntent({
          type: 'instant-intro',
          accountId: account.id,
          email: sender.email,
        })
      else if (id === 'POP_OUT_COMPOSE') compose(true)
      else if (id === 'SEARCH') search.focus()
      else if (id === 'SUBMIT_SEARCH') search.submit()
      else if (id === 'PREVIOUS_SEARCH_SUGGESTION') search.historyPrev()
      else if (id === 'NEXT_SEARCH_SUGGESTION') search.historyNext()
      else if (id === 'ACCEPT_SEARCH_SUGGESTION') search.choose(search.current)
      else if (id === 'CLOSE_SEARCH') search.escape()
      else if (id === 'BACK' && search.active) search.close()
      else if (id === 'CYCLE_RIGHT_PANE_GLOBAL') toggleRight()
      else if (id === 'ACTION_PANE_RIGHT')
        document
          .querySelector<HTMLElement>(
            '.MessagePane.isFocus,.MessagePane .isFocus,.ThreadPane-header button',
          )
          ?.focus()
      else if (id === 'FOCUS_LEFT')
        document
          .querySelector<HTMLElement>('.ActionPane-floating-clickable')
          ?.focus()
      else if (id === 'ACTION_PANE_BACK') {
        if (composing) leaveDraft()
        else closeThread()
      } else if (id === 'ACTION_PANE_UP_DOWN') {
        const direction = /(up|k|p)$/.test(intent.argument?.key ?? '') ? -1 : 1
        if (composing) navigateFromDraft(direction)
        else adjacent(direction)
      } else if (
        id.startsWith('LABEL_SWITCHER_') &&
        id !== 'LABEL_SWITCHER_CLOSE'
      ) {
        const buttons = Array.from(
          document.querySelectorAll<HTMLButtonElement>(
            '.LeftPane-content button',
          ),
        )
        const index = buttons.indexOf(
          document.activeElement as HTMLButtonElement,
        )
        if (id === 'LABEL_SWITCHER_SELECT') buttons[Math.max(index, 0)]?.click()
        else {
          const up = /(up|k|p|home|pageup)$/.test(intent.argument?.key ?? '')
          const next =
            id === 'LABEL_SWITCHER_EDGES'
              ? up
                ? 0
                : buttons.length - 1
              : (index + (up ? -1 : 1) + buttons.length) % buttons.length
          buttons[next]?.focus()
        }
      } else if (id === 'LABEL_SWITCHER_CLOSE') setFolders(false)
      else if (id === 'CYCLE_APP_FOCUS' && pop) {
        if (document.body.classList.contains('Focus-COMPOSE_FORM'))
          document.querySelector<HTMLElement>('.ThreadList')?.focus()
        else editor.current?.focusBody()
      } else return false
      return true
    },
  )
  const composeProps = {
    commands: editor,
    onShareAvailability: provider ? share : undefined,
    signatures: Object.fromEntries(
      accountAliases(account).map((alias) => [
        alias,
        settings.signatureHtml(account, alias),
      ]),
    ),
    includeSignatureOnReplies: accountSettings.flags.signatureReplies ?? true,
    popoutMount: popHost,
    onPopChange: (value: boolean) => {
      setPop(value)
      if (draft) setDetached(value ? draft : null)
    },
    onDraftIdChange: setDraftId,
    onRequestSearch: search.focus,
    onFocusMain: () =>
      document.querySelector<HTMLElement>('.ThreadList')?.focus(),
  }
  const form = draft && (
    <ComposeForm
      {...composeProps}
      key={draft}
      kind="new"
      draftId={draft}
      initiallyPoppedOut={!!windowDraft || !!history.state?.popped}
      onDiscardPending={windowDraft ? undefined : setDiscardingId}
      onClose={closeDraft}
    />
  )
  const primary =
    showSettings || sharing
      ? 'dialog'
      : isCalendar
        ? 'calendar'
        : (draft && !discardingCompose) || (inlineId && !discardingInline)
          ? 'compose'
          : folders
            ? 'label-switcher'
            : threadId
              ? 'thread'
              : search.active
                ? 'search'
                : 'list'
  return (
    <main
      onKeyDown={(e) => {
        // Settings swallow mailbox keys. Kit dialogs rely on their
        // document-level listener (Escape, Tab trap, mod+Enter), and
        // Focus.dialogKey already keeps dialog keys from the window
        // dispatcher, so let those through.
        if (
          showSettings &&
          !(e.target as Element).closest('[role=dialog],[role=alertdialog]')
        )
          e.stopPropagation()
      }}
      onLoadCapture={(event) => {
        const frame = event.target
        if (
          !(frame instanceof HTMLIFrameElement) ||
          !frame.matches('.ComposeForm iframe[title="Message body"]')
        )
          return
        frame.contentDocument?.addEventListener(
          'keydown',
          (e) => {
            if (
              (e.ctrlKey || e.metaKey) &&
              e.shiftKey &&
              e.key.toLowerCase() === 'a'
            ) {
              e.preventDefault()
              e.stopImmediatePropagation()
              shareHandler.current()
            }
          },
          true,
        )
      }}
      className={[
        'MainContainer',
        'Provider-' +
          { gmail: 'google', outlook: 'microsoft', imap: 'default' }[
            account.provider
          ],
        folders && 'Left-Pane-visible',
        zero && 'isInboxZero',
        (isCalendar || backgroundCalendar) && 'isSeeYourWeekVisible',
        route.kind === 'settings' && 'isSettingsVisible',
        offline && 'isStatusBarVisible',
        windowDraft && 'standalone-compose',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        aria-hidden="true"
        className="Backdrop shell-backdrop"
        style={zero ? { backgroundImage: `url(${zeroImage})` } : undefined}
      >
        <div className="shadows" />
      </div>
      <Focus primary={primary} />
      <div className="Main layout-Main">
        {!windowDraft && (
          <>
            <Rail
              calendar={route.kind === 'calendar'}
              mail={isCalendar ? closeCalendar : mail}
              week={calendar}
            />
            <Folders open={folders} select={go} email={account.email} />
          </>
        )}
        <div
          className="ContentPane layout-ContentPane"
          // Let the sidebar use its requested width down to the content pane's minimum.
          style={rightWidth ? { flexBasis: 0 } : undefined}
        >
          {!windowDraft && (
            <MailView
              reader={reader}
              readerRef={readerRef}
              request={request}
              composeVisible={!!draft && !pop && !discardingCompose}
              list={{
                accountId: account.id,
                listId,
                onOpenThread: open,
                backdropUrl: zeroImage,
                unreadMode:
                  accountSettings.flags['Increase Unread Contrast'] ??
                  unreadMode,
                onListChange: go,
                onSearch: search.focus,
                onCompose: () => compose(),
                onEscape: () => {
                  if (search.active) search.focus()
                },
                onReply: reply,
                onFolders: () => setFolders((v) => !v),
                externalErrorFeedback: true,
                showLoadError: primary === 'list' || primary === 'search',
                onUndoTicket: (ticket, text) => setNotice({ ticket, text }),
                onSplitSettings: () => openSettings('split-inbox'),
              }}
              thread={
                threadId
                  ? {
                      accountId: account.id,
                      threadId,
                      sourceList: listId,
                      onNavigateThread: adjacent,
                      renderCalendarInvite: provider ? (ics) => (
                        <div className="shell-calendar-invite">
                          <CalendarInvite provider={provider} ics={ics} />
                        </div>
                      ) : undefined,
                      onComposeIntent: (intent) => {
                        const id = intent.draftId ?? crypto.randomUUID()
                        if (intro.current) {
                          intro.current = false
                          const message = box.state.messages[intent.messageId]
                          if (message && !intent.draftId) {
                            const seeded = createDraft(
                              id,
                              'replyAll',
                              account,
                              message,
                            )
                            const sender = message.from
                            const keep = (person: { email: string }) =>
                              person.email.toLowerCase() !==
                              sender.email.toLowerCase()
                            seeded.to = seeded.to.filter(keep)
                            seeded.cc = seeded.cc.filter(keep)
                            seeded.bcc = [sender]
                            seeded.bodyHtml =
                              textToHtml(
                                'Thanks ' +
                                  (sender.name || sender.email).split(' ')[0] +
                                  '! (to BCC)',
                              ) + seeded.bodyHtml
                            runtime.modifiers.dispatchModifier({
                              type: 'saveDraft',
                              accountId: account.id,
                              draft: seeded,
                            })
                          }
                        }
                        if (intent.draftId && inline?.detachedId) setPop(false)
                        setInline((current) => ({ id, thread: intent.threadId, session: (current?.session ?? 0) + 1 }))
                      },
                      inlineDraftId: inline?.detachedId ?? inlineId,
                      inlineComposeHidden: discardingInline,
                      renderInlineCompose: (intent) =>
                        inlineId && (
                          <InlineDraft
                            {...composeProps}
                            key={inline?.session}
                            intent={intent}
                            draftId={inlineId}
                            onDraftIdChange={(detachedId) =>
                              setInline((current) => current?.id === inlineId
                                ? { ...current, detachedId }
                                : current)
                            }
                            onDiscardPending={setInlineDiscardPending}
                            initiallyPoppedOut={pop}
                            onClose={() => {
                              reader.current?.dismissCompose()
                              setInline(null)
                              setPop(false)
                            }}
                          />
                        ),
                      onUndoTicket: (ticket, text) => setNotice({ ticket, text }),
                      onThreadActionCompleted: (action, ticket, text) => {
                        if (
                          [
                            'archive',
                            'trash',
                            'snooze',
                            'move',
                            'spam',
                            'mute',
                          ].includes(action)
                        ) {
                          setNotice({ ticket, text })
                          adjacent(1, true)
                        }
                      },
                    }
                  : null
              }
            />
          )}
          {draft && (
            <div
              className={
                'shell-draft ThreadPaneView' +
                (discardingCompose ? '' : ' isVisible') +
                (pop || windowDraft ? ' shell-draft-detached' : '')
              }
              onKeyDown={(event) => {
                if (event.key === 'Escape' && (event.target as Element).closest('.ActionPane-floating, .ThreadPane-header')) {
                  event.preventDefault()
                  event.stopPropagation()
                  leaveDraft()
                }
              }}
            >
              {composing && <PaneBack onBack={leaveDraft} />}
              <div className="ThreadPane-container layout-ThreadPane">
                <div className="ThreadPane">
                  {composing && (
                    <div className="ThreadPane-header-container">
                      <header className="ThreadPane-header isSingleEditableDraft">
                        <div className="ThreadPane-subject-label">
                          <div className="ThreadActions">
                            <Tool
                              label="Previous thread"
                              keys="K"
                              icon="CaretSmallUp"
                              legacy="LegacyActionChevronUp"
                              onClick={() => navigateFromDraft(-1)}
                            />
                            <Tool
                              label="Next thread"
                              keys="J"
                              icon="CaretSmallDown"
                              legacy="LegacyActionChevronDown"
                              onClick={() => navigateFromDraft(1)}
                            />
                          </div>
                          <span role="heading" aria-level={1} className="ThreadPane-subject">New Message</span>
                        </div>
                      </header>
                    </div>
                  )}
                  <div className="ThreadPane-messages">
                    <div className="ThreadPane-table">{form}</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
        <aside
          id="shell-right-pane"
          hidden={rightPaneHidden}
          className="RightPane layout-RightPane"
          style={paneStyle(rightWidth)}
        >
          <Resize side="right" />
          <div className="shell-sidebar">
            {composing && right ? (
              <SenderProfile
                account={account}
                onIntent={(intent) => {
                  if (intent.type === 'edit-profile') contactIntent(intent)
                  else editor.current?.leave(() => contactIntent(intent))
                }}
                onSearch={(q) => editor.current?.leave(() =>
                  navigate({ kind: 'search', accountIndex: index, q }),
                )}
              />
            ) : sidebarEmail && (
              <ContactPane
                collapsed={rightPaneHidden}
                accountId={account.id}
                email={sidebarEmail}
                onIntent={contactIntent}
              />
            )}
          </div>
          <SettingsView
            account={account}
            checklist={
              !threadId &&
              !composing &&
              !showSettings &&
              !windowDraft &&
              visible[0]?.id === account.id
            }
          />
          {(!zero || showSettings) && <Footer calendar={calendar} />}
        </aside>
      </div>
      {(isCalendar || backgroundCalendar) && provider && (
        <CalendarView
          settingsBackground={backgroundCalendar}
          controller={calendarController}
          provider={provider}
          onClose={closeCalendar}
          onInsert={insertAvailability}
          instantDraft={
            selectedThread && {
              summary: selectedThread.subject,
              attendees: selectedThread.participants
                .filter((p) => p.email !== account.email)
                .map((p) => ({
                  email: p.email,
                  displayName: p.name,
                  responseStatus: 'needsAction' as const,
                })),
            }
          }
        />
      )}
      {sharing && provider && (
        <AvailabilityDialog
          provider={provider}
          emails={[
            ...new Set(
              attendees
                .map((a) => a.email)
                .filter((email) => email !== account.email),
            ),
          ]}
          onInsert={insertAvailability}
          close={() => setSharing(false)}
        />
      )}
      {threadId && !isCalendar && (
        <button
          className="shell-contact-toggle"
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') &&
                !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey)
              event.stopPropagation()
          }}
          aria-expanded={right}
          onClick={toggleRight}
          aria-label={right ? 'Hide contact pane' : 'Show contact pane'}
          title={right ? 'Hide contact pane' : 'Show contact pane'}
        >
          {right ? '›' : '‹'}
        </button>
      )}
      <div ref={setPopHost} className="shell-popout" />
      {zero && (
        <div className="Footer">
          <Footer calendar={calendar} />
        </div>
      )}
      {offline && <MessageBar>Offline</MessageBar>}
      {failedSend && (
        <Alert
          key={failedSend}
          title="Sorry!"
          text="Sending failed. Please check your connection and try again shortly."
          actions={[
            {
              label: 'See Message',
              onClick: () => {
                if (
                  (route.kind === 'compose' && draft === failedSend) ||
                  (route.kind === 'thread' && inlineId === failedSend) ||
                  windowDraft === failedSend
                ) {
                  requestAnimationFrame(() => editor.current?.focusBody())
                } else compose(false, failedSend)
              },
            },
          ]}
          onClose={() =>
            box.store.setState(({ failedSends }) => ({
              failedSends: failedSends.filter((id) => id !== failedSend),
            }))
          }
        />
      )}
      <MailboxErrors
        returnFocus={primary === 'compose' ? () => editor.current?.focusBody() : undefined}
      />
    </main>
  )
}
