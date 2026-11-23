import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  Notification,
  powerMonitor,
  screen,
  session,
  shell,
} from 'electron'
import type { IpcMainInvokeEvent, WebContents } from 'electron'
import path from 'node:path'
import os from 'node:os'
import { statSync, statfsSync } from 'node:fs'
import { DesktopWindow, chromeUrl, trusted } from './window'
import type { WindowState } from './window'
import { Store } from './store'
import { blankTab } from './tabs'
import type { Tab } from './tabs'
import { emptyCompose, externalAllowed, parseLink } from './links'
import { serverAt } from './server'
import { menuTree } from './menu'
import { Notifications } from './notifications'
import { contextMenu, downloads, pdf, print, reveal } from './files'
import type { Account, Backdrop, Compose, DeepLink, Notice, Theme } from './native-api'
import { autoUpdater } from 'electron-updater'

const windows = new Set<DesktopWindow>()
const queued: DeepLink[] = []
const selectedDirs = new Set<string>()
let store: Store
let server: ReturnType<typeof serverAt>
let saving: NodeJS.Timeout | undefined
let quitting = false
let stopped = false
let started = false
const updateURL = process.env.ULTRAHUMAN_UPDATE_URL
const updates = !!updateURL && app.isPackaged
function focused() {
  return [...windows].find((w) => w.win.isFocused()) ?? [...windows].at(-1)
}
function owner(wc: WebContents) {
  for (const w of windows)
    for (const tab of w.tabs.items) if (w.views.get(tab.id)?.webContents === wc) return { w, tab, wc }
}
function save() {
  clearTimeout(saving)
  const regular = [...windows].filter((w) => !w.compose && !w.win.isDestroyed())
  if (regular.length) store.data.windows = regular.map((w) => w.snapshot())
  store.save()
}
function changed() {
  clearTimeout(saving)
  if (!quitting && started) saving = setTimeout(save, 180)
}
function create(state?: Partial<WindowState>, compose = false) {
  const w = new DesktopWindow(
    {
      changed,
      external: (link) => {
        void open(link).catch(console.warn)
      },
      attach(wc, win) {
        contextMenu(wc, win.win, (link) => {
          void open(link).catch(console.warn)
        })
      },
    },
    state,
    compose,
  )
  windows.add(w)
  w.win.on('close', () => {
    if (!quitting) save()
  })
  w.win.on('closed', () => {
    windows.delete(w)
    changed()
  })
  changed()
  return w
}
function front(w: DesktopWindow) {
  if (w.win.isMinimized()) w.win.restore()
  w.win.show()
  w.win.focus()
  w.sync(true)
}
function target(accountId?: string, original?: string) {
  const regular = [...windows].filter((w) => !w.compose)
  for (const w of regular) {
    const t = w.tabs.items.find((t) => t.id === original && (!accountId || t.account?.id === accountId))
    if (t) {
      w.tabs.select(t.id)
      front(w)
      return w
    }
  }
  for (const w of regular) {
    const t = w.tabs.items.find((t) => accountId && t.account?.id === accountId)
    if (t) {
      w.tabs.select(t.id)
      front(w)
      return w
    }
  }
  const w = regular.find((w) => w.win.isFocused()) ?? regular.at(-1) ?? create()
  if (accountId) {
    const tab = blankTab()
    tab.account = { id: accountId, email: '' }
    tab.title = accountId
    w.add(tab)
  }
  front(w)
  return w
}
function route(link: DeepLink) {
  if (!started) queued.push(link)
  else target(link.accountId).send('DEEP_LINK', link)
}
function receive(value: string) {
  const link = parseLink(value)
  if (link) route(link)
  return !!link
}
async function open(url: string) {
  if (!externalAllowed(url)) throw new Error('Unsupported URL scheme')
  if (receive(url)) return
  if (!/^(ultrahuman|mailto):/i.test(url)) await shell.openExternal(url)
}
function popout(tab: Tab, data: Compose = emptyCompose()) {
  const child = { ...blankTab(), title: 'Compose', account: tab.account, backdrop: { ...tab.backdrop } }
  create({ tabs: [child], selected: child.id }, true).send('DEEP_LINK', {
    ...data,
    type: 'compose',
    accountId: tab.account?.id,
  })
}
function downloadsDir() {
  const saved = store.data.directory
  if (saved && path.isAbsolute(saved)) {
    try {
      if (statSync(saved).isDirectory()) return saved
    } catch {}
  }
  return app.getPath('downloads')
}
const notices = new Notifications(
  (n, emit) => {
    const obj = new Notification({
      title: n.title,
      body: n.body,
      actions: (n.actions ?? []).map((text) => ({ type: 'button', text })),
    })
    obj
      .on('click', () => emit('NOTIFICATION_CLICKED'))
      .on('action', (_e, i) => emit('NOTIFICATION_ACTION', i))
      .on('close', () => emit('NOTIFICATION_CLOSED'))
    return obj
  },
  (id, event, data) => {
    if (event === 'NOTIFICATION_CLOSED') {
      for (const w of windows) {
        const t = w.tabs.items.find((t) => t.id === id)
        if (t) w.send(event, data, t)
      }
    } else {
      const w = target(data.accountId, id)
      w.send('DEEP_LINK', { type: 'thread', accountId: data.accountId, threadId: data.threadId })
      w.send(event, data)
    }
  },
)
const checkTheme = (value: Theme) =>
  ['snow', 'carbon', 'system', 'auto', 'origin-auto', 'light', 'dark'].includes(value)
function text(value: unknown, max = 4096) {
  if (typeof value !== 'string' || value.length > max) throw new Error('Invalid text')
  return value
}
function register() {
  type Context = NonNullable<ReturnType<typeof owner>>
  // Every channel is scoped to the registered local main frame. The two
  // preloads do not share a generic renderer-controlled dispatch primitive.
  function handle<A extends unknown[], R>(name: string, fn: (ctx: Context, ...args: A) => R) {
    ipcMain.handle(name, (e: IpcMainInvokeEvent, ...args) => {
      const ctx = owner(e.sender)
      if (!ctx || !e.senderFrame || e.senderFrame !== e.sender.mainFrame || !trusted(e.senderFrame.url))
        throw new Error('Unknown mail frame')
      return fn(ctx, ...(args as A))
    })
  }
  const chromeOwner = (e: Electron.IpcMainEvent) =>
    [...windows].find(
      (w) =>
        w.stripView?.webContents === e.sender &&
        e.senderFrame === e.sender.mainFrame &&
        e.senderFrame?.url === chromeUrl,
    )
  ipcMain.on('STRIP_ACTION', (e, action, id, target) => chromeOwner(e)?.act(action, id, target))
  ipcMain.on('FIND_IN_PAGE', (e, query, next, forward) =>
    chromeOwner(e)?.find(text(query), !!next, !!forward),
  )
  ipcMain.on('STOP_FIND_IN_PAGE', (e) => chromeOwner(e)?.endFind())
  let connectivity = ''
  ipcMain.on('CONNECTIVITY', (e, event) => {
    if (chromeOwner(e) && connectivity !== event && ['online', 'offline'].includes(event)) {
      connectivity = event
      broadcast('POWER_EVENT', event)
    }
  })
  handle('GET_SERVER_BASE_URL', async () => {
    await server.lifecycle.waitReady()
    return server.base
  })
  handle('GET_ACCOUNT', ({ tab }) => tab.account ?? null)
  handle('SH_SET_ACCOUNT', ({ w, tab }, acct: Account) => {
    tab.account = { id: text(acct.id), email: text(acct.email), color: acct.color && text(acct.color, 64) }
    tab.title = acct.email || tab.title
    w.sync()
  })
  handle('SH_SET_TAB_TITLE', ({ w, tab }, value) => {
    tab.title = text(value)
    w.sync()
  })
  handle('SH_SET_THEME', ({ w, tab }, theme: Theme) => {
    if (!checkTheme(theme)) throw new Error('Invalid theme')
    tab.backdrop.theme = theme
    w.sync()
  })
  handle('SH_UPDATE_BACKDROP_STATE', ({ w, tab }, data: Backdrop) => {
    if (data.theme && checkTheme(data.theme)) tab.backdrop.theme = data.theme
    tab.backdrop.isImageVisible = !!data.isImageVisible
    tab.backdrop.isOnboardingSplashActive = !!data.isOnboardingSplashActive
    w.sync()
  })
  handle('SH_SET_BADGE_TEXT', ({ w, tab }, value: string, png?: string) => {
    const image =
      process.platform === 'win32' &&
      value &&
      png &&
      png.startsWith('data:image/png;base64,') &&
      png.length < 65536
        ? nativeImage.createFromDataURL(png)
        : undefined
    w.setBadge(tab, text(value, 64), image)
  })
  for (const channel of ['CREATE_NOTIFICATION', 'UPDATE_NOTIFICATION'])
    handle(channel, ({ tab }, n: Notice) => {
      if (tab.account && tab.account.id !== n.accountId) throw new Error('Wrong account')
      for (const field of [n.id, n.title, n.body, n.accountId, n.threadId]) text(field, 16384)
      notices.put(tab.id, n, channel === 'UPDATE_NOTIFICATION')
    })
  handle('CLEAR_NOTIFICATION', ({ tab }, id) => notices.clear(tab.id, text(id)))
  handle('OPEN_EXTERNAL_URL', (_ctx, url) => open(text(url, 65536)))
  handle('SHOW_ITEM_IN_FOLDER', (_ctx, file) => reveal(text(file)))
  handle('PREVIEW_FILE', ({ w }, file: string, name?: string) => {
    if (!path.isAbsolute(file)) throw new Error('Expected an absolute file path')
    if (process.platform === 'darwin') w.win.previewFile(file, name)
    else reveal(file)
  })
  handle('GET_DOWNLOADS_LOCATION', downloadsDir)
  handle('SELECT_DOWNLOADS_LOCATION', async ({ w }) => {
    const res = await dialog.showOpenDialog(w.win, {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: downloadsDir(),
    })
    const dir = res.filePaths[0]
    if (res.canceled || !dir) return null
    selectedDirs.add(dir)
    return dir
  })
  handle('CHANGE_DOWNLOADS_LOCATION', (_ctx, dir: string) => {
    if (!selectedDirs.has(dir) && dir !== app.getPath('downloads') && dir !== downloadsDir())
      throw new Error('Choose the folder first')
    store.data.directory = dir
    changed()
  })
  handle('SH_ON_PRINT', ({ wc }) => print(wc))
  handle('SH_ON_PRINT_TO_PDF', ({ wc, w }) => pdf(wc, w.win))
  handle('SET_ZOOM_FACTOR', ({ w }, factor: number) => w.setZoom(factor))
  handle('GET_ZOOM_FACTOR', ({ w }) => w.zoom)
  handle('SET_SPELLCHECK_LANGUAGES', ({ wc }, languages: string[]) => {
    if (
      !Array.isArray(languages) ||
      !languages.every((l) => wc.session.availableSpellCheckerLanguages.includes(l))
    )
      throw new Error('Unknown spelling language')
    if (process.platform !== 'darwin') wc.session.setSpellCheckerLanguages(languages)
    store.data.languages = languages
    changed()
  })
  handle('GET_SYSTEM_INFO', ({ w }) => ({
    platform: process.platform,
    arch: process.arch,
    memoryBytes: os.totalmem(),
    cpuCount: os.cpus().length,
    scaleFactor: screen.getDisplayMatching(w.win.getBounds()).scaleFactor,
  }))
  handle('GET_SYSTEM_MEMORY', () => ({ total: os.totalmem(), free: os.freemem() }))
  handle('GET_SYSTEM_CPU', () => os.cpus())
  handle('GET_SYSTEM_DISPLAY', () => screen.getAllDisplays())
  handle('GET_SYSTEM_STORAGE', () => statfsSync(app.getPath('userData')))
  handle('SET_LOGIN_UUID', ({ tab }, uuid: string | null) => {
    tab.loginUuid = uuid === null ? undefined : text(uuid)
    changed()
  })
  handle('SET_PENDING_AUTH_PROVIDER', ({ tab }, v: string | null) => {
    tab.provider = v === null ? undefined : text(v)
    changed()
  })
  handle('POP_OUT_COMPOSE', ({ tab }, data?: Compose) => popout(tab, data))
}
function broadcast(channel: string, data: unknown) {
  for (const w of windows) for (const t of w.tabs.items) w.send(channel, data, t)
}
async function command(id: string) {
  const w = focused()
  switch (id) {
    case 'window':
      create()
      break
    case 'add':
      if (!w || w.compose) create()
      else w.add()
      break
    case 'closeTab':
      w?.close(w.tabs.selected)
      break
    case 'closeWindow':
      w?.win.close()
      break
    case 'compose':
      popout(w?.tabs.active ?? blankTab())
      break
    case 'next':
    case 'prev':
      if (w) {
        w.tabs.step(id === 'next' ? 1 : -1)
        w.sync(true)
      }
      break
    case 'reload':
      w?.current?.reload()
      break
    case 'fullscreen':
      w?.win.setFullScreen(!w.win.isFullScreen())
      break
    case 'dev':
      w?.current?.toggleDevTools()
      break
    case 'chromeDev':
      w?.stripView?.webContents.toggleDevTools()
      break
    case 'windowDev':
      w?.win.webContents.toggleDevTools()
      break
    case 'zoomIn':
    case 'zoomOut':
    case 'resetZoom':
      w?.setZoom(id === 'resetZoom' ? 1 : w.zoom * (id === 'zoomIn' ? 1.2 : 1 / 1.2))
      break
    case 'print':
      if (w?.current) w.current.send('SH_TRIGGER_PRINT')
      break
    case 'pdf':
      if (w?.current) await pdf(w.current, w.win)
      break
    case 'shortcuts':
      w?.send('KEYBOARD_SHORTCUTS')
      break
    case 'learn':
      await open('https://superhuman.com/mail')
      break
    case 'update':
      if (updates) await autoUpdater.checkForUpdatesAndNotify()
      break
    case 'mailto':
      app.setAsDefaultProtocolClient('mailto')
      installMenu()
      break
    case 'spellcheck':
      store.data.spellcheck = !store.data.spellcheck
      session.defaultSession.setSpellCheckerEnabled(store.data.spellcheck)
      changed()
      break
    case 'clear':
      if (
        (
          await dialog.showMessageBox({
            message: 'Clear browser cache and restart Ultrahuman?',
            buttons: ['Cancel', 'Clear and Restart'],
            defaultId: 0,
            cancelId: 0,
          })
        ).response === 1
      ) {
        await session.defaultSession.clearCache()
        app.relaunch()
        app.quit()
      }
      break
  }
}
function installMenu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate(
      menuTree(
        process.platform,
        (id) => {
          void command(id).catch(console.warn)
        },
        store.data.spellcheck,
        updates,
        app.isDefaultProtocolClient('mailto'),
      ),
    ),
  )
}
async function populateFirstWindow(w: DesktopWindow) {
  const initial = w.tabs.selected
  await server.lifecycle.waitReady()
  const res = await fetch(server.base + '/api/accounts', {
    signal: AbortSignal.timeout(2000),
    redirect: 'error',
  })
  if (!res.ok) return
  const accounts: unknown = await res.json()
  if (
    !Array.isArray(accounts) ||
    w.win.isDestroyed() ||
    w.tabs.items.length !== 1 ||
    w.tabs.selected !== initial
  )
    return
  const list = accounts
    .filter((a) => a && typeof a.id === 'string' && typeof a.email === 'string')
    .sort((a, b) => a.position - b.position)
  if (!list.length) return
  const selected = w.tabs.active.account?.id ?? list[0].id
  for (const account of list) {
    if (w.tabs.items.some((t) => t.account?.id === account.id)) continue
    const tab = blankTab()
    tab.title = account.email
    tab.account = { id: account.id, email: account.email }
    w.add(tab)
  }
  if (!w.tabs.items[0]?.account) w.close(initial)
  const tab = w.tabs.items.find((t) => t.account?.id === selected)
  if (tab) w.tabs.select(tab.id)
  w.sync()
}
function initialize() {
  if (process.platform === 'win32') app.setAppUserModelId('local.ultrahuman.mail')
  store = new Store(path.join(app.getPath('userData'), 'desktop-session.json'))
  const dir =
    process.env.ULTRAHUMAN_SERVER_DIR ||
    (app.isPackaged ? path.join(process.resourcesPath, 'server') : path.resolve(__dirname, '../../server'))
  server = serverAt(Number(process.env.ULTRAHUMAN_PORT ?? 7777), dir, app.isPackaged)
  server.lifecycle.start()
  register()
  installMenu()
  if (app.isPackaged) app.setAsDefaultProtocolClient('ultrahuman')
  session.defaultSession.setSpellCheckerEnabled(store.data.spellcheck)
  if (store.data.languages && process.platform !== 'darwin')
    session.defaultSession.setSpellCheckerLanguages(store.data.languages)
  downloads(session.defaultSession, downloadsDir, (wc) => owner(wc)?.w.win)
  powerMonitor.on('suspend', () => broadcast('POWER_EVENT', 'suspend'))
  powerMonitor.on('resume', () => broadcast('POWER_EVENT', 'resume'))
  nativeTheme.on('updated', () => windows.forEach((w) => w.sync()))
  for (const state of store.data.windows) create(state)
  if (!windows.size)
    void populateFirstWindow(create()).catch((err) => console.warn('Initial accounts:', err.message))
  started = true
  queued.splice(0).forEach(route)
  process.argv.forEach(receive)
  changed()
  if (updates) {
    autoUpdater.on('error', (err) => console.warn('Updater:', err.message))
    autoUpdater.setFeedURL({ provider: 'generic', url: updateURL! })
    void autoUpdater.checkForUpdatesAndNotify().catch(console.warn)
  }
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('open-url', (e, url) => {
    e.preventDefault()
    receive(url)
  })
  app.on('second-instance', (_e, argv) => {
    if (!argv.some(receive) && started) front(focused() ?? create())
  })
  app.on('activate', () => {
    if (started && !windows.size) create()
  })
  app.on('window-all-closed', () => {
    app.quit()
  })
  app.on('before-quit', (e) => {
    if (!started || stopped) return
    e.preventDefault()
    if (quitting) return
    quitting = true
    save()
    void server.lifecycle.stop().finally(() => {
      stopped = true
      app.quit()
    })
  })
  void app
    .whenReady()
    .then(initialize)
    .catch((err) => {
      console.error(err)
      app.exit(1)
    })
}
