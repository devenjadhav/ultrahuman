import { useEffect, useRef, useState } from 'react'
import type {
  Account,
  Draft,
  DraftShareState,
  EmailAddress,
} from '@ultrahuman/core'
import { ApiError } from '../../data/api/client'
import { useMailbox, useThreadRow } from '../../data/hooks'
import { persistedThreadId, writeDraftShare } from './draftSharing'

export function useDraftSharing(
  account: Account,
  draft: Draft,
  persist: () => Promise<boolean>,
  onConflict: () => void,
) {
  const box = useMailbox()
  const synthetic = 'draft:' + draft.id
  const [resolved, setResolved] = useState<string>()
  const threadId = resolved ?? draft.threadId ?? synthetic
  const thread = useThreadRow(threadId)
  const container = thread?.meta.draftShares?.find(
    (s) => s.draftId === draft.id,
  )
  const [acknowledged, setAcknowledged] = useState<DraftShareState>()
  const [notice, setNotice] = useState<{ text: string; undo?: () => void }>()
  const [absent, setAbsent] = useState(false)
  const [pending, setPending] = useState<boolean>()
  const writing = useRef(false)
  const mounted = useRef(false)
  const retryNotice = useRef<string>()
  const initial = useRef(box.state.drafts[draft.id])
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (retryNotice.current) box.dismissError(retryNotice.current)
    }
  }, [box])

  // A cold compose route has only the draft. Its synthetic thread can also
  // disappear when Gmail assigns the provider ID after the first save.
  const needsProjection =
    !!(initial.current || acknowledged) && !thread?.messages
  useEffect(() => {
    if (!needsProjection) return
    let active = true
    box.backgroundRead('draft-share:' + draft.id, async () => {
      if (!active) return
      const id = threadId
      try {
        box.invalidateDetail(id)
        await box.detail(id)
      } catch (error) {
        if (!active) return
        if (!(error instanceof ApiError) || error.status !== 404) throw error
        // An unsaved replacement has neither a compose record nor a thread.
        // A draft saved locally can also precede its first thread projection.
        let current: string | undefined
        try {
          current = await persistedThreadId(box, draft.id)
        } catch (readError) {
          if (!(readError instanceof ApiError) || readError.status !== 404)
            throw readError
        }
        if (!active) return
        if (current && current !== id) setResolved(current)
        else setAbsent(true)
      }
    })
    return () => {
      active = false
    }
  }, [box, draft.id, needsProjection, threadId])

  async function write(add?: EmailAddress[]) {
    if (writing.current || !mounted.current) return
    writing.current = true
    setNotice(undefined)
    setPending(!!add)
    if (retryNotice.current) box.dismissError(retryNotice.current)
    try {
      if (!(await persist())) return
      const result = await writeDraftShare(
        box,
        account,
        draft.id,
        threadId,
        add,
      )
      const id = result.threadId
      setResolved(id)
      setAcknowledged(result.container)
      const row = box.state.threads[id]
      if (row) {
        const draftShares = [
          ...(row.meta.draftShares ?? []).filter((s) => s.draftId !== draft.id),
          result.container,
        ]
        box.ingest([
          {
            ...row,
            meta: {
              ...row.meta,
              draftShares,
              sharedDraft: draftShares.some((s) => s.status === 'team-shared'),
            },
          },
        ])
      }
      const previous = container ?? acknowledged
      setNotice({
        text: add ? 'Draft and conversation shared.' : 'Stopped sharing draft.',
        undo:
          !add && previous?.status === 'team-shared'
            ? () => void write(previous.participants)
            : undefined,
      })
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const id = await persistedThreadId(box, draft.id).catch(() => threadId)
        setResolved(id)
        box.invalidateDetail(id)
        await box.detail(id).catch(() => undefined)
        if (mounted.current) onConflict()
        return
      }
      if (mounted.current)
        retryNotice.current = box.reportRetryableError(
          'Sorry! Something went wrong.',
          () => void write(add),
        )
    } finally {
      writing.current = false
      setPending(undefined)
    }
  }
  return {
    notice,
    dismiss: () => setNotice(undefined),
    shared:
      pending ?? (thread ? container : acknowledged)?.status === 'team-shared',
    writing: pending !== undefined,
    pending:
      pending !== undefined ||
      (needsProjection && !acknowledged && !thread && !absent),
    draftOnly:
      thread?.messages?.every((m) => m.isDraft) ?? draft.kind === 'new',
    write,
  }
}
