export type Theme = 'snow' | 'carbon' | 'light' | 'dark' | 'system' | 'auto' | 'origin-auto'
export interface Backdrop {
  theme?: Theme
  isImageVisible?: boolean
  isOnboardingSplashActive?: boolean
}
export interface Account {
  id: string
  email: string
  color?: string
}
export interface Compose {
  type: 'compose'
  to: string[]
  cc: string[]
  bcc: string[]
  subject: string
  body: string
  accountId?: string
}
export type DeepLink = Compose | { type: 'add-account'; accountId?: string } | { type: 'thread'; accountId?: string; threadId: string }
export interface Notice {
  id: string
  title: string
  body: string
  accountId: string
  threadId: string
  actions?: string[]
}
export interface NoticeEvent {
  id: string
  accountId: string
  threadId: string
  action?: number
}
export interface Download {
  filename: string
  received: number
  total: number
  state: string
  path?: string
}
export type PowerEvent = 'suspend' | 'resume' | 'online' | 'offline'
type Listener<T> = (fn: (event: T) => void) => () => void
export interface NativeApi {
  isNative: true
  platform: string
  version: string
  getServerBaseUrl(): Promise<string>
  getAccount(): Promise<Account | null>
  setAccount(account: Account): Promise<void>
  setBadge(text: string): Promise<void>
  setTabTitle(title: string): Promise<void>
  setTheme(theme: Theme): Promise<void>
  setBackdropState(state: Backdrop): Promise<void>
  createNotification(notice: Notice): Promise<void>
  updateNotification(notice: Notice): Promise<void>
  clearNotification(id: string): Promise<void>
  onNotificationClick: Listener<NoticeEvent>
  onNotificationAction: Listener<NoticeEvent>
  onNotificationClosed: Listener<NoticeEvent>
  openExternal(url: string): Promise<void>
  previewFile(path: string, name?: string): Promise<void>
  showItemInFolder(path: string): Promise<void>
  getDownloadsLocation(): Promise<string>
  pickDownloadsLocation(): Promise<string | null>
  changeDownloadsLocation(path: string): Promise<void>
  onDownload: Listener<Download>
  print(): Promise<void>
  printToPdf(): Promise<string | null>
  setZoom(factor: number): Promise<void>
  getZoom(): Promise<number>
  onZoomChange: Listener<number>
  setSpellcheckLanguages(languages: string[]): Promise<void>
  getSystemInfo(): Promise<{
    platform: string
    arch: string
    memoryBytes: number
    cpuCount: number
    scaleFactor: number
  }>
  getSystemMemory(): Promise<{ total: number; free: number }>
  getSystemCpu(): Promise<Array<{ model: string; speed: number; times: Record<string, number> }>>
  getSystemDisplay(): Promise<
    Array<{
      id: number
      bounds: { x: number; y: number; width: number; height: number }
      scaleFactor: number
    }>
  >
  getSystemStorage(): Promise<{ bsize: number; blocks: number; bavail: number }>
  setPendingAuthProvider(provider: string | null): Promise<void>
  setLoginUuid(uuid: string | null): Promise<void>
  popOutCompose(compose?: Compose): Promise<void>
  onDeepLink: Listener<DeepLink>
  onPowerEvent: Listener<PowerEvent>
  onKeyboardShortcuts: Listener<void>
}
