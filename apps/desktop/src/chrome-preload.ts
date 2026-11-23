import { contextBridge, ipcRenderer } from 'electron'
import type { Strip } from './chrome-types'
const strip: Strip = {
  platform: process.platform,
  act: (...args) => ipcRenderer.send('STRIP_ACTION', ...args),
  find: (...args) => ipcRenderer.send('FIND_IN_PAGE', ...args),
  stopFind: () => ipcRenderer.send('STOP_FIND_IN_PAGE'),
  onFind: (fn) => ipcRenderer.on('FIND_STATE', (_e, state) => fn(state)),
  onState: (fn) => ipcRenderer.on('SH_STATE', (_e, state) => fn(state)),
}
contextBridge.exposeInMainWorld('Strip', strip)
for (const event of ['online', 'offline'])
  window.addEventListener(event, () => ipcRenderer.send('CONNECTIVITY', event))
