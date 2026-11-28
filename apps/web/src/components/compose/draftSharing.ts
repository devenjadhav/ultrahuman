import type {
  Account,
  Draft,
  DraftShareResponse,
  EmailAddress,
} from '@ultrahuman/core'
import { ApiError } from '../../data/api/client'
import { endpoints } from '../../data/api/endpoints'
import type { Mailbox } from '../../data/store'

export function draftSharePath(
  accountId: string,
  threadId: string,
  draftId: string,
) {
  return (
    'users/' +
    encodeURIComponent(accountId) +
    '/threads/' +
    encodeURIComponent(threadId) +
    '/messages/' +
    encodeURIComponent(draftId)
  )
}

export async function persistedThreadId(box: Mailbox, draftId: string) {
  const drafts = await box.api.get<Draft[]>(endpoints.drafts(box.id))
  const draft = drafts.find((d) => d.id === draftId)
  if (!draft) throw new ApiError(404, 'Draft not found')
  return draft.threadId ?? 'draft:' + draftId
}

export async function writeDraftShare(
  box: Mailbox,
  account: Account,
  draftId: string,
  threadId: string,
  add?: EmailAddress[],
) {
  function write(id: string) {
    const path = draftSharePath(account.id, id, draftId)
    return add
      ? box.api.post<DraftShareResponse>(endpoints.shareDraft(box.id), {
          path,
          name: account.displayName || account.email,
          add,
        })
      : box.api.post<DraftShareResponse>(endpoints.unshareDraft(box.id), {
          path,
        })
  }
  let result: DraftShareResponse
  try {
    result = await write(threadId)
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error
    // Gmail may have assigned a thread while the participant picker was open.
    const current = await persistedThreadId(box, draftId)
    if (current === threadId) throw error
    threadId = current
    result = await write(threadId)
  }
  return { threadId, container: result.container }
}
