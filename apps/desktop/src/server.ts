import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export type Status = 'stopped' | 'checking' | 'starting' | 'external' | 'ready' | 'backoff'
interface Child {
  exited: boolean
  stop(): Promise<void>
}
interface Dependencies {
  probe(): Promise<'healthy' | 'occupied' | 'free'>
  launch(): Child
  pause(ms: number, signal: AbortSignal): Promise<void>
}
export class ServerLifecycle {
  status: Status = 'stopped'
  private controller?: AbortController
  private running?: Promise<void>
  constructor(private io: Dependencies) {}
  start() {
    if (this.running) return
    this.controller = new AbortController()
    this.running = this.run(this.controller.signal).finally(() => {
      this.running = undefined
      this.status = 'stopped'
    })
  }
  async stop() {
    this.controller?.abort()
    await this.running
  }
  async waitReady() {
    for (let i = 0; i < 100; i++) {
      if (this.status === 'ready' || this.status === 'external') return
      if (this.status === 'stopped') break
      await delay(100)
    }
    throw new Error('Sync service did not become healthy')
  }
  private async run(signal: AbortSignal) {
    let retry = 500
    while (!signal.aborted) {
      let child: Child | undefined
      try {
        this.status = 'checking'
        let probe = await this.io.probe()
        if (signal.aborted) break
        if (probe === 'free') {
          this.status = 'starting'
          child = this.io.launch()
          for (let i = 0; i < 100 && !child.exited && !signal.aborted; i++) {
            probe = await this.io.probe()
            if (probe === 'healthy') break
            await this.io.pause(200, signal)
          }
        }
        if (probe === 'healthy') {
          this.status = child ? 'ready' : 'external'
          let healthyPolls = 0
          while (!signal.aborted && !child?.exited) {
            await this.io.pause(1000, signal)
            if ((await this.io.probe()) !== 'healthy') break
            if (++healthyPolls >= 10) retry = 500
          }
        }
      } catch (err) {
        if (!signal.aborted) console.warn('Sync service:', err)
      } finally {
        await child?.stop()
      }
      if (!signal.aborted) {
        this.status = 'backoff'
        await this.io.pause(retry, signal).catch(() => {})
        retry = Math.min(30000, retry * 2)
      }
    }
  }
}
export function serverAt(port: number, dir: string, packaged: boolean) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid ULTRAHUMAN_PORT')
  const base = 'http://127.0.0.1:' + port
  const lifecycle = new ServerLifecycle({
    async probe() {
      try {
        const res = await fetch(base + '/api/health', { signal: AbortSignal.timeout(800), redirect: 'error' })
        await res.body?.cancel()
        return res.ok ? 'healthy' : 'occupied'
      } catch {
        return new Promise((resolve) => {
          const socket = net.connect(port, '127.0.0.1')
          const finish = (value: 'occupied' | 'free') => {
            socket.destroy()
            resolve(value)
          }
          socket.once('connect', () => finish('occupied')).setTimeout(500, () => finish('occupied'))
          socket.once('error', (err: NodeJS.ErrnoException) =>
            finish(err.code === 'ECONNREFUSED' ? 'free' : 'occupied'),
          )
        })
      }
    },
    pause: (ms, signal) => delay(ms, undefined, { signal }),
    launch() {
      const built = path.join(dir, 'dist', 'index.js')
      const runtime = path.join(dir, 'bin', process.platform === 'win32' ? 'node.exe' : 'node')
      const node = process.env.ULTRAHUMAN_NODE ?? (packaged && existsSync(runtime) ? runtime : 'node')
      const compiled = existsSync(built)
      if (!compiled && packaged) throw new Error('Missing sync service at ' + built)
      // Invoke npm through node on Windows so paths never pass through cmd.exe.
      const npm = process.env.npm_execpath
      const bin = compiled || npm ? node : 'npm'
      const args = compiled ? [built] : [...(npm ? [npm] : []), 'run', 'dev', '-w', '@ultrahuman/server']
      const proc = spawn(bin, args, {
        cwd: dir,
        env: { ...process.env, ULTRAHUMAN_PORT: String(port), PORT: String(port) },
        stdio: 'inherit',
        detached: process.platform !== 'win32',
        windowsHide: true,
      })
      let exited = false
      const done = new Promise<void>((resolve) => {
        const finish = () => {
          exited = true
          resolve()
        }
        proc.once('error', finish).once('exit', finish)
      })
      return {
        get exited() {
          return exited
        },
        async stop() {
          if (!proc.pid) return
          if (process.platform === 'win32') {
            if (!exited)
              await new Promise<void>((resolve) => {
                spawn('taskkill', ['/pid', String(proc.pid), '/t', '/f'], { windowsHide: true })
                  .once('close', () => resolve())
                  .once('error', () => resolve())
              })
          } else {
            const kill = (sig: NodeJS.Signals) => {
              try {
                process.kill(-proc.pid!, sig)
              } catch {}
            }
            kill('SIGTERM')
            await Promise.race([done, delay(1200)])
            kill('SIGKILL')
          }
        },
      }
    },
  })
  return { base, lifecycle }
}
