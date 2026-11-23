import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { useStore } from 'zustand'
import { MessageBar, QueuedMessage, useMessageBar } from '@ultrahuman/ui'
import type { Account, ListId } from '@ultrahuman/core'
import {
  useAccounts,
  useMailbox,
  useList,
  useMessageBody,
  useSyncStatus,
  useErrorToast,
  useRuntime,
} from '../data/hooks'
import { navigate, closeThread, href, useRoute } from '../data/router'
import { preferences } from '../data/preferences'
import { selectTheme } from './appearance'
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
import { ContactPane, type ContactIntent } from '../components/contacts'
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
  const message = useMessageBody(intent.messageId)
  return message ? (
    <ComposeForm {...props} message={message} kind={intent.kind} />
  ) : null
}
export interface WorkspaceProps {
  account: Account
  index: number
  listId: ListId
  windowDraft: string | null
  contactHighlight: string | null
  setDraftId(id?: string): void
}
export function Workspace({
  account,
  index,
  listId,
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
  const runtime = useRuntime()
  const [messageId, setMessageId] = useState('')
  const readerRef = useCallback((instance: ThreadPaneController | null) => {
    reader.current = instance
    if (instance) setMessageId(instance.messageId)
  }, [])
  const intro = useRef(false)
  const sender = useStore(box.store, (s) => s.messages[messageId]?.from)
  const right = useStore(
    preferences,
    (s) => !(s as typeof s & { contactsCollapsed?: boolean }).contactsCollapsed,
  )
  const toggleRight = () =>
    preferences.setState((s) => ({ ...s, contactsCollapsed: right }))
  function contactIntent(intent: ContactIntent) {
    if (intent.type === 'edit-profile') {
      navigate({ kind: 'settings', parts: ['profile'] })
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
  const width = useStore(preferences, (s) => s.paneWidths.right)
  const [request, setRequest] = useState<ReplyRequest | null>(null)
  const [inline, setInline] = useState<{ id: string; thread: string } | null>(
    null,
  )
  const [pop, setPop] = useState(false)
  const [popHost, setPopHost] = useState<HTMLDivElement | null>(null)
  const enqueue = useMessageBar()
  const lastNotice = useRef<{ ticket: UndoTicket; remove(): void }>()
  function setNotice({ ticket, text }: { ticket: UndoTicket; text: string }) {
    const { remove } = enqueue({
      children: text,
      duration: Math.max(1, ticket.expires - Date.now()),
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
  }
  const { error, dismiss } = useErrorToast(),
    sync = useSyncStatus()
  const threadId = route.kind === 'thread' ? route.threadId : undefined
  const sidebarEmail = threadId
    ? sender?.email
    : search.active
      ? contactHighlight
      : null
  const [detached, setDetached] = useState<string | null>(null)
  const draft =
    route.kind === 'compose' ? route.draftId : (windowDraft ?? detached)
  const inlineId =
    threadId && inline?.thread === threadId ? inline.id : undefined
  useEffect(() => {
    setDraftId(draft ?? inlineId)
  }, [draft, inlineId, setDraftId])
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
  const calendar = () =>
    navigate({ kind: 'calendar', accountIndex: index, parts: ['week'] })
  const settings = () => navigate({ kind: 'settings', parts: [] })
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
    emptyMessage(listId, sync.phase === 'offline', template) ===
      "You've hit Inbox Zero!"
  useNative(
    account,
    accounts.length > 1,
    listId,
    route.kind,
    (event) => {
      if (event.accountId && event.accountId !== account.id) return
      if (event.type === 'thread') {
        if (event.threadId !== threadId) open(event.threadId)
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
  )
  useCommands(
    account.id,
    (id, ctx, arg) => {
      if (
        (id.startsWith('SET_THEME_') || id === 'TOGGLE_THEME') &&
        selectTheme(id)
      )
        return true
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
      const { id, threadIds } = intent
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
      else if (id === 'CLOSE_CALENDAR') mail()
      else if (id === 'CALENDAR_DAY')
        navigate({ kind: 'calendar', accountIndex: index, parts: ['day'] })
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
      else if (id === 'ACTION_PANE_BACK') closeThread()
      else if (id === 'ACTION_PANE_UP_DOWN')
        adjacent(/(up|k|p)$/.test(intent.argument?.key ?? '') ? -1 : 1)
      else if (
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
      onClose={closeDraft}
    />
  )
  const primary =
    draft || inlineId
      ? 'compose'
      : folders
        ? 'label-switcher'
        : threadId
          ? 'thread'
          : search.active
            ? 'search'
            : route.kind === 'calendar'
              ? 'calendar'
              : route.kind === 'settings'
                ? 'dialog'
                : 'list'
  const offline = sync.phase === 'offline'
  return (
    <main
      className={[
        'MainContainer',
        'Provider-' +
          { gmail: 'google', outlook: 'microsoft', imap: 'default' }[
            account.provider
          ],
        folders && 'Left-Pane-visible',
        zero && 'isInboxZero',
        route.kind === 'calendar' && 'isSeeYourWeekVisible',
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
              mail={mail}
              week={calendar}
            />
            <Folders open={folders} select={go} email={account.email} />
          </>
        )}
        <div className="ContentPane layout-ContentPane">
          {route.kind === 'calendar' ? (
            <CalendarView />
          ) : route.kind === 'settings' ? (
            <SettingsView parts={route.parts} close={mail} />
          ) : (
            !windowDraft && (
              <MailView
                reader={reader}
                readerRef={readerRef}
                request={request}
                composeVisible={!!draft && !pop}
                list={{
                  accountId: account.id,
                  listId,
                  onOpenThread: open,
                  backdropUrl: zeroImage,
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
                  onUndoTicket: (ticket, text) => setNotice({ ticket, text }),
                  onSplitSettings: settings,
                }}
                thread={
                  threadId
                    ? {
                        accountId: account.id,
                        threadId,
                        sourceList: listId,
                        onNavigateThread: adjacent,
                        onComposeIntent: (intent) => {
                          const id = crypto.randomUUID()
                          if (intro.current) {
                            intro.current = false
                            const message = box.state.messages[intent.messageId]
                            if (message) {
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
                                    (sender.name || sender.email).split(
                                      ' ',
                                    )[0] +
                                    '! (to BCC)',
                                ) + seeded.bodyHtml
                              runtime.modifiers.dispatchModifier({
                                type: 'saveDraft',
                                accountId: account.id,
                                draft: seeded,
                              })
                            }
                          }
                          setInline({ id, thread: intent.threadId })
                        },
                        renderInlineCompose: (intent) =>
                          inlineId && (
                            <InlineDraft
                              {...composeProps}
                              key={inlineId}
                              intent={intent}
                              draftId={inlineId}
                              initiallyPoppedOut={pop}
                              onClose={() => {
                                reader.current?.dismissCompose()
                                setInline(null)
                                setPop(false)
                              }}
                            />
                          ),
                        onThreadActionCompleted: (action, ticket) => {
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
                            setNotice({
                              ticket,
                              text:
                                action === 'archive'
                                  ? 'Marked Done'
                                  : 'Conversation updated',
                            })
                            adjacent(1, true)
                          }
                        },
                      }
                    : null
                }
              />
            )
          )}
          {draft && (
            <div
              className={
                'shell-draft ThreadPaneView isVisible' +
                (pop || windowDraft ? ' shell-draft-detached' : '')
              }
            >
              <div className="ThreadPane-container layout-ThreadPane">
                {form}
              </div>
            </div>
          )}
        </div>
        {right && !windowDraft && (
          <aside
            className="RightPane layout-RightPane"
            style={paneStyle(width)}
          >
            <Resize side="right" />
            <div className="shell-sidebar">
              {sidebarEmail && (
                <ContactPane
                  accountId={account.id}
                  email={sidebarEmail}
                  onIntent={contactIntent}
                />
              )}
            </div>
            {!zero && <Footer calendar={calendar} settings={settings} />}
          </aside>
        )}
      </div>
      {threadId && (
        <button
          className="shell-contact-toggle"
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
          <Footer calendar={calendar} settings={settings} />
        </div>
      )}
      {offline && <MessageBar color="slate">Offline</MessageBar>}
      {error && (
        <QueuedMessage type="error" duration={0} onClose={dismiss}>
          {error}
        </QueuedMessage>
      )}
    </main>
  )
}
