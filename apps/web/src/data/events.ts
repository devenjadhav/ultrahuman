import type { ServerEvent } from '@ultrahuman/core'
import { endpoints } from './api/endpoints'
export class EventBus {
  private listeners = new Set<(e: ServerEvent) => void>()
  subscribe(fn: (e: ServerEvent) => void) {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  emit = (event: ServerEvent) => {
    for (const fn of this.listeners) fn(event)
  }
}
export function connect(
  base: string,
  bus: EventBus,
  recover: () => void,
  open = (url: string) => new WebSocket(url),
) {
  const url = new URL(endpoints.events, base)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  let stopped = false,
    attempt = 0,
    opened = false,
    socket: WebSocket,
    retry: ReturnType<typeof setTimeout>,
    heartbeat: ReturnType<typeof setInterval>
  function start() {
    socket = open(url.href)
    socket.onopen = () => {
      attempt = 0
      if (opened) recover()
      opened = true
      heartbeat = setInterval(() => {
        if (socket.readyState === 1)
          socket.send(JSON.stringify({ type: 'ping' }))
      }, 30000)
    }
    socket.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data)
        if (event?.type) bus.emit(event)
      } catch {
        /* Ignore malformed frames. */
      }
    }
    socket.onclose = () => {
      clearInterval(heartbeat)
      if (!stopped)
        retry = setTimeout(start, Math.min(30000, 500 * 2 ** attempt++))
    }
    socket.onerror = () => socket.close()
  }
  start()
  return () => {
    stopped = true
    clearTimeout(retry)
    clearInterval(heartbeat)
    socket.close()
  }
}
