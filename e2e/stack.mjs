import { fork, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { expect } from '@playwright/test'
import { createServer as vite } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const host = '127.0.0.1'
async function bind(server, port = 0) {
  server.listen(port, host)
  await once(server, 'listening')
  return server.address().port
}
export const headers = { authorization: 'Bearer e2e' }
export async function checked(url, init) {
  const res = await fetch(url, init)
  if (!res.ok) throw Error(res.status + ' ' + await res.text())
  return res
}
async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode) return
  const closed = once(child, 'exit')
  child.kill()
  const timer = setTimeout(() => child.kill('SIGKILL'), 3000)
  try { await closed } finally { clearTimeout(timer) }
}
export default async function setup() {
  const dir = await mkdtemp(join(tmpdir(), 'uh-e2e-'))
  let service, mock, web, fake, control, account, logs = '', generation = 0
  function capture(child, name) {
    for (const stream of [child.stdout, child.stderr])
      stream.on('data', chunk => { logs = (logs + name + ' ' + chunk).slice(-200000) })
  }
  async function close() {
    control?.close()
    await Promise.all([web?.close(), fake?.close(), stop(service), stop(mock)])
    await rm(dir, { recursive: true, force: true })
  }
  try {
    mock = fork(join(root, 'e2e/mock.mjs'), [], { silent: true, execArgv: ['--import', 'tsx'] })
    capture(mock, 'gmail')
    const [gmail] = await once(mock, 'message', { signal: AbortSignal.timeout(10000) })
    const probe = createServer()
    const port = await bind(probe, Number(process.env.E2E_SERVER_PORT ?? 0))
    await new Promise(resolve => probe.close(resolve))
    const server = 'http://' + host + ':' + port
    async function reset() {
      await stop(service)
      logs = ''
      await checked(gmail + '/admin/reset', { method: 'POST', headers })
      service = spawn(process.execPath, ['--import', 'tsx', 'apps/server/src/mock.ts'], {
        cwd: root, env: { ...process.env, GOOGLE_API_ORIGIN_OVERRIDE: gmail,
          ULTRAHUMAN_PORT: String(port), ULTRAHUMAN_POLL_MS: '1000',
          ULTRAHUMAN_DATA_DIR: join(dir, String(++generation)) },
      })
      capture(service, 'sync')
      await expect.poll(async () => fetch(server + '/api/health').then(r => r.ok, () => false)).toBe(true)
      const start = await (await checked(server + '/api/accounts/google/start', { method: 'POST' })).json()
      const cb = new URL('/oauth2/callback', server)
      cb.searchParams.set('code', 'demo-code')
      cb.searchParams.set('state', new URL(start.url).searchParams.get('state'))
      await checked(cb)
      account = (await (await checked(server + '/api/accounts')).json())[0].id
      await expect.poll(async () => (await (await checked(server + '/api/' + account + '/lists/inbox')).json()).threads.length).toBeGreaterThan(0)
    }
    await reset()
    async function renderer(isFake) {
      const socket = createServer()
      const webPort = await bind(socket, Number((isFake ? 0 : process.env.E2E_WEB_PORT) || 0))
      await new Promise(resolve => socket.close(resolve))
      const proxy = { target: server, changeOrigin: true, ws: true, headers: { origin: server } }
      const instance = await vite({ root: join(root, 'apps/web'), logLevel: 'error',
        cacheDir: join(dir, isFake ? 'vite-fake' : 'vite'),
        define: { 'import.meta.env.VITE_ULTRAHUMAN_SERVER_URL': 'window.location.origin',
          'import.meta.env.VITE_ULTRAHUMAN_FAKE': JSON.stringify(isFake ? '1' : '0') },
        server: { host, port: webPort, strictPort: true,
          hmr: false, proxy: { '/api': proxy, '/events': proxy } } })
      await instance.listen()
      return instance
    }
    web = await renderer(false)
    fake = await renderer(true)
    const token = randomUUID()
    control = createServer(async (req, res) => {
      try {
        if (req.headers.authorization !== token) { res.writeHead(403).end(); return }
        if (req.url === '/reset' && req.method === 'POST') await reset()
        if (req.url === '/fault' && req.method === 'POST') { mock.send('fault'); await once(mock, 'message') }
        res.end(req.url === '/logs' ? logs : account)
      } catch (e) { res.writeHead(500).end(String(e) + '\n' + logs) }
    })
    process.env.E2E_STACK = JSON.stringify({ gmail, server, account, token,
      web: web.resolvedUrls.local[0], fake: fake.resolvedUrls.local[0],
      control: 'http://' + host + ':' + await bind(control) })
    return close
  } catch (error) { console.error(logs); await close(); throw error }
}
