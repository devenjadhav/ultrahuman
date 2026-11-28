import { customLabelStyle, threadLabelClass } from '../threadLabel'
import { DraftHeaderText } from '../compose/DraftHeaderText'
import { mailText } from '../mailText'
import { moveLabels, moveNotice, spamNotice } from '../../commands/labels'
import { snoozeNotice } from '../../commands/snooze'
import { canRetryThreadAction } from '../../data/modifiers'
import { LoadFailure } from '../LoadFailure'
import { QueuedMessage, useTheme } from '@ultrahuman/ui'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ForwardedRef,
} from 'react'
import { ThreadActionDialog, type Panel } from './ThreadActionDialog'
import type { Label, Message, Modifier, Thread } from '@ultrahuman/core'
import {
  AccountContext,
  useAccounts,
  useDispatchModifier,
  useLabels,
  useMailbox,
  useRuntime,
  useThread,
} from '../../data/hooks'
import { closeThread, navigate } from '../../data/router'
import { bodyParts, hasUnsubscribe, nativeReader, resolveFiles } from './model'
import { hasEarlierUnsubscribe, scanReaderLinks, unsubscribeStatus } from './bodyParts'
import { LinkPreview } from './LinkPreview'
import { MessagePane } from './MessagePane'
import { ThreadBanners, ThreadSummary } from './Cards'
import { PaneBack, Tool } from './primitives'
import { AttachmentPreview } from './Attachments'
import { useReaderKeys } from './shortcuts'
import type {
  ComposeIntent,
  ComposeKind,
  ThreadPaneController,
  ThreadPaneProps,
  ThreadAction,
  Ticket,
  PreviewState,
} from './contracts'
import './thread-pane.css'

export const ThreadPane = forwardRef<ThreadPaneController, ThreadPaneProps>(
  (p, ref) =>
    p.isVisible === false ? null : (
      <AccountContext.Provider value={p.accountId}>
        <Connected
          key={JSON.stringify([p.accountId, p.threadId])}
          {...p}
          controllerRef={ref}
        />
      </AccountContext.Provider>
    ),
)
type ConnectedProps = ThreadPaneProps & {
  controllerRef: ForwardedRef<ThreadPaneController>
}
function Connected(p: ConnectedProps) {
  const [attempt, setAttempt] = useState(0)
  const pane = useRef<HTMLDivElement>(null)
  const { thread: t, error } = useThread(
    p.accountId,
    p.threadId,
    p.markRead,
    true,
    attempt,
  )
  const subject = useMemo(
    () => mailText(t?.subject ?? '', 'subject'),
    [t?.subject],
  )
  const mailbox = useMailbox(p.accountId)
  // useThread promotes a completed preload in its mount layout effect, before
  // paint. Once the pane has mounted, always render its normal loading/error UI.
  const skipInitialFallback = !pane.current && mailbox.hasPrefetchedThread(p.threadId)
  const seen = useRef(false)
  if (t?.messages?.length) seen.current = true
  return (
    <div className="ThreadPaneView isVisible" ref={pane} tabIndex={-1}>
      <PaneBack onBack={p.onBack ?? closeThread} />
      {t?.messages?.length ? (
        <Reader {...p} subject={subject} thread={t} messages={t.messages} />
      ) : !skipInitialFallback && (
        <section className="ThreadPane-container layout-ThreadPane">
          <div className="ThreadPane">
            <div className="ThreadPane-header-container">
              <header className="ThreadPane-header">
                <div className="ThreadPane-subject-label">
                  <span className="ThreadPane-subject">{subject}</span>
                </div>
              </header>
            </div>
            <div className="ThreadPane-messages">
              <div className="ThreadPane-table">
                {error && error.status !== 404 ? (
                  <LoadFailure
                    key={attempt}
                    message="Sorry! Failed to load conversation."
                    retry={() => {
                      pane.current?.focus({ preventScroll: true })
                      setAttempt((current) => current + 1)
                    }}
                  />
                ) : error || seen.current || t?.messages ? (
                  <p role="status">Conversation not found.</p>
                ) : (
                  <div
                    className="PlaceholderRender"
                    role="status"
                    aria-label="Loading conversation"
                  >
                    {/* PlaceholderRender, page.js 212388–212400. */}
                    {['65%', '100%', '90%', '3%'].map((width) => (
                      <div
                        key={width}
                        className="PlaceholderRender-line"
                        style={{ width }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
// Account settings apply the appearance to the document, including OS changes in auto mode.
function subscribeToColorMode(notify: () => void) {
  const observer = new MutationObserver(notify)
  observer.observe(document.body, { attributes: true, attributeFilter: ['data-origin-mode'] })
  return () => observer.disconnect()
}
function Reader(
  p: ConnectedProps & { thread: Thread; messages: Message[]; subject: string },
) {
  const { thread: t, subject } = p
  const [compose, setCompose] = useState<(ComposeIntent & { savedRow?: Message }) | null>(null)
  const messages = useMemo(() => {
    if (!compose) return p.messages
    const hasAnchor = p.messages.some((m) => m.id === compose.messageId)
    // Keep a resumed editor mounted if sync removes its row before send/discard settles.
    const rows = !hasAnchor && compose.savedRow ? [...p.messages, compose.savedRow] : p.messages
    if ((!hasAnchor && !compose.savedRow) || !p.inlineDraftId) return rows
    // The service projects linked drafts as local:<draft id> (server/model.ts draftMessage).
    return rows.filter((m) => m.id === compose.messageId || !m.isDraft || m.id !== 'local:' + p.inlineDraftId)
  }, [p.messages, p.inlineDraftId, compose])
  const runtime = useRuntime()
  const dispatch = useDispatchModifier()
  const labels = useLabels(p.accountId)
  const accounts = useAccounts()
  const account = accounts.find((a) => a.id === p.accountId)
  const own = useMemo(() => [
    account?.email,
    ...(account?.aliases.map((a) => a.email) ?? []),
  ].flatMap((s) => (s ? [s.toLowerCase()] : [])), [account?.email, account?.aliases])
  const group = useMemo(() => {
    let others = 0
    for (const person of t.participants) {
      if (!own.includes(person.email.toLowerCase())) others++
      if (others > 1) return true
    }
    return false
  }, [t.participants, own])
  const { theme } = useTheme()
  const mode = useSyncExternalStore(subscribeToColorMode, () => document.body.dataset.originMode)
  const dark = mode ? mode === 'dark' : theme === 'dark' || theme === 'carbon'
  const last = messages[messages.length - 1]!
  const trashMarker = (m: Message) =>
    m.labelIds.includes('TRASH') &&
    !t.isInTrash &&
    p.sourceList !== 'trash' &&
    !p.sourceList?.startsWith('search:')
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [newMessage, setNewMessage] = useState(false)
  const newest = useRef(last.id)
  const atBottom = useRef(true)
  const [focus, setFocus] = useState(
    () => messages.find((m) => m.isUnread && !trashMarker(m))?.id ?? last.id,
  )
  const active = messages.find((m) => m.id === focus) ?? last
  const [opened, setOpened] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(messages.map((m) => [m.id, m.isUnread || m.isDraft])),
  )
  const [details, setDetails] = useState<Record<string, boolean>>({})
  const [quotes, setQuotes] = useState<Record<string, boolean>>({})
  const [panel, setPanel] = useState<Panel>(null)
  const [preview, setPreview] = useState<PreviewState | null>(null)
  const summary =
    p.summary?.lastMessageId &&
    p.summary.lastMessageId !== last.id &&
    !p.summary.loading
      ? undefined
      : p.summary
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [hover, setHover] = useState('')
  const [notice, setNotice] = useState<{
    text: string
    ticket?: Ticket
  } | null>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => nativeReader()?.onHideLinkPreview?.(() => setHover('')), [])
  useEffect(() => {
    if (!notice) return
    void notice.ticket?.settled.then((ok) => {
      if (!ok) setNotice((current) => (current === notice ? null : current))
    })
    const timer = setTimeout(
      () => setNotice(null),
      Math.max(0, (notice.ticket?.expires ?? Date.now() + 5000) - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [notice])
  const [linkRevision, setLinkRevision] = useState(0)
  const mailbox = runtime.mailbox(p.accountId)
  const { source, pending } = useMemo(() => {
    let earlierMatch: boolean | undefined
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i]!
      const status = unsubscribeStatus(message, mailbox)
      if (status === undefined) {
        // An older match guarantees the button's position even if this body
        // contains a newer target. Otherwise determine availability before paint.
        earlierMatch ??= hasEarlierUnsubscribe(messages, i, mailbox)
        if (earlierMatch) return { pending: message }
        if (hasUnsubscribe(message, mailbox)) return { source: message }
      }
      if (status) return { source: message }
    }
    return {}
  }, [messages, mailbox, linkRevision])
  const confirming = panel === 'unsubscribe'
  const confirmationSource = useMemo(() => {
    if (!confirming || !pending) return source
    // A shortcut or click can arrive before the worker replies.
    return [...messages].reverse().find(message => hasUnsubscribe(message, mailbox))
  }, [confirming, pending, source, messages, mailbox])
  useEffect(() => {
    if (!pending) return
    const controller = new AbortController()
    scanReaderLinks(pending, controller.signal, () => setLinkRevision(value => value + 1))
    return () => controller.abort()
  }, [pending])
  const expanded = (m: Message) =>
    m.id === last.id ||
    m.isDraft ||
    compose?.messageId === m.id ||
    (opened[m.id] ?? m.isUnread)
  const firstExpanded = messages.findIndex(m =>
    expanded(m) && (!trashMarker(m) || revealed[m.id]) &&
    (!savedDraftId(m) || compose?.messageId === m.id || m.id === active.id),
  )
  // SWITCH_THREAD leaves four collapsed rows above the first expanded message.
  // page.js 325348, 325634–325650, 325678–325682: each row is 11 × 4px.
  const collapsedOffset = Math.max(0, firstExpanded - 4) * 44
  const entryOffset = useRef(collapsedOffset)
  const initialScrollClass = entryOffset.current ? ' isScrolled' : ''
  useLayoutEffect(() => {
    const pane = scroll.current
    const offset = entryOffset.current
    if (!pane || !offset) return
    // The first size notification runs after layout and before paint. Setting
    // scrollTop here avoids forcing layout during the React commit.
    const observer = new ResizeObserver(() => {
      observer.disconnect()
      if (pane.scrollTop === 0) pane.scrollTop = offset
    })
    observer.observe(pane)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (newest.current === last.id) return
    newest.current = last.id
    if (atBottom.current && scroll.current)
      scroll.current.scrollTop = scroll.current.scrollHeight
    else setNewMessage(true)
  }, [last.id])
  useEffect(() => {
    setOpened((old) => {
      const additions = messages.filter((m) => !(m.id in old))
      return additions.length
        ? {
            ...old,
            ...Object.fromEntries(
              additions.map((m) => [m.id, m.isUnread || m.isDraft]),
            ),
          }
        : old
    })
  }, [messages])
  function position(m: Message) {
    setFocus(m.id)
    const item = Array.from(
      scroll.current?.querySelectorAll<HTMLElement>('[data-message-id]') ?? [],
    ).find((el) => el.dataset.messageId === m.id)
    item?.scrollIntoView?.({ block: 'nearest' })
  }
  function open(m: Message, value: boolean) {
    if (value && trashMarker(m)) setRevealed((s) => ({ ...s, [m.id]: true }))
    if (
      !value &&
      (m.id === last.id || m.isDraft || compose?.messageId === m.id)
    )
      return
    setOpened((old) => ({ ...old, [m.id]: value }))
    if (!value) setQuotes((old) => ({ ...old, [m.id]: false }))
  }
  function toggleQuote(m: Message) {
    if (!bodyParts(m, runtime.mailbox(m.accountId)).quoted) return
    open(m, true)
    setQuotes((old) => ({ ...old, [m.id]: !old[m.id] }))
  }
  function savedDraftId(m: Message) {
    return p.renderInlineCompose && m.isDraft && m.id.startsWith('local:') ? m.id.slice(6) : undefined
  }
  function respond(kind: ComposeKind, id = active.id) {
    const m = messages.find((m) => m.id === id)
    if (!m) return
    position(m)
    const draftId = savedDraftId(m)
    const intent = { kind, threadId: t.id, messageId: id, draftId }
    open(m, true)
    setCompose(draftId ? { ...intent, savedRow: m } : intent)
    p.onComposeIntent?.(intent)
  }
  const muteLabelName = '[Superhuman]/Muted'
  const mutedLabel = labels.find(
    (l) => l.name === muteLabelName && !l.id.startsWith('pending:'),
  )
  const muted = !!mutedLabel && t.labelIds.includes(mutedLabel.id)
  const pendingMute = useRef(false)
  async function toggleMute() {
    if (account?.provider === 'outlook' || pendingMute.current) return
    const apply = (id: string) =>
      modify(
        'mute',
        muted ? [] : [id],
        muted ? [id] : ['INBOX'],
        muted ? 'Unmuted.' : 'Muted.',
      )
    if (mutedLabel) return apply(mutedLabel.id)
    pendingMute.current = true
    try {
      await runtime.modifiers.createLabelAndApply(p.accountId, muteLabelName, apply)
    } finally {
      pendingMute.current = false
    }
  }
  function moveTo(label: Label) {
    submit(
      'move',
      { ...target, type: 'modifyLabels', ...moveLabels(p.sourceList, label.id) },
      moveNotice(p.sourceList, label.id, label.name, account?.provider === 'outlook'),
    )
  }
  const target = { accountId: t.accountId, threadIds: [t.id] }
  function submit(
    action: ThreadAction,
    modifier: Modifier,
    text: string,
    isRetry = false,
  ) {
    if (mounted.current) setPanel(null)
    const retry =
      canRetryThreadAction(modifier)
        ? () => submit(action, modifier, text, true)
        : undefined
    const ticket = dispatch(modifier, retry)
    if (action === 'remind') {
      if (p.onUndoTicket) p.onUndoTicket(ticket, text)
      else if (mounted.current) setNotice({ ticket, text })
      void ticket.submitted.then((id) => {
        if (id && mounted.current) p.onThreadActionCompleted?.(action, ticket, text)
      })
      return
    }
    void ticket.submitted.then((id) => {
      if (!mounted.current) {
        if ((isRetry || action === 'mute') && id) p.onUndoTicket?.(ticket, text)
        return
      }
      if (!id && (retry || modifier.type === 'star')) return
      setNotice({
        text: id ? text : 'Unable to complete action.',
        ticket: id ? ticket : undefined,
      })
      if (id) p.onThreadActionCompleted?.(action, ticket, text)
    })
  }
  function modify(
    action: ThreadAction,
    add: string[],
    remove: string[],
    text: string,
  ) {
    submit(action, { ...target, type: 'modifyLabels', add, remove }, text)
  }
  function setDate(
    kind: 'remind' | 'snooze',
    at: number | null,
    ifNoReply: boolean,
  ) {
    if (kind === 'remind')
      submit(
        'remind',
        { ...target, type: 'remind', at, onlyIfNoReply: ifNoReply },
        snoozeNotice(at, ifNoReply),
      )
    else
      submit(
        'snooze',
        { ...target, type: 'snooze', until: at, onlyIfNoReply: ifNoReply },
        snoozeNotice(at, ifNoReply),
      )
  }
  const c: ThreadPaneController = {
    messageId: active.id,
    nextMessage: () =>
      position(
        messages[Math.min(messages.indexOf(active) + 1, messages.length - 1)]!,
      ),
    prevMessage: () =>
      position(messages[Math.max(messages.indexOf(active) - 1, 0)]!),
    firstMessage: () => position(messages[0]!),
    lastMessage: () => {
      setNewMessage(false)
      position(last)
    },
    scrollStep: (direction) => {
      const el = scroll.current
      const card = Array.from(
        el?.querySelectorAll<HTMLElement>('[data-message-id]') ?? [],
      ).find((n) => n.dataset.messageId === active.id)
      if (!el || !card) return
      const rect = card.getBoundingClientRect(),
        bounds = el.getBoundingClientRect()
      if (
        (direction > 0 && rect.bottom > bounds.bottom) ||
        (direction < 0 && rect.top < bounds.top)
      )
        el.scrollTop += direction * 40
      else if (direction > 0) c.nextMessage()
      else c.prevMessage()
    },
    scrollPage: (direction) => {
      if (scroll.current)
        scroll.current.scrollTop +=
          direction * scroll.current.clientHeight * 0.9
    },
    scrollAcross: (direction) => {
      if (scroll.current) scroll.current.scrollLeft += direction * 80
    },
    expand: () => savedDraftId(active) ? respond('reply') : open(active, true),
    collapse: () => open(active, false),
    toggleExpansion: () => {
      if (savedDraftId(active)) return respond('reply')
      if (!expanded(active)) open(active, true)
      else if (
        bodyParts(active, runtime.mailbox(active.accountId)).quoted &&
        (!quotes[active.id] || active === last || active.isDraft)
      )
        toggleQuote(active)
      else open(active, false)
    },
    toggleAll: () => {
      const value = messages.some((m) => !expanded(m))
      setOpened(Object.fromEntries(messages.map((m) => [m.id, value])))
      if (!value) setQuotes({})
    },
    toggleDetails: () => {
      open(active, true)
      setDetails((s) => ({ ...s, [active.id]: !s[active.id] }))
    },
    toggleQuoted: () => toggleQuote(active),
    back: () => {
      if (summaryOpen) {
        setSummaryOpen(false)
        return
      }
      if (expanded(active) && active !== last && !active.isDraft && !compose)
        open(active, false)
      else (p.onBack ?? closeThread)()
    },
    enter: () => {
      if (expanded(active)) respond('replyAll')
      else open(active, true)
    },
    reply: (id) => respond('reply', id),
    replyAll: (id) => respond('replyAll', id),
    forward: (id) => respond('forward', id),
    dismissCompose: () => setCompose(null),
    openLinksAndAttachments: () => setPanel('open'),
    openAttachment: (index = 0) => {
      const files = resolveFiles(active, runtime.api.base)
      if (files[index]) setPreview({ files, index })
    },
    archive: () => modify('archive', [], ['INBOX'], 'Marked as Done.'),
    unarchive: () => modify('unarchive', ['INBOX'], [], 'Marked not Done.'),
    trash: () =>
      submit(
        'trash',
        { ...target, type: t.isInTrash ? 'untrash' : 'trash' },
        t.isInTrash ? 'Moved to Inbox.' : 'Moved to Trash.',
      ),
    read: () =>
      submit(
        'read',
        { ...target, type: 'markRead', read: !!t.unreadCount },
        t.unreadCount ? 'Marked read.' : 'Marked unread.',
      ),
    star: () =>
      submit(
        'star',
        { ...target, type: 'star', starred: !t.isStarred },
        t.isStarred ? 'Star removed.' : 'Starred.',
      ),
    mute: () => void toggleMute(),
    spam: () =>
      modify(
        'spam',
        t.isInSpam ? ['INBOX'] : ['SPAM'],
        t.isInSpam ? ['SPAM'] : ['INBOX', 'TRASH'],
        spamNotice(t.isInSpam, account?.provider === 'outlook'),
      ),
    unsubscribe: () => setPanel('unsubscribe'),
    snooze: () => setPanel('snooze'),
    remind: () => setPanel('remind'),
    labels: () => setPanel('label'),
    move: () => setPanel('move'),
    print: () => {
      const api = nativeReader()
      if (api?.print) api.print()
      else if (api?.onPrint) api.onPrint()
      else window.print()
    },
    summarize: () => {
      if (summary?.headline) setSummaryOpen(!summaryOpen)
      else if (!summary?.loading && p.onSummarize) {
        setSummaryOpen(true)
        p.onSummarize()
      }
    },
  }
  useImperativeHandle(p.controllerRef, () => c)
  const standaloneReader = !!p.standaloneKeys && !panel && !preview
  useReaderKeys(
    standaloneReader,
    c,
    p.onNavigateThread,
    (kind) =>
      p.onPopOutCompose?.({ kind, threadId: t.id, messageId: active.id }),
  )
  const today = new Date(Date.now()).setHours(0, 0, 0, 0)
  // Spec 04 §4.3: one expanded date format for all headers in the browser’s current zone.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const exactDate = useMemo(() => new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short',
  }), [timeZone])
  return (
    <>
      <section
        className={'ThreadPane-container layout-ThreadPane' +
          (standaloneReader && !compose ? ' Focus-THREAD_MESSAGES' : '')}
      >
        <div className="ThreadPane">
          <div className="ThreadPane-header-container">
            <header ref={header} className={'ThreadPane-header' + initialScrollClass}>
              <div className="ThreadPane-subject-label">
                <div className="ThreadActions">
                  <Tool
                    label={t.isInInbox ? 'Mark Done' : 'Mark not Done'}
                    keys={t.isInInbox ? 'E' : '⇧ E'}
                    icon="Check"
                    onClick={t.isInInbox ? c.archive : c.unarchive}
                  />
                  <Tool
                    label="Remind Me"
                    keys="H"
                    icon="ClockSnooze"
                    onClick={c.remind}
                  />
                  <Tool
                    label="Thread actions"
                    icon="DotsThreeHorizontal"
                    onClick={() => setPanel('menu')}
                  />
                  {p.onNavigateThread && (
                    <>
                      <Tool
                        label="Previous thread"
                        keys="K"
                        icon="CaretSmallUp"
                        onClick={() => p.onNavigateThread?.(-1)}
                      />
                      <Tool
                        label="Next thread"
                        keys="J"
                        icon="CaretSmallDown"
                        onClick={() => p.onNavigateThread?.(1)}
                      />
                    </>
                  )}
                </div>
                <span className="ThreadStatus">
                  {t.isStarred ? '★' : ''}
                  {t.unreadCount ? '•' : ''}
                </span>
                <span
                  className={
                    'ThreadPane-subject' +
                    (subject.length > 140
                      ? ' veryLong'
                      : subject.length > 96
                        ? ' long'
                        : '')
                  }
                  title={t.participants
                    .map((a) => a.name || a.email)
                    .join(', ')}
                >
                  {subject || '-'}
                </span>
                <span
                  className="ThreadPane-header-labels"
                  onKeyDown={(event) => {
                    // Let the focused label button handle native activation.
                    if ((event.key === 'Enter' || event.key === ' ') &&
                        !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey)
                      event.stopPropagation()
                  }}
                >
                  {labels
                    .filter(
                      (l) =>
                        l.type === 'user' &&
                        t.labelIds.includes(l.id) &&
                        l.labelListVisibility !== 'labelHide',
                    )
                    .map((l) => (
                      <button
                        className={threadLabelClass(l)}
                        title={l.name}
                        style={customLabelStyle(l.color) as CSSProperties}
                        key={l.id}
                        onClick={() =>
                          p.onOpenLabel
                            ? p.onOpenLabel(l.id)
                            : navigate({
                                kind: 'list',
                                accountIndex: Math.max(
                                  0,
                                  accounts.findIndex(
                                    (a) => a.id === p.accountId,
                                  ),
                                ),
                                listId: `label:${l.id}`,
                              })
                        }
                      >
                        {l.id === mutedLabel?.id ? 'Muted' : l.name}
                      </button>
                    ))}
                </span>
              </div>
              {(source || pending) && !summaryOpen ? (
                <button
                  className="ThreadPane-header-status"
                  onClick={c.unsubscribe}
                >
                  Unsubscribe
                </button>
              ) : (
                (summary || p.onSummarize) && (
                  <ThreadSummary
                    summary={summary}
                    expanded={summaryOpen}
                    toggle={c.summarize}
                  />
                )
              )}
            </header>
            <div className="ThreadPane-gradient" aria-hidden="true" />
          </div>
          <div
            className={'ThreadPane-messages' + initialScrollClass}
            ref={scroll}
            onScroll={(e) => {
              const el = e.currentTarget
              atBottom.current =
                el.scrollTop + el.clientHeight >= el.scrollHeight - 28
              if (newMessage) setNewMessage(false)
              header.current?.classList.toggle('isScrolled', el.scrollTop > 0)
              el.classList.toggle('isScrolled', el.scrollTop > 0)
              el.classList.toggle('isScrolledFromLeft', el.scrollLeft > 0)
              el.classList.toggle(
                'isScrolledFromRight',
                el.scrollLeft + el.clientWidth < el.scrollWidth,
              )
            }}
          >
            <div
              className={
                'ThreadPane-messages-content' +
                (summaryOpen ? ' isSummaryExpanded' : '')
              }
              style={collapsedOffset ? {
                minHeight: summaryOpen
                  ? `max(100vh, calc(100% + ${collapsedOffset}px))`
                  : `calc(100% + ${collapsedOffset}px)`,
              } : undefined}
            >
              <div className="ThreadPane-table">
                <ThreadBanners thread={t} />
                {messages.map((m) =>
                  savedDraftId(m) ? (
                    <div key={m.id} data-message-id={m.id}>
                      {(compose?.messageId !== m.id ||
                        (p.inlineDraftId !== compose.draftId && p.messages.includes(m))) && (
                        <button
                          className={'MessagePane-collapsed' + (active.id === m.id ? ' isFocus' : '')}
                          onFocus={() => setFocus(m.id)}
                          onClick={() => respond('reply', m.id)}
                        >
                          <span className="MessagePane-focus-corners" />
                          <span className="MessagePane-from">
                            <DraftHeaderText {...m} shared={t.meta.draftShares?.some((s) => s.draftId === savedDraftId(m) && s.status === 'team-shared')} />
                          </span>
                        </button>
                      )}
                      {compose?.messageId === m.id && p.renderInlineCompose?.(compose)}
                    </div>
                  ) : trashMarker(m) && !revealed[m.id] ? (
                    <div
                      key={m.id}
                      className="ThreadShareMarker"
                      data-message-id={m.id}
                    >
                      This message was moved to Trash.{' '}
                      <button
                        onClick={() => {
                          open(m, true)
                          position(m)
                        }}
                      >
                        Show message.
                      </button>
                    </div>
                  ) : (
                    <MessagePane
                      key={m.id}
                      thread={t}
                      message={m}
                      today={today}
                      exactDate={exactDate}
                      own={own}
                      group={group}
                      expanded={expanded(m)}
                      focused={active.id === m.id}
                      dark={dark}
                      focus={() => setFocus(m.id)}
                      toggle={() => {
                        setFocus(m.id)
                        open(m, !expanded(m))
                      }}
                      details={!!details[m.id]}
                      toggleDetails={() =>
                        setDetails((s) => ({ ...s, [m.id]: !s[m.id] }))
                      }
                      quoted={!!quotes[m.id]}
                      toggleQuoted={() => toggleQuote(m)}
                      compose={(kind) => respond(kind, m.id)}
                      status={p.messageStatus?.(m)}
                      star={() =>
                        submit(
                          'star',
                          {
                            accountId: t.accountId,
                            type: 'modifyMessageLabels',
                            messageIds: [m.id],
                            add: m.isStarred ? [] : ['STARRED'],
                            remove: m.isStarred ? ['STARRED'] : [],
                          },
                          m.isStarred ? 'Star removed.' : 'Starred.',
                        )
                      }
                      renderCalendarInvite={p.renderCalendarInvite}
                      invite={p.invites?.[m.id]}
                      onRespond={
                        p.onRsvp ? (r) => p.onRsvp?.(m.id, r) : undefined
                      }
                      onPreview={setPreview}
                      onLinkHover={setHover}
                      inlineHidden={p.inlineComposeHidden}
                      inline={
                        compose?.messageId === m.id &&
                        p.renderInlineCompose?.(compose)
                      }
                    />
                  ),
                )}
                {p.renderNudge}
              </div>
            </div>
          </div>
        </div>
      </section>
      {newMessage && (
        <button className="ShowNewMessages" onClick={c.lastMessage}>
          Show New Messages
        </button>
      )}
      <LinkPreview href={hover} />
      {notice && (
        <QueuedMessage
          duration={0}
          onClose={() => setNotice(null)}
          onUndo={
            notice.ticket?.canUndo
              ? () => void notice.ticket?.undo()
              : undefined
          }
        >
          {notice.text}
        </QueuedMessage>
      )}
      {preview && (
        <AttachmentPreview
          {...preview}
          setIndex={(index) => setPreview({ ...preview, index })}
          close={() => setPreview(null)}
        />
      )}
      {panel && (
        <ThreadActionDialog
          key={panel}
          panel={panel}
          thread={t}
          active={active}
          base={runtime.api.base}
          controller={c}
          source={confirmationSource}
          labels={labels}
          canMute={account?.provider !== 'outlook'}
          muted={muted}
          close={() => setPanel(null)}
          moveTo={moveTo}
          setDate={setDate}
          toggleLabel={(id, has) =>
            modify('label', has ? [] : [id], has ? [id] : [], 'Labels updated.')
          }
          confirmUnsubscribe={(message) =>
            submit(
              'unsubscribe',
              {
                type: 'unsubscribe',
                accountId: t.accountId,
                threadId: t.id,
                messageId: message.id,
              },
              'Unsubscribe requested.',
            )
          }
        />
      )}
    </>
  )
}
