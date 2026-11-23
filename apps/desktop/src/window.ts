import { app, BrowserWindow, clipboard, Menu, nativeTheme, screen, WebContentsView } from 'electron'
import type { Rectangle, WebContents } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { Tabs } from './tabs'
import type { Tab, TabState } from './tabs'
import type { StripAction, StripState } from './chrome-types'

export interface WindowState extends TabState {
  bounds: Rectangle
  minimized?: boolean
  maximized: boolean
  fullscreen: boolean
  zoom: number
}
interface Hooks {
  changed(): void
  external(url: string): void
  attach(wc: WebContents, win: DesktopWindow): void
}
const file = (name: string) => path.join(__dirname, name)
export const chromeUrl = pathToFileURL(file('tabs.html')).href
const setting = process.env.ULTRAHUMAN_WEB_URL
const entry = setting
  ? new URL(setting === '1' ? 'http://localhost:5173' : setting)
  : pathToFileURL(file('placeholder.html'))
if (setting && !['http:', 'https:'].includes(entry.protocol))
  throw new Error('ULTRAHUMAN_WEB_URL must be an HTTP(S) URL')
export function trusted(url: string) {
  try {
    const u = new URL(url)
    return entry.protocol === 'file:'
      ? u.protocol === 'file:' && u.host === entry.host && u.pathname === entry.pathname
      : u.origin === entry.origin
  } catch {
    return false
  }
}
export class DesktopWindow {
  readonly win: BrowserWindow
  readonly stripView?: WebContentsView
  readonly tabs: Tabs
  readonly views = new Map<string, WebContentsView>()
  private lastClosed?: Tab
  private query = ''
  private ready = new Set<number>()
  private pending = new Map<number, [string, unknown][]>()
  private shown?: WebContentsView
  zoom: number
  constructor(
    private hooks: Hooks,
    state?: Partial<WindowState>,
    readonly compose = false,
  ) {
    this.tabs = new Tabs(
      state?.tabs?.length ? { tabs: state.tabs, selected: state.selected ?? '' } : undefined,
    )
    this.zoom = state?.zoom ?? 1
    let bounds = state?.bounds ?? { x: 22, y: 22, width: compose ? 840 : 1280, height: compose ? 640 : 800 }
    const area = screen.getDisplayMatching(bounds).workArea
    if (
      bounds.x + bounds.width < area.x + 40 ||
      bounds.y < area.y - 10 ||
      bounds.x >= area.x + area.width - 40 ||
      bounds.y >= area.y + area.height - 40
    )
      bounds = { ...bounds, x: area.x + 22, y: area.y + 22 }
    this.win = new BrowserWindow({
      ...bounds,
      title: 'Ultrahuman',
      minWidth: 780,
      minHeight: 300,
      show: false,
      backgroundColor: this.background,
      titleBarStyle:
        compose || process.platform === 'linux'
          ? 'default'
          : process.platform === 'darwin'
            ? 'hiddenInset'
            : 'hidden',
      trafficLightPosition: { x: 12, y: 14 },
      titleBarOverlay: false,
      autoHideMenuBar: true,
      webPreferences: {
        preload: file('chrome-preload.cjs'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    })
    const host = this.win.webContents
    host.setWindowOpenHandler(() => ({ action: 'deny' }))
    host.on('will-navigate', (e) => e.preventDefault())
    if (!compose) {
      this.stripView = new WebContentsView({
        webPreferences: { preload: file('chrome-preload.cjs'), sandbox: true, contextIsolation: true },
      })
      this.stripView.setBackgroundColor('#00000000')
      const strip = this.stripView.webContents
      strip.setWindowOpenHandler(() => ({ action: 'deny' }))
      strip.on('will-navigate', (e) => e.preventDefault())
      strip.on('did-finish-load', () => this.strip())
      this.shortcuts(strip)
      if (process.platform === 'darwin') this.win.setWindowButtonVisibility(false)
      void strip.loadURL(chromeUrl)
    }
    this.win.once('ready-to-show', () => {
      this.win.show()
      if (state?.minimized) this.win.minimize()
      else this.current?.focus()
    })
    this.win.on('resize', () => {
      this.layout()
      hooks.changed()
    })
    this.win
      .on('move', hooks.changed)
      .on('maximize', hooks.changed)
      .on('unmaximize', hooks.changed)
      .on('enter-full-screen', hooks.changed)
      .on('leave-full-screen', hooks.changed)
    this.win.on('focus', () => {
      this.strip()
      this.updateBadge()
    })
    this.win.on('blur', () => this.strip())
    this.win.on('closed', () => {
      for (const v of this.views.values()) if (!v.webContents.isDestroyed()) v.webContents.close()
      this.views.clear()
      if (this.stripView && !this.stripView.webContents.isDestroyed()) this.stripView.webContents.close()
    })
    for (const tab of this.tabs.items) this.mount(tab)
    this.sync()
    void host.loadFile(file('browserWindow.html'))
    if (state?.maximized) this.win.maximize()
    if (state?.fullscreen) this.win.setFullScreen(true)
  }
  get current() {
    return this.views.get(this.tabs.selected)?.webContents
  }
  get theme() {
    const theme = this.tabs.active.backdrop.theme
    if (theme === 'auto') return nativeTheme.shouldUseDarkColors ? 'carbon' : 'snow'
    if (theme === 'system' || theme === 'origin-auto')
      return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
    return theme ?? 'light'
  }
  get background() {
    return this.tabs.active.backdrop.isImageVisible || this.theme === 'carbon'
      ? '#27292D'
      : this.theme === 'dark'
        ? '#292827'
        : '#FFFFFF'
  }
  private mount(tab: Tab, chooseAccount = false) {
    const view = new WebContentsView({
      webPreferences: {
        preload: file('preload.cjs'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        additionalArguments: ['--uh-version=' + app.getVersion(), '--uh-strip=' + (this.compose ? 0 : 41)],
        spellcheck: true,
      },
    })
    this.views.set(tab.id, view)
    const wc = view.webContents
    wc.setWindowOpenHandler(({ url }) => {
      this.hooks.external(url)
      return { action: 'deny' }
    })
    wc.on('will-navigate', (e) => {
      if (!trusted(e.url)) {
        e.preventDefault()
        this.hooks.external(e.url)
      }
    })
    wc.on('will-redirect', (e) => {
      if (e.isMainFrame && !trusted(e.url)) e.preventDefault()
    })
    wc.on('did-start-navigation', (e) => {
      if (e.isMainFrame && !e.isSameDocument) this.ready.delete(wc.id)
    })
    wc.on('did-finish-load', () => {
      if (!trusted(wc.getURL())) return
      this.ready.add(wc.id)
      wc.setZoomFactor(this.zoom)
      for (const [channel, data] of this.pending.get(wc.id) ?? []) wc.send(channel, data)
      this.pending.delete(wc.id)
    })
    wc.on('found-in-page', (_e, result) => {
      if (wc === this.current) this.stripView?.webContents.send('FIND_STATE', result)
    })
    this.shortcuts(wc)
    this.hooks.attach(wc, this)
    const url = new URL(entry)
    if (tab.account) url.searchParams.set('accountId', tab.account.id)
    if (chooseAccount) url.searchParams.set('addAccount', '1')
    if (this.compose) url.searchParams.set('compose', '1')
    void wc.loadURL(url.href).catch((err) => console.warn('Mail renderer failed to load:', err.message))
  }
  send(channel: string, data?: unknown, tab = this.tabs.active) {
    const wc = this.views.get(tab.id)?.webContents
    if (!wc || wc.isDestroyed()) return
    if (this.ready.has(wc.id)) wc.send(channel, data)
    else {
      const queue = this.pending.get(wc.id) ?? []
      queue.push([channel, data])
      this.pending.set(wc.id, queue)
    }
  }
  find(query: string, next: boolean, forward: boolean) {
    this.query = query
    if (query) this.current?.findInPage(query, { findNext: !next, forward })
    else this.current?.stopFindInPage('clearSelection')
  }
  endFind() {
    this.current?.stopFindInPage('keepSelection')
    this.stripView?.webContents.send('FIND_STATE', 'hide')
    this.current?.focus()
  }
  private shortcuts(wc: WebContents) {
    wc.on('before-input-event', (e, input) => {
      if (this.compose || input.type !== 'keyDown') return
      const mac = process.platform === 'darwin'
      const mod = mac ? input.meta : input.control
      const key = input.key.toLowerCase()
      if (!input.alt && this.tabs.shortcut(input.key, input.control, input.meta, input.shift, mac))
        this.sync(true)
      else if (mod && key === 'f' && !input.shift && !input.alt) {
        this.stripView?.webContents.focus()
        this.stripView?.webContents.send('FIND_STATE', 'show')
      } else if (mod && key === 'g' && !input.alt) this.find(this.query, true, !input.shift)
      else if (mod && input.shift && key === 't' && this.lastClosed) {
        this.add(this.lastClosed)
        this.lastClosed = undefined
      } else if (mod && input.alt && ['arrowleft', 'arrowright'].includes(key)) {
        this.tabs.step(key === 'arrowright' ? 1 : -1)
        this.sync(true)
      } else if (mod && input.alt && input.shift && key === 'v') this.current?.pasteAndMatchStyle()
      else return
      e.preventDefault()
    })
  }
  private layout() {
    if (!this.shown || this.win.isDestroyed()) return
    const { width, height } = this.win.getContentBounds()
    this.shown.setBounds({ x: 0, y: 0, width, height })
    this.stripView?.setBounds({ x: 0, y: 0, width, height: 41 })
  }
  private strip() {
    if (this.win.isDestroyed()) return
    const backdrop = this.tabs.active.backdrop
    const state: StripState = {
      ...this.tabs.snapshot(),
      focused: this.win.isFocused(),
      theme: this.theme,
      image: !!backdrop.isImageVisible,
      splash: !!backdrop.isOnboardingSplashActive,
      background: this.background,
      fullscreen: this.win.isFullScreen(),
    }
    this.stripView?.webContents.send('SH_STATE', state)
  }
  sync(focus = false) {
    const view = this.views.get(this.tabs.selected)!
    if (this.shown !== view) {
      if (this.shown) this.win.contentView.removeChildView(this.shown)
      this.win.contentView.addChildView(view)
      if (this.stripView) this.win.contentView.addChildView(this.stripView)
      this.shown = view
    }
    this.layout()
    if (focus) view.webContents.focus()
    this.win.setBackgroundColor(this.background)
    view.setBackgroundColor(this.background)
    this.updateBadge()
    this.win.setTitle(this.compose ? 'Compose — Ultrahuman' : this.tabs.active.title + ' — Ultrahuman')
    this.strip()
    this.hooks.changed()
  }
  private badgeImages = new Map<string, Electron.NativeImage>()
  setBadge(tab: Tab, value: string, image?: Electron.NativeImage) {
    tab.badge = value
    if (image) this.badgeImages.set(tab.id, image)
    else this.badgeImages.delete(tab.id)
    this.updateBadge()
    this.hooks.changed()
  }
  private updateBadge() {
    const tab = this.tabs.active
    const value = tab.badge ?? ''
    if (process.platform === 'win32') this.win.setOverlayIcon(this.badgeImages.get(tab.id) ?? null, value)
    else if (this.win.isFocused()) {
      if (app.dock) app.dock.setBadge(value)
      else app.setBadgeCount(Number.parseInt(value, 10) || 0)
    }
  }
  add(tab?: Tab) {
    const overflow = this.tabs.overflowNeighbor
    if (overflow) this.close(overflow.id)
    this.mount(this.tabs.add(tab), !tab)
    this.sync(true)
  }
  close(id: string) {
    const view = this.views.get(id)
    if (!view) return
    const closed = this.tabs.items.find((t) => t.id === id)
    if (!this.tabs.close(id)) {
      this.win.close()
      return
    }
    this.lastClosed = closed
    this.sync(true)
    this.ready.delete(view.webContents.id)
    this.pending.delete(view.webContents.id)
    this.views.delete(id)
    this.badgeImages.delete(id)
    view.webContents.close()
  }
  setZoom(value: number) {
    if (!Number.isFinite(value)) throw new Error('Invalid zoom')
    this.zoom = Math.max(1.2 ** -3, Math.min(1.2 ** 3, value))
    for (const tab of this.tabs.items) {
      this.views.get(tab.id)?.webContents.setZoomFactor(this.zoom)
      this.send('ZOOM_FACTOR_CHANGE', this.zoom, tab)
    }
    this.hooks.changed()
  }
  act(action: StripAction, id = '', target = '') {
    switch (action) {
      case 'add':
        this.add()
        break
      case 'close':
        this.close(id)
        break
      case 'select':
        this.tabs.select(id)
        this.sync(true)
        break
      case 'reorder':
        this.tabs.reorder(id, target)
        this.sync()
        break
      case 'copy': {
        const url = this.views.get(id)?.webContents.getURL()
        if (url) clipboard.writeText(url)
        break
      }
      case 'menu':
        Menu.getApplicationMenu()?.popup({ window: this.win })
        break
      case 'minimize':
        this.win.minimize()
        break
      case 'closeWindow':
        this.win.close()
        break
      case 'fullscreen':
        this.win.setFullScreen(!this.win.isFullScreen())
        break
      case 'maximize':
        if (this.win.isMaximized()) this.win.unmaximize()
        else this.win.maximize()
    }
  }
  snapshot(): WindowState {
    return {
      ...this.tabs.snapshot(),
      bounds: this.win.getNormalBounds(),
      zoom: this.zoom,
      minimized: this.win.isMinimized(),
      maximized: this.win.isMaximized(),
      fullscreen: this.win.isFullScreen(),
    }
  }
}
