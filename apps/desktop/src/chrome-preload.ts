import { contextBridge, ipcRenderer } from 'electron'
import type { Strip } from './chrome-types'
const strip: Strip = {
  platform: process.platform,
  act: (...args) => ipcRenderer.send('STRIP_ACTION', ...args),
  onState: fn => ipcRenderer.on('SH_STATE_CHANGE', (_e, state) => fn(state))
}
contextBridge.exposeInMainWorld('Strip', strip)
for (const event of ['online', 'offline']) window.addEventListener(event, () => ipcRenderer.send('CONNECTIVITY', event))
