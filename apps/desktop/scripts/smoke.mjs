// Run under a display (xvfb-run on Linux) after building the app.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import electron from 'electron'

const root = await mkdtemp(path.join(os.tmpdir(), 'uh-smoke-'))
const profile = path.join(root, 'profile')
const fixture = path.join(root, 'server')
await mkdir(path.join(fixture, 'dist'), { recursive: true })
await writeFile(
  path.join(fixture, 'dist/index.js'),
  `
  require('node:http').createServer((req,res) => {
    res.writeHead(req.url === '/api/health' ? 200 : 404); res.end('{}')
  }).listen(Number(process.env.ULTRAHUMAN_PORT), '127.0.0.1')
`,
)
const portPicker = createServer().listen(0, '127.0.0.1')
await once(portPicker, 'listening')
const port = portPicker.address().port
await new Promise((resolve) => portPicker.close(resolve))
const binary = process.env.ULTRAHUMAN_SMOKE_BINARY
const service = process.env.ULTRAHUMAN_SMOKE_SERVER_DIR || (binary ? '' : fixture)
const proc = spawn(
  binary || electron,
  [
    ...(binary ? [] : ['.']),
    '--user-data-dir=' + profile,
    '--remote-debugging-port=0',
    ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
  ],
  {
    env: {
      ...process.env,
      ULTRAHUMAN_WEB_URL: '',
      ULTRAHUMAN_SERVER_DIR: service,
      ULTRAHUMAN_DATA_DIR: path.join(root, 'mail'),
      ULTRAHUMAN_PORT: String(port),
    },
    stdio: ['ignore', 'ignore', 'pipe'],
    detached: process.platform !== 'win32',
  },
)
let log = ''
proc.stderr.on('data', (chunk) => {
  log = (log + chunk).slice(-6000)
})
const closed = once(proc, 'exit')
const sockets = []
async function until(test) {
  const end = Date.now() + 18000
  while (Date.now() < end) {
    if (proc.exitCode !== null) throw new Error('Electron exited: ' + log)
    const value = await test()
    if (value) return value
    await delay(100)
  }
  throw new Error('Timed out: ' + log)
}
async function connect(target) {
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  sockets.push(socket)
  await once(socket, 'open')
  let id = 0
  const pending = new Map()
  socket.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data)
    const done = pending.get(msg.id)
    if (done) {
      pending.delete(msg.id)
      done(msg)
    }
  })
  const call = async (method, params) => {
    const seq = ++id
    const result = new Promise((resolve) => pending.set(seq, resolve))
    socket.send(JSON.stringify({ id: seq, method, params }))
    const msg = await result
    assert.ok(!msg.error, JSON.stringify(msg.error))
    return msg.result
  }
  return {
    call,
    async eval(expression) {
      const data = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      assert.ok(!data.exceptionDetails, JSON.stringify(data.exceptionDetails))
      return data.result.value
    },
  }
}
try {
  const debugPort = await until(
    async () =>
      (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0],
  )
  const targets = async () => (await fetch('http://127.0.0.1:' + debugPort + '/json/list')).json()
  const chrome = await connect(
    await until(async () => (await targets()).find((t) => t.url.endsWith('/tabs.html'))),
  )
  const mail = await connect(
    await until(async () => (await targets()).find((t) => t.url.endsWith('/placeholder.html'))),
  )
  await until(() => chrome.eval("document.querySelectorAll('.Tabs-tab').length === 1"))
  assert.equal(await mail.eval('window.NativeApi.getServerBaseUrl()'), 'http://127.0.0.1:' + port)
  await mail.eval("window.NativeApi.setAccount({id:'personal',email:'Personal',color:'#aed8ea'})")
  await mail.eval("window.NativeApi.setTabTitle('Personal (3)')")
  await mail.eval('window.NativeApi.setZoom(1.2)')
  await until(() =>
    mail.eval("document.documentElement.style.getPropertyValue('--native-tabbar-height') === '34px'"),
  )
  await mail.eval('window.NativeApi.setZoom(1)')
  await chrome.eval("document.querySelector('.Tabs-add').click()")
  await until(() => chrome.eval("document.querySelectorAll('.Tabs-tab').length === 2"))
  await chrome.eval("document.querySelector('.Tabs-tab').click()")
  await until(() =>
    chrome.eval("document.querySelector('[aria-selected=true]')?.textContent.includes('Personal (3)')"),
  )
  const shot = await chrome.call('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width: await chrome.eval('innerWidth'), height: 41, scale: 1 },
  })
  await mkdir('.smoke', { recursive: true })
  await writeFile('.smoke/tab-bar.png', Buffer.from(shot.data, 'base64'))
  await mail.eval("window.NativeApi.openExternal('ultrahuman://thread/personal/test-thread')")
  await until(() => mail.eval("document.querySelector('#route').textContent.includes('test-thread')"))
  await chrome.eval('setTimeout(() => window.Strip.act("closeWindow"),50)')
  const [code] = await Promise.race([
    closed,
    delay(5000, null, { ref: false }).then(() => {
      throw new Error('Shutdown timeout')
    }),
  ])
  assert.equal(code, 0)
  const saved = JSON.parse(await readFile(path.join(profile, 'desktop-session.json'), 'utf8'))
  assert.equal(saved.windows[0].tabs.length, 2)
  assert.equal(saved.windows[0].tabs[0].account.id, 'personal')
  await assert.rejects(fetch('http://127.0.0.1:' + port + '/api/health'))
  console.log(
    'Electron boot, child health/shutdown, account strip, title IPC, deep link and session save passed.',
  )
} finally {
  for (const s of sockets) s.close()
  if (proc.exitCode === null && proc.signalCode === null) {
    proc.kill()
    await closed
  }
  await rm(root, { recursive: true, force: true })
}
