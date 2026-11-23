import { app, BrowserWindow, clipboard, Menu, nativeTheme, screen, WebContentsView } from 'electron'
import type { Rectangle, WebContents } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { Tabs } from './tabs'
import type { Tab, TabState } from './tabs'
import type { StripAction, StripState } from './chrome-types'

export interface WindowState extends TabState { bounds: Rectangle; maximized: boolean; fullscreen: boolean; zoom: number }
interface Hooks {
  changed(): void
  external(url: string): void
  attach(wc: WebContents, win: DesktopWindow): void
}
const file = (name: string) => path.join(__dirname, name)
export const chromeUrl = pathToFileURL(file('tabs.html')).href
const setting = process.env.ULTRAHUMAN_WEB_URL
const entry = setting ? new URL(setting === '1' ? 'http://localhost:5173' : setting) : pathToFileURL(file('placeholder.html'))
if (setting && !['http:', 'https:'].includes(entry.protocol)) throw new Error('ULTRAHUMAN_WEB_URL must be an HTTP(S) URL')
export function trusted(url: string) {
  try {
    const u = new URL(url)
    return entry.protocol === 'file:' ? u.protocol === 'file:' && u.host === entry.host && u.pathname === entry.pathname : u.origin === entry.origin
  } catch { return false }
}
export class DesktopWindow {
  readonly win: BrowserWindow
  readonly tabs: Tabs
  readonly views = new Map<string, WebContentsView>()
  private ready = new Set<number>()
  private pending = new Map<number, [string, unknown][]>()
  private shown?: WebContentsView
  zoom: number
  constructor(private hooks: Hooks, state?: Partial<WindowState>, readonly compose = false) {
    this.tabs = new Tabs(state?.tabs?.length ? { tabs: state.tabs, selected: state.selected ?? '' } : undefined)
    this.zoom = state?.zoom ?? 1
    let bounds = state?.bounds ?? { x:22, y:22, width: compose ? 840 : 1280, height: compose ? 640 : 800 }
    const area = screen.getDisplayMatching(bounds).workArea
    if (bounds.x + bounds.width < area.x + 40 || bounds.y < area.y - 10 || bounds.x >= area.x + area.width - 40 || bounds.y >= area.y + area.height - 40)
      bounds = { ...bounds, x:area.x+22, y:area.y+22 }
    this.win = new BrowserWindow({
      ...bounds, title:'Ultrahuman', minWidth:780, minHeight:300, show:false, backgroundColor:this.background,
      titleBarStyle: compose || process.platform === 'linux' ? 'default' : process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
      trafficLightPosition: { x:12, y:14 },
      titleBarOverlay: !compose && process.platform === 'win32' ? { height:40, color:this.background } : false,
      autoHideMenuBar:true,
      webPreferences:{ preload:file('chrome-preload.cjs'), sandbox:true, contextIsolation:true, nodeIntegration:false }
    })
    const host = this.win.webContents
    host.setWindowOpenHandler(() => ({action:'deny'}))
    host.on('will-navigate', e => e.preventDefault())
    host.on('did-finish-load', () => this.sync())
    this.win.once('ready-to-show', () => { this.win.show(); this.current?.focus() })
    this.win.on('resize', () => { this.layout(); hooks.changed() })
    this.win.on('move',hooks.changed).on('maximize',hooks.changed).on('unmaximize',hooks.changed)
      .on('enter-full-screen',hooks.changed).on('leave-full-screen',hooks.changed)
    this.win.on('focus', () => this.strip())
    this.win.on('blur', () => this.strip())
    this.win.on('closed', () => {
      for (const v of this.views.values()) if (!v.webContents.isDestroyed()) v.webContents.close()
      this.views.clear()
    })
    for (const tab of this.tabs.items) this.mount(tab)
    this.sync()
    void host.loadURL(chromeUrl)
    if (state?.maximized) this.win.maximize()
    if (state?.fullscreen) this.win.setFullScreen(true)
  }
  get current() { return this.views.get(this.tabs.selected)?.webContents }
  get theme() {
    const theme = this.tabs.active.backdrop.theme
    return !theme || theme === 'system' ? (nativeTheme.shouldUseDarkColors ? 'dark' : 'light') : theme
  }
  get background() {
    return this.tabs.active.backdrop.isImageVisible || this.theme === 'carbon' ? '#27292D' : this.theme === 'dark' ? '#292827' : '#FFFFFF'
  }
  private mount(tab: Tab) {
    const view = new WebContentsView({webPreferences:{preload:file('preload.cjs'), sandbox:true, contextIsolation:true, nodeIntegration:false,
      additionalArguments:['--uh-version='+app.getVersion()], spellcheck:true }})
    this.views.set(tab.id, view)
    const wc = view.webContents
    wc.setWindowOpenHandler(({url}) => { this.hooks.external(url); return {action:'deny'} })
    wc.on('will-navigate', e => { if (!trusted(e.url)) { e.preventDefault(); this.hooks.external(e.url) } })
    wc.on('will-redirect', e => { if (e.isMainFrame && !trusted(e.url)) e.preventDefault() })
    wc.on('did-start-navigation', e => { if (e.isMainFrame && !e.isSameDocument) this.ready.delete(wc.id) })
    wc.on('did-finish-load', () => {
      if (!trusted(wc.getURL())) return
      this.ready.add(wc.id)
      wc.setZoomFactor(this.zoom)
      for (const [channel,data] of this.pending.get(wc.id) ?? []) wc.send(channel,data)
      this.pending.delete(wc.id)
    })
    wc.on('before-input-event', (e, input) => {
      if (this.compose || input.type !== 'keyDown' || input.alt) return
      if (this.tabs.shortcut(input.key,input.control,input.meta,input.shift,process.platform === 'darwin')) {
        e.preventDefault(); this.sync(true)
      }
    })
    this.hooks.attach(wc,this)
    const url = new URL(entry)
    if (tab.account) url.searchParams.set('accountId', tab.account.id)
    if (this.compose) url.searchParams.set('compose', '1')
    void wc.loadURL(url.href).catch(err => console.warn('Mail renderer failed to load:', err.message))
  }
  send(channel: string, data?: unknown, tab = this.tabs.active) {
    const wc = this.views.get(tab.id)?.webContents
    if (!wc || wc.isDestroyed()) return
    if (this.ready.has(wc.id)) wc.send(channel,data)
    else {
      const queue = this.pending.get(wc.id) ?? []
      queue.push([channel,data])
      this.pending.set(wc.id,queue)
    }
  }
  private layout() {
    if (!this.shown || this.win.isDestroyed()) return
    const {width,height} = this.win.getContentBounds()
    const y = this.compose ? 0 : 41
    this.shown.setBounds({ x:0,y,width,height:Math.max(0,height-y) })
  }
  private strip() {
    if (this.win.isDestroyed()) return
    const backdrop = this.tabs.active.backdrop
    const state: StripState = { ...this.tabs.snapshot(), focused:this.win.isFocused(), theme:this.theme,
      image:!!backdrop.isImageVisible, splash:!!backdrop.isOnboardingSplashActive, background:this.background }
    this.win.webContents.send('SH_STATE_CHANGE',state)
  }
  sync(focus = false) {
    const view = this.views.get(this.tabs.selected)!
    if (this.shown !== view) {
      if (this.shown) this.win.contentView.removeChildView(this.shown)
      this.win.contentView.addChildView(view)
      this.shown = view
    }
    this.layout()
    if (focus) view.webContents.focus()
    this.win.setBackgroundColor(this.background)
    this.win.setTitle(this.compose ? 'Compose — Ultrahuman' : this.tabs.active.title + ' — Ultrahuman')
    this.strip()
    this.hooks.changed()
  }
  add(tab?: Tab) { this.mount(this.tabs.add(tab)); this.sync(true) }
  close(id: string) {
    const view = this.views.get(id)
    if (!view) return
    if (!this.tabs.close(id)) { this.win.close(); return }
    this.sync(true)
    this.ready.delete(view.webContents.id)
    this.pending.delete(view.webContents.id)
    this.views.delete(id)
    view.webContents.close()
  }
  setZoom(value: number) {
    if (!Number.isFinite(value)) throw new Error('Invalid zoom')
    this.zoom = Math.max(.5,Math.min(3,value))
    for (const tab of this.tabs.items) {
      this.views.get(tab.id)?.webContents.setZoomFactor(this.zoom)
      this.send('ZOOM_FACTOR_CHANGE',this.zoom,tab)
    }
    this.hooks.changed()
  }
  act(action: StripAction, id = '', target = '') {
    switch (action) {
      case 'add': this.add(); break
      case 'close': this.close(id); break
      case 'select': this.tabs.select(id); this.sync(true); break
      case 'reorder': this.tabs.reorder(id,target); this.sync(); break
      case 'copy': { const url = this.views.get(id)?.webContents.getURL(); if (url) clipboard.writeText(url); break }
      case 'menu': Menu.getApplicationMenu()?.popup({window:this.win}); break
      case 'maximize': if (this.win.isMaximized()) this.win.unmaximize(); else this.win.maximize()
    }
  }
  snapshot(): WindowState { return { ...this.tabs.snapshot(), bounds:this.win.getNormalBounds(), zoom:this.zoom,
    maximized:this.win.isMaximized(), fullscreen:this.win.isFullScreen() } }
}
