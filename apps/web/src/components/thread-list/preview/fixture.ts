import { fakeServer } from '../../../data/dev/fakeServer'
import { endpoints } from '../../../data/api/endpoints'
import type { Modifier } from '@ultrahuman/core'
import { loadRemaining } from '../paging'

export async function previewMailbox(empty = false) {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo')
  const modify = (m: Modifier) => box.api.post(endpoints.modifiers(box.id), m)
  if (empty) {
    await box.load('inbox', 'first')
    await loadRemaining(box, 'inbox', () => true)
    await modify({
      type: 'modifyLabels',
      accountId: box.id,
      threadIds: box.list('inbox').ids,
      add: [],
      remove: ['INBOX'],
    })
    await box.load('inbox', 'refresh')
  } else {
    await modify({
      type: 'modifyLabels',
      accountId: box.id,
      threadIds: ['t49'],
      add: ['DRAFT'],
      remove: ['INBOX'],
    })
    await modify({
      type: 'snooze',
      accountId: box.id,
      threadIds: ['t47'],
      until: Date.now() + 86400000,
    })
  }
  return runtime
}
