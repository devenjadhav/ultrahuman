import type { Draft, Modifier } from '@ultrahuman/core'
import { endpoints } from '../../data/api/endpoints'
import type { Mailbox } from '../../data/store'
import type { Modifiers } from '../../data/modifiers'

type Dispatch = Modifiers['dispatchModifier']
type Phase =
  | 'editing'
  | 'saving'
  | 'waiting'
  | 'sending'
  | 'undoing'
  | 'undone'
  | 'sent'
  | 'failed'
function completed(box: Mailbox, id: string) {
  return new Promise<void>((resolve, reject) => {
    function check() {
      const job = box.state.queue[id]
      if (job?.status === 'done') {
        off()
        resolve()
      }
      if (job?.status === 'failed') {
        off()
        reject(Error(job.lastError))
      }
    }
    const off = box.store.subscribe(check)
    check()
  })
}
export class DraftSend {
  phase: Phase = 'editing'
  error = ''
  private attempt = 0
  private listeners = new Set<() => void>()
  private timer?: ReturnType<typeof setTimeout>
  private ticket?: ReturnType<Dispatch>
  private undoResult?: Promise<boolean>
  private instant?: () => void
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  snapshot = () => this.phase
  set(phase: Phase) {
    this.phase = phase
    this.listeners.forEach((f) => f())
  }
  get canUndo() {
    return (
      this.phase === 'saving' ||
      this.phase === 'waiting' ||
      (this.phase === 'sending' &&
        !!this.ticket?.canUndo &&
        Date.now() < this.ticket.expires)
    )
  }
  undo = async () => {
    if (!this.canUndo) return
    clearTimeout(this.timer)
    this.instant = undefined
    if (this.phase === 'waiting' || this.phase === 'saving') {
      this.attempt++
      this.set('undone')
      return
    }
    this.set('undoing')
    this.undoResult = this.ticket!.undo().catch(() => false)
    if (await this.undoResult) {
      this.attempt++
      this.set('undone')
    } else {
      this.error = 'Undo Send failed due to poor internet connectivity…'
      this.set('sending')
    }
  }
  sendNow = () => {
    clearTimeout(this.timer)
    this.instant?.()
  }
  async start(
    draft: Draft,
    box: Mailbox,
    dispatch: Dispatch,
    save: (d: Draft) => void,
    flush: () => Promise<void>,
    after: Modifier[],
  ) {
    if (!['editing', 'undone', 'failed'].includes(this.phase)) return
    const attempt = ++this.attempt
    this.error = ''
    this.ticket = undefined
    this.undoResult = undefined
    this.set('saving')
    try {
      save(draft)
      const saved = box.state.drafts[draft.id]
      await flush()
      if (attempt !== this.attempt) return
      // flush resolves after submission even on failure. Check the specific save.
      const job = Object.values(box.state.queue).find(
        (j) => j.modifier.type === 'saveDraft' && j.modifier.draft === saved,
      )
      if (!job) throw Error('Sorry! Failed to save draft.')
      await completed(box, job.id)
    } catch {
      if (attempt !== this.attempt) return
      this.error = 'Sorry! Failed to save draft.'
      this.set('failed')
      return
    }
    if (attempt !== this.attempt) return
    const reminder = after.find((m) => m.type === 'remind')
    if (reminder && !reminder.threadIds.length) {
      // Gmail allocates the thread when it acknowledges the first saveDraft.
      try {
        const persisted = await box.api.get<Draft[]>(endpoints.drafts(box.id))
        const threadId = persisted.find((d) => d.id === draft.id)?.threadId
        if (!threadId) throw Error()
        reminder.threadIds = [threadId]
      } catch {
        if (attempt !== this.attempt) return
        this.error =
          'A thread for this reminder is not available yet. Try again or remove the reminder.'
        this.set('failed')
        return
      }
    }
    if (attempt !== this.attempt) return
    const deliver = async () => {
      if (this.phase !== 'waiting') return
      this.instant = undefined
      if (draft.scheduledSendAt && draft.scheduledSendAt <= Date.now()) {
        this.error = 'Selected time has passed. Please pick a new time to send.'
        this.set('failed')
        return
      }
      try {
        this.ticket = dispatch({
          type: 'sendDraft',
          draftId: draft.id,
          accountId: draft.accountId,
          sendAt: draft.scheduledSendAt,
        })
        this.set('sending')
        const id = await this.ticket.submitted
        if (!id) throw Error()
        await completed(box, id)
        const remaining = this.ticket.expires - Date.now()
        if (this.ticket.canUndo && remaining > 0)
          await new Promise((resolve) => setTimeout(resolve, remaining))
        await this.undoResult
      } catch {
        await this.undoResult
        if (attempt !== this.attempt) return
        this.error =
          'Sending failed. Please check your connection and try again shortly.'
        this.set('failed')
        return
      }
      if (attempt !== this.attempt || this.snapshot() !== 'sending') return
      for (const modifier of after) dispatch(modifier)
      this.set('sent')
    }
    this.instant = () => {
      void deliver()
    }
    this.set('waiting')
    this.timer = setTimeout(this.instant, 10000)
  }
}
const sends = new WeakMap<Mailbox, Map<string, DraftSend>>()
export function senderFor(box: Mailbox, id: string) {
  let map = sends.get(box)
  if (!map) {
    map = new Map()
    sends.set(box, map)
  }
  let send = map.get(id)
  if (!send) {
    send = new DraftSend()
    map.set(id, send)
  }
  return send
}
