import type { Notice, NoticeEvent } from './native-api'
type Event = 'NOTIFICATION_CLICKED' | 'NOTIFICATION_ACTION' | 'NOTIFICATION_CLOSED'
interface Handle {
  close(): void
  show(): void
}
export class Notifications {
  private entries = new Map<string, Handle>()
  constructor(
    private create: (notice: Notice, emit: (event: Event, action?: number) => void) => Handle,
    private route: (owner: string, event: Event, data: NoticeEvent) => void,
  ) {}
  put(owner: string, notice: Notice, update: boolean) {
    const key = JSON.stringify([owner, notice.id])
    if (update && !this.entries.has(key)) return
    this.clear(owner, notice.id)
    const handle = this.create(notice, (event, action) => {
      if (this.entries.get(key) !== handle) return
      if (event === 'NOTIFICATION_CLOSED') this.entries.delete(key)
      this.route(owner, event, {
        id: notice.id,
        accountId: notice.accountId,
        threadId: notice.threadId,
        action,
      })
    })
    this.entries.set(key, handle)
    handle.show()
  }
  clear(owner: string, id: string) {
    const key = JSON.stringify([owner, id])
    const old = this.entries.get(key)
    this.entries.delete(key)
    old?.close()
  }
}
