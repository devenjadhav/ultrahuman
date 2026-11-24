import type {
  Draft,
  Modifier,
  QueuedModifier,
  ServerEvent,
  Thread,
} from '@ultrahuman/core'
import { ApiError } from './api/client'
import { endpoints } from './api/endpoints'
import type { Mailbox } from './store'
import { apply } from './local-rules'
type Status = Extract<ServerEvent, { type: 'modifier.status' }>
type Target = Pick<
  Extract<Modifier, { type: 'modifyMessageLabels' }>,
  'accountId' | 'messageIds'
>
function messageInverse(
  old: string[],
  next: string[],
  target: Target,
): Modifier[] {
  const add = old.filter((x) => !next.includes(x)),
    remove = next.filter((x) => !old.includes(x))
  return add.length || remove.length
    ? [{ type: 'modifyMessageLabels', ...target, add, remove }]
    : []
}
function inverses(m: Modifier, box: Mailbox): Modifier[] {
  if (m.type === 'saveDraft' || m.type === 'discardDraft') {
    const id = m.type === 'saveDraft' ? m.draft.id : m.draftId,
      draft = box.state.drafts[id]
    return draft
      ? [{ type: 'saveDraft', accountId: box.id, draft }]
      : m.type === 'saveDraft'
        ? [{ type: 'discardDraft', accountId: box.id, draftId: id }]
        : []
  }
  if (m.type === 'modifyMessageLabels')
    return m.messageIds.flatMap((id) => {
      const msg = box.state.messages[id]
      return msg
        ? messageInverse(
            msg.labelIds,
            [...msg.labelIds.filter((x) => !m.remove.includes(x)), ...m.add],
            { accountId: box.id, messageIds: [id] },
          )
        : []
    })
  if (!('threadIds' in m)) return []
  return m.threadIds.flatMap((id): Modifier[] => {
    const t = box.state.threads[id]
    if (!t) return []
    const base = { accountId: m.accountId, threadIds: [id] }
    if (m.type === 'snooze')
      return [
        {
          ...base,
          type: 'snooze',
          until: t.meta.snoozedUntil ?? null,
          onlyIfNoReply: t.meta.snoozeOnlyIfNoReply,
        },
        ...(!t.isInInbox
          ? [
              {
                ...base,
                type: 'modifyLabels' as const,
                add: [],
                remove: ['INBOX'],
              },
            ]
          : []),
      ]
    const previousReminder: Modifier = {
      ...base,
      type: 'remind',
      at: t.meta.reminder?.at ?? null,
      onlyIfNoReply: t.meta.reminder?.onlyIfNoReply ?? false,
      automatic: t.meta.autoReminder,
    }
    const previousSleep: Modifier = {
      ...base,
      type: 'snooze',
      until: t.meta.snoozedUntil ?? null,
      onlyIfNoReply: t.meta.snoozeOnlyIfNoReply,
    }
    if (m.type === 'remind') {
      if (!m.archive) return [previousReminder]
      // Restoring sleep can move a thread into Inbox. Preserve the original folder.
      return [
        previousSleep,
        ...(!t.meta.snoozedUntil && !t.isInInbox
          ? [
              {
                ...base,
                type: 'modifyLabels' as const,
                add: [],
                remove: ['INBOX'],
              },
            ]
          : []),
        previousReminder,
      ]
    }
    const next = apply(t, m)
    if (!next) return []
    const metadata: Modifier[] = []
    if (m.type === 'modifyLabels') {
      if (m.cancelReminder && t.meta.snoozedUntil) metadata.push(previousSleep)
      if (m.cancelReminder && t.meta.reminder) metadata.push(previousReminder)
      if (m.assignSplit !== undefined)
        metadata.push({
          ...base,
          type: 'modifyLabels',
          add: [],
          remove: [],
          assignSplit: t.meta.assignedSplit ?? null,
        })
    }
    if (t.messages && next.messages)
      return [
        ...t.messages.flatMap((msg, i) =>
          messageInverse(msg.labelIds, next.messages![i]!.labelIds, {
            accountId: box.id,
            messageIds: [msg.id],
          }),
        ),
        ...metadata,
      ]
    return [
      {
        ...base,
        type: 'modifyLabels',
        add: t.labelIds.filter((x) => !next.labelIds.includes(x)),
        remove: next.labelIds.filter((x) => !t.labelIds.includes(x)),
      },
      ...metadata,
    ]
  })
}
function applyResource(box: Mailbox, m: Modifier) {
  if (m.type === 'createLabel') {
    const label = {
      id: 'pending:' + crypto.randomUUID(),
      name: m.name,
      color: m.color,
      type: 'user' as const,
      accountId: box.id,
    }
    box.store.setState({ labels: [...box.state.labels, label] })
    return () => {
      box.store.setState({
        labels: box.state.labels.filter((v) => v.id !== label.id),
      })
    }
  }
  if (
    m.type !== 'saveDraft' &&
    m.type !== 'discardDraft' &&
    m.type !== 'sendDraft'
  )
    return () => {}
  const id = m.type === 'saveDraft' ? m.draft.id : m.draftId,
    old = box.state.drafts[id],
    drafts = { ...box.state.drafts }
  if (m.type === 'saveDraft') drafts[id] = m.draft
  else if (m.type === 'sendDraft' && m.sendAt && old)
    drafts[id] = {
      ...old,
      scheduledSendAt: m.sendAt,
      abortOnReply: m.abortOnReply ?? old.abortOnReply,
    }
  else delete drafts[id]
  box.store.setState({ drafts })
  return (ok: boolean) => {
    if (ok || box.state.drafts[id] !== drafts[id]) return
    const restored = { ...box.state.drafts }
    if (old) restored[id] = old
    else delete restored[id]
    box.store.setState({ drafts: restored })
  }
}
export function canRetryThreadAction(modifier: Modifier) {
  return ['modifyLabels', 'trash', 'untrash', 'snooze', 'remind'].includes(modifier.type)
}

export class Modifiers {
  lastUndo?: { expires: number; undo: () => Promise<boolean> }
  private pending = new Map<
    string,
    { box: Mailbox; finish: (ok: boolean) => void; onFailure: (error: unknown) => void }
  >()
  private early = new Map<string, Status>()
  constructor(private mailbox: (id: string) => Mailbox) {}
  status = (e: Status) => {
    const p = this.pending.get(e.id)
    if (!p) {
      if (this.early.size >= 256)
        this.early.delete(this.early.keys().next().value!)
      this.early.set(e.id, e)
      return
    }
    const item = p.box.state.queue[e.id]!
    p.box.store.setState({
      queue: {
        ...p.box.state.queue,
        [e.id]: { ...item, status: e.status, lastError: e.error },
      },
    })
    if (e.status === 'done' || e.status === 'failed') {
      p.finish(e.status === 'done')
      this.pending.delete(e.id)
      if (e.status === 'failed' && e.error !== 'Cancelled')
        p.onFailure(e.error ?? 'Modifier failed')
    }
  }
  private reportFailure(
    box: Mailbox,
    modifier: Modifier,
    error: unknown,
    retry?: () => void,
  ) {
    if (modifier.type === 'sendDraft') {
      box.store.setState(({ failedSends }) => ({
        failedSends: [...new Set([...failedSends, modifier.draftId])],
      }))
    } else if (modifier.type === 'createLabel' && retry) {
      if (error instanceof TypeError && !navigator.onLine) {
        box.store.setState({ offlineAlert: true })
        return
      }
      box.reportRetryableError(
        'Sorry! Failed to create label.',
        retry,
        'Try Again',
      )
    } else if (
      modifier.type === 'markRead' ||
      modifier.type === 'star' ||
      canRetryThreadAction(modifier)
    ) {
      box.reportRetryableError(
        'Sorry! Something went wrong.',
        retry ?? (() => this.dispatchModifier(modifier)),
        modifier.type === 'markRead' ? 'Retry' : 'Try Again',
      )
    } else box.error(error)
  }
  async createLabelAndApply(
    accountId: string,
    name: string,
    apply: (id: string) => void,
  ) {
    const box = this.mailbox(accountId)
    const persistedLabel = () =>
      box.state.labels.find(
        (l) => l.name === name && !l.id.startsWith('pending:'),
      )
    const applyCreatedLabel = async () => {
      try {
        await box.labels()
      } catch {
        // A successful creation needs only a fresh catalog lookup on retry.
      }
      const label = persistedLabel()
      if (label) apply(label.id)
      else if (!navigator.onLine) box.store.setState({ offlineAlert: true })
      else box.reportRetryableError(
        'Sorry! Failed to create label.',
        applyCreatedLabel,
        'Try Again',
      )
    }
    const create = async () => {
      const existing = persistedLabel()
      if (existing) return apply(existing.id)
      if (!navigator.onLine) {
        box.store.setState({ offlineAlert: true })
        return
      }
      const creation = this.dispatchModifier(
        { type: 'createLabel', accountId, name },
        create,
      )
      if (await creation.settled) await applyCreatedLabel()
    }
    await create()
  }
  cancel(accountId: string, id: string) {
    return this.mailbox(accountId).api.delete<
      import('@ultrahuman/core').QueueCancellationResult
    >(endpoints.status(id))
  }
  bulkHistory(accountId: string) {
    return this.mailbox(accountId).api.get<
      import('@ultrahuman/core').BulkHistoryEntry[]
    >(endpoints.bulk(accountId))
  }
  undoBulk(accountId: string, id: string) {
    return this.mailbox(accountId).api.post<
      import('@ultrahuman/core').EnqueueResponse
    >(endpoints.undoBulk(accountId, id), {})
  }
  bulk(accountId: string, request: import('@ultrahuman/core').BulkRequest) {
    return this.mailbox(accountId).api.post<
      import('@ultrahuman/core').EnqueueResponse
    >(endpoints.bulk(accountId), request)
  }
  recover() {
    for (const [id, { box }] of this.pending)
      void box.api
        .get<QueuedModifier>(endpoints.status(id))
        .then((q) => {
          if (this.pending.has(id))
            this.status({
              type: 'modifier.status',
              id,
              status: q.status,
              error: q.lastError,
            })
        })
        .catch(box.error)
  }
  dispatchModifier = (modifier: Modifier, retry?: () => void) => {
    return this.submit(modifier, (error) =>
      this.reportFailure(this.mailbox(modifier.accountId), modifier, error, retry),
    )
  }
  saveEditorDraft(draft: Draft, onFailure: () => void) {
    return this.submit({ type: 'saveDraft', draft, accountId: draft.accountId }, onFailure)
  }
  discardEditorDraft(accountId: string, draftId: string, onFailure: (message: string) => void) {
    return this.submit(
      { type: 'discardDraft', accountId, draftId },
      () => onFailure('Sorry! Failed to discard draft.'),
    ).settled
  }
  async detachReplySubject(
    originalId: string,
    clone: Draft,
    onFailure: (message: string) => void,
  ) {
    const accountId = clone.accountId
    const box = this.mailbox(accountId)
    const original = box.state.drafts[originalId]
    const save = this.saveEditorDraft(clone, () =>
      onFailure('Sorry! Failed to save draft.'),
    )
    // An accepted save can still fail at the provider. Keep the reply until it succeeds.
    if (!(await save.settled)) return false
    if (box.state.drafts[originalId] !== original) {
      // Another editor changed the reply while the copy was being saved.
      onFailure('Sorry! Failed to discard draft.')
      return false
    }
    return this.discardEditorDraft(accountId, originalId, onFailure)
  }
  private submit(modifier: Modifier, onFailure: (error: unknown) => void) {
    const box = this.mailbox(modifier.accountId),
      inverse = inverses(modifier, box),
      settle = box.begin(modifier),
      resource = applyResource(box, modifier),
      expires =
        modifier.type === 'sendDraft' && modifier.undoUntil
          ? Math.min(modifier.undoUntil, Date.now() + 30000)
          : Date.now() + 8000
    let undone = false,
      failed = false
    let resolveSettled!: (ok: boolean) => void
    const settled = new Promise<boolean>((resolve) => {
      resolveSettled = resolve
    })
    const finish = (ok: boolean) => {
      failed = !ok
      resource(ok)
      settle(ok)
      resolveSettled(ok)
    }
    const submitted = box.api
      .post<import('@ultrahuman/core').EnqueueResponse>(
        endpoints.modifiers(box.id),
        modifier,
      )
      .then(({ id }) => {
        box.store.setState({
          queue: {
            ...box.state.queue,
            [id]: {
              id,
              modifier,
              createdAt: Date.now(),
              attempts: 0,
              status: 'pending',
            },
          },
        })
        this.pending.set(id, { box, finish, onFailure })
        const early = this.early.get(id)
        if (early) {
          this.early.delete(id)
          this.status(early)
        }
        return id
      })
      .catch((e) => {
        // A pristine editor has no provider draft. Its discard is complete
        // when the service confirms that this specific resource is absent.
        if (
          modifier.type === 'discardDraft' &&
          e instanceof ApiError &&
          e.status === 404 &&
          e.message === '{"error":"Draft not found"}'
        ) {
          inverse.length = 0
          finish(true)
          return 'absent:' + modifier.draftId
        }
        finish(false)
        onFailure(e)
        return undefined
      })
    const cancellableSend =
      modifier.type === 'sendDraft' && !!modifier.undoUntil
    const ticket = {
      submitted,
      settled,
      expires,
      get canUndo() {
        return !failed && (inverse.length > 0 || cancellableSend)
      },
      undo: async () => {
        if (
          undone ||
          Date.now() > expires ||
          (!inverse.length && !cancellableSend)
        )
          return false
        undone = true
        const id = await submitted
        if (!id || failed) return false
        if (cancellableSend && box.state.queue[id]?.status !== 'done') {
          try {
            const result = await this.cancel(box.id, id)
            if (result.cancelled) {
              this.status({
                type: 'modifier.status',
                id,
                status: result.status,
                error: result.lastError,
              })
              return true
            }
          } catch (e) {
            if (!(e instanceof ApiError && e.status === 409)) {
              box.error(e)
              return false
            }
          }
        }
        if (cancellableSend) return false
        for (const m of inverse)
          if (!(await this.dispatchModifier(m).submitted)) return false
        return true
      },
    }
    if (ticket.canUndo) this.lastUndo = ticket
    return ticket
  }
}
