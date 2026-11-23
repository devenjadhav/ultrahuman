import { ShortcutEngine } from '@ultrahuman/core/shortcuts'
import type { ThreadListController } from '../controller'
export function bindListKeys(
  c: ThreadListController,
  page: (delta: number) => void,
  undo: () => void,
  header: () => void,
  atStart: () => boolean,
  extras: {
    compose?: () => void
    search?: () => void
    scan: (value: boolean) => void
  },
) {
  const engine = new ShortcutEngine()
  engine.pushScope('list')
  const bind = (keys: string[], action: () => unknown) =>
    keys.forEach((key) =>
      engine.register({
        scope: 'list',
        keys: key,
        run: () => {
          action()
        },
      }),
    )
  for (const key of ['j', 'down', 'n', 'k', 'up', 'p']) {
    engine.register({
      scope: 'list',
      keys: key,
      run: (e) => {
        if (e.repeat) extras.scan(true)
        if (key === 'up' && atStart()) header()
        else if (['k', 'up', 'p'].includes(key)) c.focusPrev()
        else c.focusNext()
      },
    })
  }
  bind(['mod+k'], c.command)
  if (extras.compose) bind(['c'], extras.compose)
  if (extras.search) bind(['/', 'mod+/'], extras.search)
  bind(['enter', 'o'], c.open)
  bind(['x'], c.toggleSelect)
  bind(['shift+j', 'shift+down'], () => c.extendSelection(1))
  bind(['shift+k', 'shift+up'], () => c.extendSelection(-1))
  bind(['mod+a'], c.selectAllFromHere)
  bind(['mod+shift+a'], c.selectAll)
  bind(['mod+alt+a'], c.clearSelection)
  bind(['escape', 'backspace'], c.escape)
  bind(['e'], c.archiveFocusedOrSelected)
  bind(['shift+e'], () => c.archiveFocusedOrSelected(undefined, false))
  bind(['#', 'delete', 'alt+3'], c.trashFocusedOrSelected)
  bind(['s'], c.toggleStar)
  bind(['u'], c.toggleRead)
  bind(['h'], c.snooze)
  bind(['l'], c.label)
  bind(['z', 'mod+z'], undo)
  bind(['shift+n'], c.showNewMessages)
  bind(['mod+up', 'home', 'g g'], c.focusFirst)
  bind(['mod+down', 'end', 'shift+g'], c.focusLast)
  bind(['pageup', 'shift+space'], () => page(-1))
  bind(['pagedown', 'space'], () => page(1))
  for (const [key, delta] of [
    ['tab', 1],
    ['shift+tab', -1],
  ] as const)
    engine.register({
      keys: key,
      scope: 'list',
      run: () => c.switchSplit(delta),
    })
  for (const [key, id] of [
    ['i', 'important'],
    ['o', 'other'],
    ['a', 'all'],
    ['s', 'starred'],
    ['e', 'done'],
    ['h', 'reminders'],
    ['d', 'drafts'],
    ['t', 'sent'],
    ['#', 'trash'],
  ] as const)
    bind(['g ' + key], () => c.goToList(id))
  const detach = engine.attach(window)
  const endScan = () => extras.scan(false)
  window.addEventListener('keyup', endScan)
  window.addEventListener('blur', endScan)
  return () => {
    detach()
    window.removeEventListener('keyup', endScan)
    window.removeEventListener('blur', endScan)
  }
}
