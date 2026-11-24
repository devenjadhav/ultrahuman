import type { Modifiers } from '../data/modifiers'

export interface CommandArgument {
  value?: string
  at?: number | null
  onlyIfNoReply?: boolean
  create?: boolean
  link?: boolean
  key?: string
}
export interface AppIntent {
  type: 'command'
  undoNotice?: {
    ticket: ReturnType<Modifiers['dispatchModifier']>
    dismissReader?: boolean
    text: string
  }
  id: string
  accountId: string
  threadIds: readonly string[]
  draftId?: string
  messageId?: string
  region: string
  argument?: CommandArgument
}
const listeners = new Set<(intent: AppIntent) => void>()
export function onAppIntent(listener: (intent: AppIntent) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export function emitIntent(intent: AppIntent) {
  if (!listeners.size) console.debug('[Ultrahuman command]', intent.id)
  listeners.forEach((listener) => listener(intent))
}
