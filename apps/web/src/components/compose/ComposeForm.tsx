import { ShareDraftDialog } from './ShareDraftDialog'
import { useDraftSharing } from './useDraftSharing'
import { DraftHeaderText } from './DraftHeaderText'
import { HintTooltip, Key, QueuedMessage } from '@ultrahuman/ui'
import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useImperativeHandle,
  useLayoutEffect,
  type Ref,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import type { Mailbox } from '../../data/store'
import type {
  Account,
  Draft,
  Message,
  Modifier,
  Snippet,
} from '@ultrahuman/core'
import { formatSnoozeBadge } from '@ultrahuman/core/dates'
import { htmlToText } from '@ultrahuman/mail-render'
import {
  AccountContext,
  useAccounts,
  useCatalog,
  useRuntime,
  detachReplySubject,
  useDraft,
  useMailbox,
} from '../../data/hooks'
import { LoadFailure } from '../LoadFailure'
import { HintButton } from './HintButton'
import { Alert } from '@ultrahuman/ui'
import {
  BodyEditor,
  type BodyApi,
  type BodySelection,
  keyLabel,
} from './BodyEditor'
import { DatePalette, type DateMode } from './DatePalette'
import { From } from './From'
import { RecipientList } from './RecipientList'
import {
  createDraft,
  typographicSubject,
  expandHeader,
  expandVariables,
  fields,
  matchingSnippets,
  replaceSignature,
  inlineTrigger,
  snippetQuery,
  splitQuote,
  type Signatures,
} from './model'
import {
  IconCalendar,
  IconLegacyRoundedCalendar,
  IconLegacySnippet,
  IconLegacyPaperclip,
  IconLegacyDiscard,
  IconSparkleGlyph,
  IconPaperclip,
  IconLegacyDownChevronRounded,
  IconClose,
  IconPopIn,
  IconPopOut,
  IconSnippets,
  IconTrash,
} from '@ultrahuman/ui/icons'
import { uploadAttachment, attachmentPreview, filterFiles } from './attachments'
import { senderFor } from './send'
import { validate, type AlertInfo } from './validation'
import './compose.css'

export interface ComposeCommands {
  leave(onClosed?: () => void): void
  focusBody(): void
  insertEmoji(): void
  insertImage(): void
  includeOriginalAttachments(): void
  undoSend(): void
  insertSnippet(): void
  attach(): void
  send(): void
  sendLater(): void
  toggleShare(): void
  remindMe(): void
  pop(): void
  discard(): void
}
export interface ComposeFormProps {
  commands?: Ref<ComposeCommands>
  popoutMount?: HTMLElement | null
  onDraftIdChange?: (draftId: string) => void
  draftId: string
  kind: Draft['kind']
  message?: Message
  poppedOut?: boolean
  initiallyPoppedOut?: boolean
  onShareAvailability?: () => void
  onRequestSearch?: () => void
  onFocusMain?: () => void
  onPopChange?: (popped: boolean) => void
  onDiscardPending?: (id: string | null) => void
  onClose?: (reason: 'saved' | 'discarded' | 'sent') => void
  signatures?: Signatures
  includeSignatureOnReplies?: boolean
  autoFocus?: boolean
  snippets?: Snippet[]
  previewAttachments?: boolean
}
type LocalDraft = Draft & {
  reminderAt?: number | null
  reminderIfNoReply?: boolean
  abortOnReply?: boolean
}
type Dialog = AlertInfo & { action?: string; confirm?: () => void }
type View = {
  header: { expanded: boolean; details: boolean }
  popped: boolean
  quote: boolean
  caret?: BodySelection
}
const views = new WeakMap<Mailbox, Map<string, View>>()
let popouts = 0
const lastSchedules = new Map<string, { label: string; date: number }>()
export function ComposeForm(props: ComposeFormProps) {
  const accountId = useContext(AccountContext),
    account = useAccounts().find((a) => a.id === accountId)
  return account ? (
    <DraftSession
      {...props}
      key={accountId + '/' + props.draftId}
      account={account}
    />
  ) : null
}
function DraftSession(p: ComposeFormProps & { account: Account }) {
  const [detached, setDetached] = useState<string | null>(null)
  return (
    <DraftController
      {...p}
      key={detached ?? p.draftId}
      draftId={detached ?? p.draftId}
      kind={detached ? 'new' : p.kind}
      initiallyPoppedOut={detached ? true : p.initiallyPoppedOut}
      focusSubject={!!detached}
      onDetach={(id) => {
        setDetached(id)
        p.onDraftIdChange?.(id)
        p.onPopChange?.(true)
      }}
    />
  )
}
type DraftControllerProps = ComposeFormProps & {
  account: Account
  focusSubject: boolean
  onDetach: (id: string) => void
}

function DraftController(props: DraftControllerProps) {
  const session = useDraft(props.draftId)
  const catalog = useCatalog(props.account.id)
  if (session.status === 'error')
    return (
      <LoadFailure
        message="Sorry! Something went wrong."
        retry={session.retry}
      />
    )
  if (session.status === 'loading') return null
  return (
    <DraftEditor
      {...props}
      snippets={props.snippets ?? catalog.snippets}
      session={session}
    />
  )
}

function DraftEditor(
  p: DraftControllerProps & {
    session: ReturnType<typeof useDraft>
    snippets: Snippet[]
  },
) {
  const { account, draftId, message } = p,
    box = useMailbox(),
    { modifiers } = useRuntime(),
    dispatch = modifiers.dispatchModifier
  const { draft: stored, save, flush } = p.session
  const seed = useMemo(
    () =>
      createDraft(
        draftId,
        p.kind,
        account,
        message,
        p.includeSignatureOnReplies === false && p.kind !== 'new'
          ? {
              [account.aliases.find((a) => a.isDefault)?.email ??
              account.email]: '',
            }
          : p.signatures,
      ),
    [
      draftId,
      p.kind,
      account,
      message,
      p.signatures,
      p.includeSignatureOnReplies,
    ],
  )
  const current = useRef<LocalDraft>(stored ?? seed)
  const send = useMemo(() => senderFor(box, draftId), [box, draftId])
  const phase = useSyncExternalStore(send.subscribe, send.snapshot)
  const busy = ['saving', 'waiting', 'sending', 'undoing'].includes(phase)
  const [closing, setClosing] = useState(false)
  if (stored) current.current = stored
  else if (!closing && !busy && phase === 'editing') current.current = seed
  const draft = current.current
  const snapshots = useMemo(() => {
    let map = views.get(box)
    if (!map) {
      map = new Map()
      views.set(box, map)
    }
    return map
  }, [box])
  const previous = snapshots.get(draftId)
  const caret = useRef<BodySelection | undefined>(previous?.caret)
  const [header, setHeader] = useState(
      previous?.header ?? { expanded: p.kind === 'new', details: false },
    ),
    [localPop, setPop] = useState(
      p.poppedOut ?? previous?.popped ?? !!p.initiallyPoppedOut,
    )
  const popped = p.poppedOut ?? localPop
  const [closed, setClosed] = useState(false),
    [dialog, setDialog] = useState<Dialog | null>(null),
    [date, setDate] = useState<DateMode | null>(null)
  const hinted = useRef(new Set<string>())
  const [hint, setHint] = useState<{ keys: string; text: string } | null>(null)
  const [toast, setToast] = useState(''),
    [ai, setAI] = useState(false),
    [showQuote, setShowQuote] = useState(previous?.quote ?? false)
  const [shareDialog, setShareDialog] = useState(false)
  const sharing = useDraftSharing(account, draft, async () => {
    if (!box.state.drafts[draftId]) save(current.current)
    const submission = flush()
    return !submission || !!await submission
  }, () => setDialog({
    title: 'Conversation is already shared',
    text: 'Sorry! This conversation is already shared by a teammate.',
  }))
  function closeShareDialog() {
    setShareDialog(false)
    body.current?.focus()
  }
  function toggleShare() {
    if (busy || closing || sharing.pending || shareDialog || dialog) return
    if (!sharing.shared) setShareDialog(true)
    else if (sharing.draftOnly) setDialog({
      title: 'Stop sharing this draft & conversation?',
      text: 'Added participants will lose access to the shared draft and any comments. Future messages will not be shared.',
      action: 'Stop sharing',
      confirm: () => void sharing.write(),
    })
    else void sharing.write()
  }
  const [emoji, setEmoji] = useState(false),
    [dictionary, setDictionary] = useState<Record<string, string[]>>({})
  useEffect(() => {
    if (emoji && !Object.keys(dictionary).length) {
      let active = true
      void import('emojilib').then((m) => {
        if (active) setDictionary(m.default)
      })
      return () => {
        active = false
      }
    }
  }, [emoji, dictionary])
  const [query, setQuery] = useState<string | null>(null),
    [snippetField, setSnippetField] = useState<'body' | 'subject'>('body'),
    [snippetIndex, setSnippetIndex] = useState(0)
  const [drag, setDrag] = useState(false),
    [reading, setReading] = useState<
      Record<string, { name: string; percent: number }>
    >({})
  const readers = useRef(new Set<AbortController>())
  useEffect(
    () => () => {
      for (const r of readers.current) r.abort()
    },
    [],
  )
  const root = useRef<HTMLDivElement>(null),
    body = useRef<BodyApi>(null),
    picker = useRef<HTMLInputElement>(null),
    subjectInput = useRef<HTMLInputElement>(null)
  const beforeReplacement = useRef<{
    value: string
    end: number
    caret: number
  } | null>(null)
  const images = useRef<HTMLInputElement>(null)
  useImperativeHandle(p.commands, () => ({
    insertEmoji: () => {
      setEmoji(true)
      setQuery('')
      setSnippetIndex(0)
      setSnippetField('body')
      body.current?.focus()
    },
    leave: (onClosed) => {
      if (!busy && !closing) void escape(onClosed)
    },
    focusBody: () => body.current?.focus(),
    insertImage: () => images.current?.click(),
    includeOriginalAttachments: () => {
      if (!message || busy) return
      const attachments = current.current.attachments
      const extra = message.attachments.filter(
        (a) =>
          !a.isInline &&
          !attachments.some(
            (b) => b.id === a.id && b.messageId === a.messageId,
          ),
      )
      if (extra.length) {
        patch({ attachments: [...attachments, ...extra] })
        void flush()
      }
    },
    undoSend: () => {
      void send.undo()
    },
    toggleShare,
    insertSnippet: openSnippets,
    attach: () => picker.current?.click(),
    send: () => submit(),
    sendLater: () => setDate('schedule'),
    remindMe: () => setDate('reminder'),
    pop: () => {
      void togglePop()
    },
    discard: confirmDiscard,
  }))
  const split = useMemo(() => splitQuote(draft.bodyHtml), [draft.bodyHtml])
  const quoteHidden = !showQuote && !!split.quote
  const aliases = [
    { email: account.email, name: account.displayName },
    ...account.aliases.filter((a) => a.email !== account.email),
  ]
  const snippets = matchingSnippets(p.snippets, query ?? '')
  const emojis = emoji
    ? Object.entries(dictionary)
        .filter(([, words]) =>
          words.some((w) => w.includes(query?.toLowerCase() ?? '')),
        )
        .slice(0, popped ? 5 : 8)
    : []
  function trigger(
    found: ReturnType<typeof inlineTrigger>,
    field: 'body' | 'subject',
  ) {
    setSnippetField(field)
    setQuery(found?.query ?? null)
    setEmoji(found?.emoji ?? false)
    setSnippetIndex(0)
  }
  function insertEmoji(symbol: string) {
    if (snippetField === 'subject') {
      const input = subjectInput.current!,
        end = input.selectionStart ?? draft.subject.length,
        found = inlineTrigger(draft.subject.slice(0, end))
      patch({
        subject:
          draft.subject.slice(0, end - (found ? found.query.length + 1 : 0)) +
          symbol +
          draft.subject.slice(end),
      })
      input.focus()
    } else body.current?.insert(symbol, true)
    setQuery(null)
    setEmoji(false)
  }
  async function flushForClose() {
    const submission = flush()
    if (!submission) return true
    const id = await submission
    const job = id ? box.state.queue[id] : undefined
    return (
      job?.modifier.type === 'saveDraft' &&
      job.modifier.draft === box.state.drafts[draftId] &&
      job.status !== 'failed'
    )
  }
  const discardNotice = useRef<string | undefined>(undefined)
  function clearDiscardNotice() {
    if (discardNotice.current) box.dismissError(discardNotice.current)
    discardNotice.current = undefined
  }
  useEffect(() => clearDiscardNotice, [box])
  function patch(changes: Partial<LocalDraft>) {
    clearDiscardNotice()
    const next = { ...current.current, ...changes }
    current.current = next
    save(next)
  }
  useEffect(() => {
    if (!closed)
      snapshots.set(draftId, {
        header,
        popped,
        quote: showQuote,
        caret: caret.current,
      })
  }, [header, popped, showQuote, closed, snapshots, draftId])
  useEffect(
    () =>
      box.store.subscribe((next, prev) => {
        if (
          next.error &&
          next.error !== prev.error &&
          !busy &&
          next.drafts[draftId]
        )
          setToast(next.error)
      }),
    [box, busy, draftId],
  )
  function finish(reason: 'saved' | 'discarded' | 'sent', onClosed?: () => void) {
    setClosed(true)
    snapshots.delete(draftId)
    if (onClosed) onClosed()
    else p.onClose?.(reason)
  }
  useEffect(() => {
    if (phase === 'sent' && !closed) finish('sent')
    if (phase === 'failed') setDialog({ title: 'Sorry!', text: send.error })
    if (phase === 'undone')
      setToast(draft.scheduledSendAt ? 'Scheduling undone.' : 'Sending undone.')
  }, [phase])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4500)
    return () => clearTimeout(t)
  }, [toast])
  useLayoutEffect(() => {
    if (!popped || closed) return
    popouts++
    document.documentElement.classList.add('hasPoppedOutDraft')
    return () => {
      if (--popouts === 0)
        document.documentElement.classList.remove('hasPoppedOutDraft')
    }
  }, [popped, closed])
  useEffect(() => {
    const at = draft.scheduledSendAt
    if (!at || busy || closed) return
    let timer: ReturnType<typeof setTimeout>
    function tick() {
      const delay = at! - Date.now()
      if (delay > 0) timer = setTimeout(tick, Math.min(delay, 2147483647))
      else {
        patch({ scheduledSendAt: null })
        setToast('Selected time has passed. Please pick a new time to send.')
      }
    }
    tick()
    return () => clearTimeout(timer)
  }, [draft.scheduledSendAt, busy, closed])
  useEffect(() => {
    if (p.autoFocus !== false && p.kind === 'new')
      root.current
        ?.querySelector<HTMLInputElement>(
          p.focusSubject ? '[data-field="subject"]' : '[data-field="to"]',
        )
        ?.focus()
  }, [])
  function focusField(field: string) {
    setHeader({ expanded: true, details: true })
    if (field === 'subject' && draft.kind !== 'new') {
      void detachSubject()
      return
    }
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>('[data-field="' + field + '"]')
        ?.focus(),
    )
  }
  const detaching = useRef(false)
  function detachSubject() {
    if (detaching.current || readers.current.size || root.current?.closest('[hidden]')) return
    detaching.current = true
    const clone: LocalDraft = {
      ...(box.state.drafts[draftId] ?? current.current),
      id: crypto.randomUUID(),
      kind: 'new',
      threadId: undefined,
      inReplyToMessageId: undefined,
      providerDraftId: undefined,
      updatedAt: Date.now(),
    }
    void detachReplySubject(box, modifiers, draftId, clone, (message, retry) => {
      box.reportRetryableError(message, () => {
        document.getElementById('compose-form-' + clone.id)
          ?.querySelector<HTMLInputElement>('[data-field="subject"]')
          ?.focus()
        void retry()
      }, 'Try Again')
    })
    p.onDetach(clone.id)
  }
  async function togglePop(search = false) {
    caret.current = body.current?.selection()
    if (!stored) patch({})
    if (!(await flushForClose())) return
    setPop(!popped)
    p.onPopChange?.(!popped)
    requestAnimationFrame(() =>
      search ? p.onRequestSearch?.() : body.current?.focus(),
    )
  }
  const restoreDiscardFocus = useRef(false)
  useLayoutEffect(() => {
    if (!closing && restoreDiscardFocus.current) {
      restoreDiscardFocus.current = false
      body.current?.focus()
    }
  }, [closing])
  useEffect(() => () => p.onDiscardPending?.(null), [p.onDiscardPending])
  async function discard(onClosed?: () => void) {
    clearDiscardNotice()
    if (root.current) p.onDiscardPending?.(draftId)
    setClosing(true)
    if (!(await p.session.flushForDiscard())) {
      restoreDiscardFocus.current = true
      p.onDiscardPending?.(null)
      setClosing(false)
      return
    }
    const original = box.state.drafts[draftId]
    const discarded = await modifiers.discardEditorDraft(account.id, draftId, (message) => {
      discardNotice.current = box.reportRetryableError(message, () => {
        // A delayed failure can arrive after navigation. Retry only the confirmed version.
        if (box.state.drafts[draftId] === original) void discard()
      }, 'Try Again')
    })
    if (!root.current) return
    if (discarded) finish('discarded', onClosed)
    else {
      restoreDiscardFocus.current = true
      p.onDiscardPending?.(null)
      setClosing(false)
    }
  }
  function confirmDiscard() {
    setDialog({
      title: 'Discard changes?',
      text: 'Your changes will not be saved.',
      action: 'Discard',
      confirm: () => void discard(),
    })
  }
  async function escape(onClosed?: () => void) {
    if (dialog) {
      setDialog(null)
      return
    }
    if (date || ai || query !== null) {
      setDate(null)
      setAI(false)
      setQuery(null)
      body.current?.focus()
      return
    }
    if (Object.keys(reading).length || sharing.writing) return
    const changed =
      stored &&
      (sharing.shared || sharing.pending ||
        draft.subject !== seed.subject ||
        fields.some(
          (k) => JSON.stringify(draft[k]) !== JSON.stringify(seed[k]),
        ) ||
        draft.from.email !== seed.from.email ||
        draft.attachments.length ||
        draft.scheduledSendAt ||
        draft.reminderAt ||
        draft.bodyHtml !== seed.bodyHtml)
    if (!changed) {
      void discard(onClosed)
      return
    }
    if (await flushForClose() && root.current) finish('saved', onClosed)
  }
  function submit(markDone = false, skip: string[] = []) {
    if (busy || closing || readers.current.size) return
    // Recipient key handlers commit their input synchronously before bubbling.
    const d = { ...current.current }
    const issue = validate(d, account, d.reminderAt ?? null, skip)
    if (issue) {
      setDialog({
        ...issue,
        action: issue.bypass
          ? d.scheduledSendAt
            ? 'Schedule anyway'
            : 'Send anyway'
          : undefined,
        confirm: issue.bypass
          ? () => submit(markDone, [...skip, issue.bypass!])
          : undefined,
      })
      return
    }
    const after: Modifier[] = []
    if (d.reminderAt)
      after.push({
        type: 'remind',
        accountId: account.id,
        threadIds: d.threadId ? [d.threadId] : [],
        at: d.reminderAt,
        onlyIfNoReply: d.reminderIfNoReply !== false,
      })
    if (d.threadId && markDone)
      after.push({
        type: 'modifyLabels',
        accountId: account.id,
        threadIds: [d.threadId],
        add: [],
        remove: ['INBOX'],
      })
    void send.start(d, box, dispatch, save, flush, after)
  }
  function insertSnippet(s: Snippet) {
    const d = current.current,
      html = expandVariables(s.bodyHtml, d)
    if (snippetField === 'subject') {
      const input = subjectInput.current!,
        end = input.selectionStart ?? d.subject.length
      const before = d.subject.slice(0, end),
        q = snippetQuery(before)
      patch({
        subject:
          before.slice(
            0,
            q === null ? before.length : before.length - q.length - 1,
          ) +
          (s.subject ?? htmlToText(html)) +
          d.subject.slice(end),
      })
    } else {
      body.current?.insert(html, true)
      patch({
        ...(!d.subject && s.subject ? { subject: s.subject } : {}),
        ...Object.fromEntries(
          fields
            .filter((k) => s[k]?.length)
            .map((k) => [k, [...d[k], ...s[k]!]]),
        ),
        attachments: [...current.current.attachments, ...(s.attachments ?? [])],
      })
    }
    setQuery(null)
  }
  function nextTime(keys: string, text: string) {
    if (hinted.current.has(text)) return
    hinted.current.add(text)
    setHint({ keys, text })
  }
  useEffect(() => {
    if (!hint) return
    const t = setTimeout(() => setHint(null), 4500)
    return () => clearTimeout(t)
  }, [hint])
  function openSnippets() {
    setEmoji(false)
    setSnippetField('body')
    setSnippetIndex(0)
    setQuery('')
    body.current?.focus()
  }
  function key(e: KeyboardEvent) {
    if (e.defaultPrevented || e.isComposing || busy || closing) return
    if (dialog) {
      if (e.key === 'Escape') {
        e.preventDefault()
        setDialog(null)
      }
      return
    }
    if (date || shareDialog) return
    const mod = e.ctrlKey || e.metaKey,
      k = e.key.toLowerCase()
    if (query !== null && !mod) {
      const count = emoji ? emojis.length : snippets.length
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault()
        setSnippetIndex((i) =>
          count ? (i + (e.key === 'ArrowDown' ? 1 : -1) + count) % count : 0,
        )
        return
      }
      if (emoji && ['Tab', 'Enter'].includes(e.key) && emojis[snippetIndex]) {
        e.preventDefault()
        insertEmoji(emojis[snippetIndex]![0])
        return
      }
      if (
        !emoji &&
        ['Tab', 'Enter'].includes(e.key) &&
        snippets[snippetIndex]
      ) {
        e.preventDefault()
        insertSnippet(snippets[snippetIndex]!)
        return
      }
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      void escape()
      return
    }
    if (ai || !mod) return
    if (k === 'enter') submit(e.shiftKey)
    else if (e.shiftKey && k === 'p') void togglePop()
    else if (e.shiftKey && k === 'u') picker.current?.click()
    else if (e.shiftKey && k === 'l') setDate('schedule')
    else if (e.shiftKey && k === 'h') setDate('reminder')
    else if (e.shiftKey && ['Comma', 'Period'].includes(e.code))
      confirmDiscard()
    else if (e.shiftKey && 'ocbfs'.includes(k))
      focusField(
        (
          { o: 'to', c: 'cc', b: 'bcc', f: 'from', s: 'subject' } as Record<
            string,
            string
          >
        )[k]!,
      )
    else if (k === '/' && p.onRequestSearch) {
      if (popped) p.onRequestSearch()
      else void togglePop(true)
    } else if (k === 'd' && popped && p.onFocusMain) p.onFocusMain()
    else if (k === 's' && !e.shiftKey && !e.altKey) {
      if (!sharing.shared) toggleShare()
    } else if (k === ';') openSnippets()
    else if (k === 'j') setAI(true)
    else return
    e.preventDefault()
  }
  function files(input: File[], allowInline: boolean) {
    const inline =
      allowInline &&
      input.length === 1 &&
      /^image\/(?:png|jpeg|gif|webp|avif)$/i.test(input[0]!.type)
    const { list, issue } = filterFiles(input)
    if (issue) setDialog(issue)
    const provider = account.provider === 'outlook' ? 'Outlook' : 'Gmail'
    const budget = (provider === 'Outlook' ? 33 : 25) * 1024 * 1024 - 262144
    if (
      [...current.current.attachments, ...list].reduce(
        (total, f) => total + f.size,
        0,
      ) > budget
    ) {
      setDialog({
        title: 'Almost there…',
        text:
          'This message is too large for ' +
          provider +
          '. Shorten the message or remove attachments.',
      })
      return
    }
    for (const file of list) {
      const id = crypto.randomUUID(),
        r = new AbortController()
      readers.current.add(r)
      setReading((prev) => ({ ...prev, [id]: { name: file.name, percent: 0 } }))
      void uploadAttachment({
        base: box.api.base,
        accountId: account.id,
        draftId,
        file,
        contentId: inline ? id : undefined,
        signal: r.signal,
        preview:
          p.previewAttachments ?? import.meta.env.VITE_ULTRAHUMAN_FAKE === '1',
        progress: (percent) =>
          setReading((prev) => ({
            ...prev,
            [id]: { name: file.name, percent },
          })),
      })
        .then((a) => {
          patch({ attachments: [...current.current.attachments, a] })
          if (inline) body.current?.image(a)
          return flush()
        })
        .catch(() => {
          if (!r.signal.aborted)
            setDialog({
              title: 'File could not be opened…',
              text:
                '"' +
                file.name +
                '" could not be opened.\n\nThis can happen if you attach a file while it is being saved. Please try again.',
            })
        })
        .finally(() => {
          readers.current.delete(r)
          if (!r.signal.aborted)
            setReading((prev) => {
              const next = { ...prev }
              delete next[id]
              return next
            })
        })
    }
  }
  if (closed || phase === 'sent') return null
  const reply = draft.kind !== 'new',
    showHeader = header.expanded || !reply
  const dates = { schedule: draft.scheduledSendAt, reminder: draft.reminderAt }
  const classNames = [
    'ComposeForm',
    reply && !popped ? 'isReply' : '',
    popped ? 'isPoppedOutCompose' : '',
    popped && reply ? 'isPopoutReply' : '',
    popped && !message ? 'standAlone' : '',
    header.details ? 'ccBccFromShown' : '',
  ].join(' ')
  const form = (
    <div className="ComposeFormController">
      <div
        ref={root}
        id={'compose-form-' + draftId}
        className={classNames}
        onKeyDown={(e) => {
          key(e.nativeEvent)
          // Reserve plain Tab for native traversal. The shell also binds it
          // to list indentation. Portaled dialogs handle Tab in their own trap.
          if (
            e.key === 'Tab' &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey &&
            e.currentTarget.contains(e.target as Node)
          )
            e.stopPropagation()
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDrag(true)
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
        }}
        onDrop={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDrag(false)
            if (
              Array.from(e.dataTransfer.items).some(
                (i) => i.webkitGetAsEntry?.()?.isDirectory,
              )
            ) {
              setDialog({
                title: '',
                text: "We can't yet attach folders. You can try attaching a compressed archive of the folder.",
              })
              return
            }
            files(
              Array.from(e.dataTransfer.files),
              !(e.target as Element).closest(
                '.ComposeForm-Sticky-Footer,.AttachmentList',
              ),
            )
          }
        }}
      >
        <div
          className={'FileDropZone' + (drag ? ' FileDropZone-isDragging' : '')}
          aria-hidden="true"
        />
        <div
          className={
            'ComposeForm-header' + (showHeader ? ' headerExpanded' : '')
          }
        >
          <div className="ComposeForm-Sticky-Header">
            {showHeader ? (
              <>
                {fields
                  .filter((k) => header.details || k === 'to')
                  .map((k) => (
                    <RecipientList
                      field={k}
                      key={k}
                      draftId={draftId}
                      onMove={(from, to, indices) => {
                        if (from === to) return
                        const d = current.current
                        patch({
                          [from]: d[from].filter(
                            (_, i) => !indices.includes(i),
                          ),
                          [to]: [
                            ...d[to],
                            ...d[from].filter((_, i) => indices.includes(i)),
                          ],
                        })
                        focusField(to)
                      }}
                      values={draft[k]}
                      onChange={(v) => patch({ [k]: v })}
                    />
                  ))}
                {header.details && aliases.length > 1 && (
                  <From
                    aliases={aliases}
                    value={draft.from}
                    onChange={(from) =>
                      patch({
                        from,
                        bodyHtml:
                          replaceSignature(
                            split.body,
                            reply && p.includeSignatureOnReplies === false
                              ? ''
                              : (p.signatures?.[from.email] ??
                                  account.signatureHtml),
                          ) + split.quote,
                      })
                    }
                  />
                )}
              </>
            ) : (
              <button
                className={
                  'ComposeForm-collapsed-header ' +
                  (popped ? 'popped-out' : 'non-popped-out') +
                  '-draft-header'
                }
                onClick={() => focusField('to')}
              >
                <DraftHeaderText {...draft} shared={sharing.shared} />
              </button>
            )}
          </div>
        </div>
        {!reply ? (
          <input
            ref={subjectInput}
            className="ComposeForm-subject"
            data-field="subject"
            aria-label="Subject"
            placeholder="Subject"
            value={draft.subject}
            onChange={(e) => {
              const original = e.target.value,
                end = e.target.selectionStart ?? original.length
              const replacement =
                e.nativeEvent instanceof InputEvent &&
                !e.nativeEvent.isComposing
                  ? typographicSubject(original, end)
                  : null
              const value = replacement?.value ?? original
              beforeReplacement.current = replacement
                ? { value: original, end, caret: replacement.caret }
                : null
              patch({ subject: value })
              if (replacement)
                requestAnimationFrame(() =>
                  subjectInput.current?.setSelectionRange(
                    replacement.caret,
                    replacement.caret,
                  ),
                )
              trigger(
                inlineTrigger(
                  value.slice(0, e.target.selectionStart ?? value.length),
                ),
                'subject',
              )
            }}
            onKeyDown={(e) => {
              const old = beforeReplacement.current
              if (
                old &&
                e.key === 'Backspace' &&
                old.caret === e.currentTarget.selectionStart &&
                old.caret === e.currentTarget.selectionEnd
              ) {
                e.preventDefault()
                patch({ subject: old.value })
                requestAnimationFrame(() =>
                  subjectInput.current?.setSelectionRange(old.end, old.end),
                )
              }
              beforeReplacement.current = null
              if (
                e.key === 'Enter' &&
                !e.ctrlKey &&
                !e.metaKey &&
                !e.nativeEvent.isComposing &&
                query === null
              ) {
                e.preventDefault()
                body.current?.focus()
              }
            }}
          />
        ) : (
          header.details && (
            <button
              className="ComposeForm-subject ComposeForm-subject-in-reply"
              onClick={() => focusField('subject')}
            >
              {draft.subject}
            </button>
          )
        )}
        {sharing.shared && (
          <div className="DraftShareStatus"><span className="DraftShareStatus-label">
            {showHeader ? 'After sending, this message will be added to the shared conversation.' : '& the shared conversation'}
          </span></div>
        )}
        <div className="ComposeForm-Scroll">
          <div className="ComposeForm-Scrolling-Center">
            <div
              className="ComposeForm-footerPushDown"
              onClick={(e) => {
                if (e.target === e.currentTarget) body.current?.focus()
              }}
            >
              <div className="ComposeForm-contentEditableWrapper">
                <BodyEditor
                  initialSelection={caret.current}
                  attachmentBase={box.api.base}
                  ref={body}
                  value={quoteHidden ? split.body : draft.bodyHtml}
                  attachments={draft.attachments}
                  onChange={(html) =>
                    patch({
                      bodyHtml:
                        html +
                        (quoteHidden
                          ? splitQuote(current.current.bodyHtml).quote
                          : ''),
                    })
                  }
                  onKey={key}
                  onFiles={files}
                  onTrigger={(found) => trigger(found, 'body')}
                  onAI={() => setAI(true)}
                  onHint={nextTime}
                  onError={setToast}
                  placeholder={
                    draft.subject === 'Note to self'
                      ? 'Write a note'
                      : /Mac|iPhone/.test(navigator.platform)
                        ? 'Tip: Hit ⌘J for AI'
                        : 'Tip: Hit Ctrl+J for AI'
                  }
                  autoFocus={p.autoFocus !== false && reply}
                />
              </div>
              {quoteHidden && (
                <button
                  tabIndex={-1}
                  aria-label="Show quoted content"
                  title="Show quoted content"
                  className="Superhuman-quoting-start short-width"
                  onClick={() => {
                    setShowQuote(true)
                    body.current?.focus()
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'o') {
                      e.preventDefault()
                      setShowQuote(true)
                    }
                    if (e.key === 'Backspace') {
                      e.preventDefault()
                      patch({ bodyHtml: split.body })
                    }
                    if (e.key === 'Escape') {
                      e.stopPropagation()
                      body.current?.focus()
                    }
                  }}
                >
                  <span>
                    <i className="Superhuman-quoting-focussable" />
                  </span>
                </button>
              )}
            </div>
            <div className="AttachmentList">
              {draft.attachments
                .filter((a) => !a.isInline)
                .map((a) => (
                  <div className="Attachment" key={a.id}>
                    {a.mimeType.startsWith('image/') && (
                      <div className="Attachment-image">
                        <img src={attachmentPreview(a, box.api.base)} alt="" />
                      </div>
                    )}
                    <div className="Attachment-container">
                      <div className="Attachment-name">
                        {a.filename.replace(/\.[^.]+$/, '')}
                      </div>
                      <div className="Attachment-bottom-container">
                        <span className="Attachment-fileType">
                          {a.filename.split('.').at(-1)}
                        </span>
                      </div>
                      <button
                        className="Attachment-remove"
                        aria-label={'Remove ' + a.filename}
                        onClick={() => {
                          patch({
                            attachments: current.current.attachments.filter(
                              (item) => item.id !== a.id,
                            ),
                          })
                          void flush()
                        }}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              {Object.entries(reading).map(([id, v]) => (
                <div className="Attachment" key={id}>
                  {v.name}
                  <progress value={v.percent} max={100} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="ComposeForm-Sticky-Footer">
          {(!reply || popped) && <hr className="ComposeForm-line" />}
          <div className={'ComposeForm-actionPane Flag-Shared-Drafts-On' + (dates.schedule && dates.reminder ? ' has-both-dates' : '')}>
            <HintButton
              label={draft.scheduledSendAt ? 'Schedule' : 'Send'}
              shortcut={keyLabel('enter')}
              className="ComposeForm-submit-text ComposeForm-submit-clickable"
              onClick={() => submit()}
            >
              {draft.scheduledSendAt ? 'Schedule' : 'Send'}
            </HintButton>
            {(['schedule', 'reminder'] as const).map((mode, i) => {
              const time = dates[mode],
                title = i ? 'Remind me' : 'Send later'
              return (
                <HintButton
                  key={mode}
                  label={title}
                  shortcut={keyLabel(i ? 'shift+h' : 'shift+l')}
                  description={
                    i
                      ? 'Follow up on time, every time'
                      : 'Send at the perfect moment'
                  }
                  className={
                    'ComposeForm-submit-clickable ComposeForm-submit-text ' +
                    mode +
                    (time ? '' : ' secondary')
                  }
                  onClick={() => setDate(mode)}
                >
                  {time
                    ? (i ? 'Remind: ' : 'Send: ') +
                      formatSnoozeBadge(time) +
                      (i && draft.reminderIfNoReply !== false
                        ? ' if no reply'
                        : '')
                    : title}
                </HintButton>
              )
            })}
            <HintButton label="Share Draft" shortcut={sharing.shared ? undefined : keyLabel('s')}
              description={sharing.shared ? undefined : 'Share this draft in a shared conversation. Your drafts are private until you share them.'}
              pressed={sharing.shared} disabled={sharing.pending}
              className="ComposeForm-share-draft-button ComposeForm-submit-text secondary"
              onClick={toggleShare}>
              Share{!(popped && (dates.schedule || dates.reminder)) &&
                <span className={dates.schedule ? 'cq-hide-draft-extra-compact' : 'cq-hide-draft-most-compact'}> draft</span>}
              <span aria-hidden="true" className={'AnimatedSlider SliderContainer switch' + (sharing.shared ? ' checked' : '')}>
                <span className="slider" />
              </span>
            </HintButton>
            <div className="ComposeForm-actionPane-spacer" />
            <div className="ComposeForm-icons">
              <HintButton
                label="Write with AI"
                shortcut={keyLabel('j')}
                className="ComposeForm-icon InvokeAI"
                onClick={() => setAI(true)}
              >
                <IconSparkleGlyph size={16} />
              </HintButton>
              {p.onShareAvailability && (
                <HintButton
                  label="Share availability"
                  shortcut={keyLabel('shift+a')}
                  className="ComposeForm-icon ShareAvailability"
                  onClick={p.onShareAvailability}
                >
                  <IconLegacyRoundedCalendar className="ComposeForm-glyph-classic" />
                  <IconCalendar size={16} className="ComposeForm-glyph-origin" />
                </HintButton>
              )}
              <HintButton
                label="Insert snippet"
                shortcut=";"
                className="ComposeForm-icon Snippet"
                onClick={() => {
                  nextTime(';', 'to use a Snippet inline!')
                  openSnippets()
                }}
              >
                <IconLegacySnippet className="ComposeForm-glyph-classic" />
                <IconSnippets size={16} className="ComposeForm-glyph-origin" />
              </HintButton>
              <HintButton
                label="Attach"
                shortcut={keyLabel('shift+u')}
                description="(or drag 'n' drop files)"
                className="ComposeForm-icon Attach"
                onClick={() => picker.current?.click()}
              >
                <IconLegacyPaperclip className="ComposeForm-glyph-classic" />
                <IconPaperclip size={16} className="ComposeForm-glyph-origin" />
              </HintButton>
              <input
                className="Attach-file-input"
                type="file"
                ref={images}
                accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
                onChange={(e) => {
                  files(Array.from(e.target.files ?? []), true)
                  e.target.value = ''
                }}
              />
              <input
                className="Attach-file-input"
                type="file"
                multiple
                ref={picker}
                onChange={(e) => {
                  files(Array.from(e.target.files ?? []), false)
                  e.target.value = ''
                }}
              />
              <HintButton
                label="Discard draft"
                shortcut={keyLabel('shift+,')}
                className="ComposeForm-icon Discard"
                onClick={confirmDiscard}
              >
                <IconLegacyDiscard className="ComposeForm-glyph-classic" />
                <IconTrash size={16} className="ComposeForm-glyph-origin" />
              </HintButton>
            </div>
          </div>
        </div>
        <div
          className={
            'ComposeFormButtons' + (showHeader ? ' headerExpanded' : '')
          }
        >
          {popped && (
            <HintButton
              label="Close"
              shortcut="esc"
              className="ComposeFormButtons-icon close"
              onClick={() => void escape()}
            >
              <IconClose size={16} />
            </HintButton>
          )}
          <HintButton
            label={popped ? 'Pop in draft' : 'Pop out draft'}
            shortcut={keyLabel('shift+p')}
            className="ComposeFormButtons-icon popAction"
            onClick={() => {
              nextTime(
                keyLabel('shift+p'),
                popped ? 'to pop in your draft!' : 'to pop out your draft!',
              )
              void togglePop()
            }}
          >
            {popped ? <IconPopIn size={16} /> : <IconPopOut size={16} />}
          </HintButton>
          {showHeader && (
            <HintButton
              label="Expand recipients"
              className="ComposeFormButtons-icon expandRecipients"
              onClick={() => setHeader(expandHeader(header))}
            >
              <IconLegacyDownChevronRounded size={12} />
            </HintButton>
          )}
        </div>
        {query !== null && emoji && (
          <div
            className="EmojiPicker-tooltip"
            role="listbox"
            aria-label="Use Emoji"
          >
            {emojis.map(([symbol, words], i) => (
              <button
                role="option"
                key={symbol}
                title={words[0]}
                aria-selected={i === snippetIndex}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertEmoji(symbol)}
              >
                {symbol}
              </button>
            ))}
          </div>
        )}
        {query !== null && !emoji && (
          <div
            className="SnippetSelector-tooltip"
            role="listbox"
            aria-label="Use Snippet Inline"
          >
            {snippets.length ? (
              snippets.map((s, i) => (
                <button
                  role="option"
                  aria-selected={i === snippetIndex}
                  className={
                    'SnippetSelectorItem ComposeAssistant' +
                    (i === snippetIndex ? ' isSelected' : '')
                  }
                  key={s.id}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setSnippetIndex(i)}
                  onClick={() => insertSnippet(s)}
                >
                  <span className="SnippetSelectorItem-name">{s.name}</span>
                  <span className="SnippetSelectorItem-preview">
                    {htmlToText(s.bodyHtml)}
                  </span>
                  <span>Me</span>
                </button>
              ))
            ) : (
              <span className="SnippetSelectorItem-hint">
                To create a Snippet, hit ⌘ K → "Snippets"
              </span>
            )}
          </div>
        )}
        {ai && (
          <div className="AIPrompt">
            <div className="AIPrompt-border-wrapper AIPrompt-write-mode">
              <div className="AIPrompt-form">
                <textarea
                  autoFocus
                  aria-label="Write with AI"
                  placeholder="Write with AI"
                />
                <button
                  aria-label="Close"
                  onClick={() => {
                    setAI(false)
                    body.current?.focus()
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        )}
        {date && (
          <DatePalette
            themeRoot={root.current?.closest('[data-origin-theme]')}
            previous={lastSchedules.get(account.id)}
            mode={date}
            current={dates[date]}
            showCondition={date === 'reminder' || reply}
            initialOnlyIfNoReply={
              date === 'reminder' ? draft.reminderIfNoReply : draft.abortOnReply
            }
            onClose={() => {
              setDate(null)
              body.current?.focus()
            }}
            onPick={(time, conditional) => {
              if (date === 'schedule' && time)
                lastSchedules.set(account.id, {
                  label: formatSnoozeBadge(time),
                  date: time,
                })
              patch(
                date === 'schedule'
                  ? {
                      scheduledSendAt: time,
                      abortOnReply: reply && conditional,
                    }
                  : { reminderAt: time, reminderIfNoReply: conditional },
              )
              void flush()
              setDate(null)
              body.current?.focus()
            }}
          />
        )}
        {shareDialog && (
          <ShareDraftDialog
            onClose={closeShareDialog}
            onShare={(people) => {
              closeShareDialog()
              void sharing.write(people)
            }}
          />
        )}
        {dialog && (
          <Alert
            title={dialog.title}
            text={dialog.text}
            onClose={() => {
              setDialog(null)
              body.current?.focus()
            }}
            actions={
              dialog.action
                ? [
                    { label: dialog.action, onClick: () => dialog.confirm?.() },
                    { label: 'Cancel', onClick: () => {} },
                  ]
                : undefined
            }
          />
        )}
      </div>
    </div>
  )
  const pendingText =
    phase === 'undoing'
      ? 'Undoing…'
      : phase === 'sending'
        ? 'Still sending…'
        : draft.scheduledSendAt
          ? 'Scheduling…'
          : 'Sending…'
  const surface = (
    <div
      hidden={busy || closing}
      className={
        popped
          ? 'ComposePaneView'
          : reply
            ? 'MessagePane-expanded hasComposeForm'
            : 'ComposeDraftView MessagePane-expanded'
      }
    >
      <div
        className={
          popped ? 'ThreadPane-messages ComposePane-messages' : undefined
        }
      >
        <div
          className={
            popped ? 'ComposePaneView-compose-form-container' : undefined
          }
        >
          {form}
        </div>
      </div>
    </div>
  )
  return (
    <>
      {popped && p.popoutMount ? createPortal(surface, p.popoutMount) : surface}
      {hint && !busy && (
        <HintTooltip
          className={popped ? 'hasPoppedOutDraft' : ''}
          closeLabel="Close hint"
          onClose={() => setHint(null)}
        >
          <span className="HintTooltip-text">
            Next time, {hint.keys === ';' ? 'just type' : 'hit'}{' '}
            {hint.keys.split(' ').map((k, i) => (
              <Key key={i}>{k}</Key>
            ))}{' '}
            {hint.text}
          </span>
        </HintTooltip>
      )}
      {sharing.notice && (
        <QueuedMessage key={sharing.notice.text} type="info" autoHide onClose={sharing.dismiss} onUndo={sharing.notice.undo}>
          {sharing.notice.text}
        </QueuedMessage>
      )}
      {(busy || toast) && (
        <QueuedMessage
          key={busy ? 'send' : toast}
          type="send"
          duration={0}
          dismissible={!busy}
          onClose={busy ? undefined : () => setToast('')}
          actions={[
            ...(busy && send.canUndo
              ? [
                  {
                    label: 'Undo',
                    autoFocus: true,
                    onClick: () => void send.undo(),
                    onKeyDown: (
                      event: React.KeyboardEvent<HTMLButtonElement>,
                    ) => {
                      if (
                        (event.ctrlKey || event.metaKey) &&
                        event.key === 'z'
                      ) {
                        event.preventDefault()
                        void send.undo()
                      }
                    },
                  },
                ]
              : []),
            ...(phase === 'waiting'
              ? [{ label: 'Instant Send', onClick: send.sendNow }]
              : []),
          ]}
        >
          {busy ? send.error || pendingText : toast}
        </QueuedMessage>
      )}
    </>
  )
}
