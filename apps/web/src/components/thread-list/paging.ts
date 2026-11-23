import type { ListId } from '@ultrahuman/core'
import type { Mailbox } from '../../data/store'

/** Join an in-flight fetch instead of spinning when the list is prefetching. */
export async function loadRemaining(
  box: Mailbox,
  listId: ListId,
  active: () => boolean,
) {
  while (active()) {
    const list = box.list(listId)
    if (list.error) return false
    if (list.pending) {
      await new Promise<void>((resolve) => {
        const off = box.store.subscribe(() => {
          if (!box.list(listId).pending) {
            off()
            resolve()
          }
        })
      })
    } else if (list.cursor) {
      await box.load(listId, 'more')
    } else return true
  }
  return false
}
