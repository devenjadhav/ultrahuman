import { contextBridge, ipcRenderer } from 'electron'
import type { NativeApi } from './native-api'
const call =
  (channel: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(channel, ...args)
function listen<T>(channel: string, queued = false) {
  const callbacks = new Set<(arg: T) => void>()
  const pending: T[] = []
  ipcRenderer.on(channel, (_event, arg: T) => {
    if (queued && !callbacks.size) pending.push(arg)
    callbacks.forEach((fn) => fn(arg))
  })
  return (fn: (arg: T) => void) => {
    callbacks.add(fn)
    pending.splice(0).forEach(fn)
    return () => {
      callbacks.delete(fn)
    }
  }
}
const api: NativeApi = {
  isNative: true,
  platform: process.platform,
  version: process.argv.find((v) => v.startsWith('--uh-version='))!.slice(13),
  getServerBaseUrl: call('GET_SERVER_BASE_URL'),
  getAccount: call('GET_ACCOUNT'),
  setAccount: call('SH_SET_ACCOUNT'),
  setBadge: (value) => {
    let image: string | undefined
    if (process.platform === 'win32' && value) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 32
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#b43e45'
      ctx.beginPath()
      ctx.arc(16, 16, 16, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillStyle = 'white'
      ctx.font = 'bold 19px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(value, 16, 17, 28)
      image = canvas.toDataURL('image/png')
    }
    return ipcRenderer.invoke('SH_SET_BADGE_TEXT', value, image)
  },
  setTabTitle: call('SH_SET_TAB_TITLE'),
  setTheme: call('SH_SET_THEME'),
  setBackdropState: call('SH_UPDATE_BACKDROP_STATE'),
  createNotification: call('CREATE_NOTIFICATION'),
  updateNotification: call('UPDATE_NOTIFICATION'),
  clearNotification: call('CLEAR_NOTIFICATION'),
  onNotificationClick: listen('NOTIFICATION_CLICKED', true),
  onNotificationAction: listen('NOTIFICATION_ACTION', true),
  onNotificationClosed: listen('NOTIFICATION_CLOSED'),
  openExternal: call('OPEN_EXTERNAL_URL'),
  previewFile: call('PREVIEW_FILE'),
  showItemInFolder: call('SHOW_ITEM_IN_FOLDER'),
  getDownloadsLocation: call('GET_DOWNLOADS_LOCATION'),
  pickDownloadsLocation: call('SELECT_DOWNLOADS_LOCATION'),
  changeDownloadsLocation: call('CHANGE_DOWNLOADS_LOCATION'),
  onDownload: listen('SH_FILE_DOWNLOAD'),
  print: call('SH_ON_PRINT'),
  printToPdf: call('SH_ON_PRINT_TO_PDF'),
  setZoom: call('SET_ZOOM_FACTOR'),
  getZoom: call('GET_ZOOM_FACTOR'),
  onZoomChange: listen('ZOOM_FACTOR_CHANGE'),
  setSpellcheckLanguages: call('SET_SPELLCHECK_LANGUAGES'),
  getSystemInfo: call('GET_SYSTEM_INFO'),
  getSystemMemory: call('GET_SYSTEM_MEMORY'),
  getSystemCpu: call('GET_SYSTEM_CPU'),
  getSystemDisplay: call('GET_SYSTEM_DISPLAY'),
  getSystemStorage: call('GET_SYSTEM_STORAGE'),
  setPendingAuthProvider: call('SET_PENDING_AUTH_PROVIDER'),
  setLoginUuid: call('SET_LOGIN_UUID'),
  popOutCompose: call('POP_OUT_COMPOSE'),
  onDeepLink: listen('DEEP_LINK', true),
  onPowerEvent: listen('POWER_EVENT'),
  onKeyboardShortcuts: listen('KEYBOARD_SHORTCUTS'),
}
contextBridge.exposeInMainWorld('NativeApi', api)
ipcRenderer.on('SH_TRIGGER_PRINT', () => {
  void api.print().catch(console.warn)
})

const stripHeight = Number(process.argv.find((arg) => arg.startsWith('--uh-strip='))?.slice(11) ?? 41)
function reserveStrip(zoom: number) {
  document.documentElement?.style.setProperty('--native-tabbar-height', Math.round(stripHeight / zoom) + 'px')
}
window.addEventListener(
  'DOMContentLoaded',
  () => {
    document.documentElement.classList.add(
      'isDesktop',
      process.platform === 'darwin' ? 'Platform-mac' : 'Platform-windows',
    )
    if (stripHeight) document.documentElement.classList.add('isElectronNativeWithoutBackdrop')
    void api.getZoom().then(reserveStrip).catch(console.warn)
  },
  { once: true },
)
api.onZoomChange(reserveStrip)

window.addEventListener('keydown', (e) => {
  const mod = process.platform === 'darwin' ? e.metaKey : e.ctrlKey
  if (!mod || e.altKey || e.shiftKey || e.defaultPrevented) return
  const el = document.activeElement
  if (el instanceof HTMLElement && (el.isContentEditable || el.matches('input, textarea, select'))) return
  if (['[', 'ArrowLeft'].includes(e.key)) {
    e.preventDefault()
    history.back()
  } else if ([']', 'ArrowRight'].includes(e.key)) {
    e.preventDefault()
    history.forward()
  }
})
