import type { MenuItemConstructorOptions as Item } from 'electron'
export function menuTree(
  platform: string,
  run: (id: string) => void,
  spellcheck: boolean,
  updates: boolean,
  defaultMail: boolean,
): Item[] {
  const mac = platform === 'darwin'
  const action = (label: string, id: string, accelerator?: string): Item => ({
    label,
    accelerator,
    click: () => run(id),
  })
  const role = (role: Item['role']): Item => ({ role })
  const sep: Item = { type: 'separator' }
  const mod = 'CommandOrControl+'
  const update = { ...action('Check for Updates…', 'update'), enabled: updates }
  const mail = { ...action('Set as Default Email Client', 'mailto'), visible: !defaultMail }
  const file: Item[] = [
    action('New Tab', 'add', mod + 'T'),
    action('New Window', 'window', mod + 'N'),
    action('Compose', 'compose', mod + 'Shift+N'),
    sep,
    action('Close Window', 'closeWindow', mod + 'Shift+W'),
    action('Close Tab', 'closeTab', mod + 'W'),
    sep,
    action('Print', 'print', mod + 'P'),
    action('Save as PDF…', 'pdf'),
  ]
  return [
    ...(mac
      ? [
          {
            label: 'Ultrahuman',
            submenu: [
              role('about'),
              sep,
              update,
              mail,
              sep,
              role('services'),
              sep,
              role('hide'),
              role('hideOthers'),
              role('unhide'),
              sep,
              role('quit'),
            ],
          },
        ]
      : []),
    { label: 'File', submenu: mac ? file : [...file, sep, { role: 'quit', accelerator: 'Ctrl+Q' }] },
    {
      label: 'Edit',
      submenu: [
        role('undo'),
        role('redo'),
        sep,
        role('cut'),
        role('copy'),
        role('paste'),
        { role: 'pasteAndMatchStyle', accelerator: 'Shift+' + mod + 'V' },
        role('selectAll'),
        sep,
        { ...action('Enable Autocorrect', 'spellcheck'), type: 'checkbox', checked: spellcheck },
      ],
    },
    {
      label: 'View',
      submenu: [
        action('Reload', 'reload', mod + 'R'),
        sep,
        action('Toggle Full Screen', 'fullscreen', mac ? 'Ctrl+Command+F' : 'F11'),
        sep,
        action('Actual Size', 'resetZoom', mod + '0'),
        action('Zoom In', 'zoomIn', mod + 'Plus'),
        action('Zoom Out', 'zoomOut', mod + '-'),
        sep,
        action('Toggle Foreground Developer Tools', 'dev', mac ? 'Alt+Command+I' : 'Ctrl+Shift+I'),
        { label: 'Toggle Background Developer Tools', enabled: false },
        action('Toggle Tabs Developer Tools', 'chromeDev'),
        action('Toggle Window Developer Tools', 'windowDev'),
      ],
    },
    {
      role: 'window',
      submenu: [
        action('Next Tab', 'next', mod + 'Shift+]'),
        action('Previous Tab', 'prev', mod + 'Shift+['),
        role('minimize'),
        ...(mac ? [role('close'), sep, role('front')] : []),
      ],
    },
    {
      label: 'Help',
      role: 'help',
      submenu: [
        ...(mac ? [] : [update, mail, role('about'), sep]),
        action('Learn More', 'learn'),
        action('Keyboard Shortcuts', 'shortcuts'),
        sep,
        action('Clear Cache and Restart', 'clear'),
      ],
    },
  ]
}
