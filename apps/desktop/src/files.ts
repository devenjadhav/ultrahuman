import { app, clipboard, dialog, Menu, Notification, shell } from 'electron'
import type { BrowserWindow, MenuItemConstructorOptions, Session, WebContents } from 'electron'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Download } from './native-api'
import { externalAllowed, parseLink } from './links'

export function contextMenu(wc: WebContents, win: BrowserWindow, external: (url: string) => void) {
  wc.on('context-menu', (_e, p) => {
    const items: MenuItemConstructorOptions[] = []
    const add = (label: string, click: () => void, enabled = true) => items.push({ label, click, enabled })
    if (p.misspelledWord) {
      for (const word of p.dictionarySuggestions) add(word, () => wc.replaceMisspelling(word))
      add('Add to Dictionary', () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord))
    }
    if (p.linkURL) {
      if (externalAllowed(p.linkURL)) add('Open Link', () => external(p.linkURL))
      const mail = p.linkURL.startsWith('mailto:')
      const draft = mail ? parseLink(p.linkURL) : null
      const address = draft?.type === 'compose' ? draft.to.join(',') : p.linkURL
      add(mail ? 'Copy Email Address' : 'Copy Link', () => clipboard.writeText(address))
    }
    if (p.mediaType === 'image') {
      add('Copy Image', () => wc.copyImageAt(p.x, p.y))
      add('Copy Image URL', () => clipboard.writeText(p.srcURL))
      if (/^(https?:|blob:|data:image\/)/i.test(p.srcURL)) add('Save Image…', () => wc.downloadURL(p.srcURL))
    }
    if (p.selectionText) {
      if (process.platform === 'darwin')
        add('Look Up “' + p.selectionText.slice(0, 30) + '”', () => wc.showDefinitionForSelection())
      add('Search with Google', () =>
        external('https://www.google.com/search?q=' + encodeURIComponent(p.selectionText)),
      )
    }
    if (p.isEditable) add('Cut', () => wc.cut(), p.editFlags.canCut)
    if (p.selectionText || p.isEditable) add('Copy', () => wc.copy(), p.editFlags.canCopy)
    if (p.isEditable) add('Paste', () => wc.paste(), p.editFlags.canPaste)
    if (!app.isPackaged) add('Inspect Element', () => wc.inspectElement(p.x, p.y))
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win })
  })
}
export function downloads(
  session: Session,
  directory: () => string,
  find: (wc: WebContents) => BrowserWindow | undefined,
) {
  const reserved = new Set<string>()
  session.on('will-download', (_e, item, wc) => {
    const win = find(wc)
    if (!win) return
    const filename = path.basename(item.getFilename()).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_') || 'attachment'
    const { name, ext } = path.parse(filename)
    let dest = path.join(directory(), filename)
    for (let i = 1; existsSync(dest) || reserved.has(dest); i++)
      dest = path.join(directory(), name + ' (' + i + ')' + ext)
    reserved.add(dest)
    item.setSavePath(dest)
    const emit = (state: string) => {
      const info: Download = {
        filename,
        received: item.getReceivedBytes(),
        total: item.getTotalBytes(),
        state,
      }
      if (state === 'completed') info.path = dest
      if (!wc.isDestroyed()) wc.send('SH_FILE_DOWNLOAD', info)
    }
    item.on('updated', (_e, state) => {
      if (!win.isDestroyed())
        win.setProgressBar(item.getTotalBytes() ? item.getReceivedBytes() / item.getTotalBytes() : 2)
      emit(state)
    })
    item.once('done', (_e, state) => {
      reserved.delete(dest)
      if (!win.isDestroyed()) win.setProgressBar(-1)
      emit(state)
      if (state === 'completed' && Notification.isSupported()) {
        const label = process.platform === 'darwin' ? 'Show in Finder' : 'Show in Folder'
        const notice = new Notification({
          title: filename,
          body: label,
          actions: [{ type: 'button', text: label }],
        })
        notice.on('click', () => reveal(dest)).on('action', () => reveal(dest))
        notice.show()
      }
    })
  })
}
export async function print(wc: WebContents) {
  await new Promise<void>((resolve, reject) =>
    wc.print({}, (success, reason) => (success ? resolve() : reject(new Error(reason)))),
  )
}
export async function pdf(wc: WebContents, win: BrowserWindow) {
  const result = await dialog.showSaveDialog(win, {
    defaultPath: 'Thread.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  })
  if (result.canceled || !result.filePath) return null
  await writeFile(result.filePath, await wc.printToPDF({ printBackground: true }))
  return result.filePath
}
export function reveal(value: string) {
  if (!path.isAbsolute(value)) throw new Error('Expected an absolute file path')
  shell.showItemInFolder(path.normalize(value))
}
