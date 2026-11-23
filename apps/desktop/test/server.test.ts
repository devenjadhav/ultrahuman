import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ServerLifecycle } from '../src/server'
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve()
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, ms)
    signal.addEventListener('abort', finish, { once: true })
  })
beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())
it('attaches to a healthy existing service without owning its shutdown', async () => {
  const launch = vi.fn()
  const server = new ServerLifecycle({ probe: async () => 'healthy', launch, pause })
  server.start()
  await vi.advanceTimersByTimeAsync(0)
  await server.waitReady()
  expect(server.status).toBe('external')
  await server.stop()
  expect(launch).not.toHaveBeenCalled()
})
it('waits out an occupied port without spawning', async () => {
  const launch = vi.fn()
  const server = new ServerLifecycle({ probe: async () => 'occupied', launch, pause })
  server.start()
  await vi.advanceTimersByTimeAsync(2500)
  expect(server.status).toBe('backoff')
  expect(launch).not.toHaveBeenCalled()
  await server.stop()
})
it('waits for health, reaps the crashed child, backs off and stops the replacement', async () => {
  let healthy = false
  const children: { exited: boolean; stop: ReturnType<typeof vi.fn> }[] = []
  const server = new ServerLifecycle({
    probe: async () => (healthy ? 'healthy' : 'free'),
    pause,
    launch: () => {
      const child = { exited: false, stop: vi.fn(async () => {}) }
      children.push(child)
      return child
    },
  })
  server.start()
  await vi.advanceTimersByTimeAsync(0)
  expect(server.status).toBe('starting')
  healthy = true
  await vi.advanceTimersByTimeAsync(200)
  expect(server.status).toBe('ready')
  children[0]!.exited = true
  healthy = false
  await vi.advanceTimersByTimeAsync(1000)
  expect(server.status).toBe('backoff')
  expect(children[0]!.stop).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(499)
  expect(children).toHaveLength(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(children).toHaveLength(2)
  await server.stop()
  expect(children[1]!.stop).toHaveBeenCalledOnce()
  expect(server.status).toBe('stopped')
})
