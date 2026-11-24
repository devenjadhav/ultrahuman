import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useScope } from '../commands/shortcuts'

import { PanelFocus } from './adapters/PanelFocus'

const names: Record<string, string> = {
  list: 'THREAD_LIST',
  thread: 'THREAD_MESSAGES',
  compose: 'COMPOSE_FORM',
  search: 'SEARCH_BAR',
  calendar: 'CALENDAR',
  dialog: 'DIALOG',
  'action-pane': 'ACTION_PANE',
  'label-switcher': 'LABEL_SWITCHER',
}
export function Focus({ primary }: { primary: string }) {
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const [region, setRegion] = useState(primary)
  useLayoutEffect(() => setRegion(primary), [primary])
  useEffect(() => {
    function focus(event: FocusEvent) {
      const target = event.target
      if (!(target instanceof Element) || !target.closest('.MainContainer'))
        return
      opener.current = target as HTMLElement
      setRegion(
        target.closest('.ComposeForm,.ComposePaneView')
          ? 'compose'
          : target.closest('.ActionPane-floating')
            ? 'action-pane'
            : target.closest('.SearchBar')
              ? 'search'
              : target.closest('.ThreadListView')
                ? 'list'
                : target.closest('.LeftPane-content')
                  ? 'label-switcher'
                  : target.closest('.ThreadPaneView:not(.shell-draft)')
                    ? 'thread'
                    : primary,
      )
    }
    // Native dialogs and the editor consume keys locally. Keep unhandled
    // letters from reaching the window-level mailbox dispatcher underneath.
    function dialogKey(event: KeyboardEvent) {
      if (
        event.target instanceof Element &&
        event.target.closest(
          '[role=alertdialog],.ComposeDatePalette,.AttachmentPreview,.Dialog[aria-modal=true]',
        )
      )
        event.stopPropagation()
    }
    document.addEventListener('keydown', dialogKey)
    document.addEventListener('focusin', focus)
    return () => {
      document.removeEventListener('focusin', focus)
      document.removeEventListener('keydown', dialogKey)
    }
  }, [primary])
  useScope(region)
  useLayoutEffect(() => {
    const target = document.querySelector('.LayerTarget-modal')!
    let current: Element | null = null
    let previous = ''
    let wasModal = false
    const main = document.querySelector<HTMLElement>('.MainContainer')
    function refresh() {
      const modal = target.querySelector<HTMLDivElement>(
        '.Command,.ShortcutsHelp',
      )
      const name = modal?.matches('.Command')
        ? 'COMMAND'
        : modal
          ? 'SHORTCUTS_HELP'
          : (names[region] ?? 'THREAD_LIST')
      if (previous) document.body.classList.remove(previous)
      previous = 'Focus-' + name
      document.body.classList.add(previous)
      const selectors: Record<string, string> = {
        list: '.ThreadListView',
        thread: '.ThreadPaneView',
        compose: '.ComposeForm',
        search: '.SearchBar',
        calendar: '.CalendarView',
        'action-pane': '.ActionPane-floating',
        'label-switcher': '.LeftPane-content',
      }
      current?.classList.remove('Focus-current')
      current =
        modal ??
        main?.querySelector(selectors[region] ?? '.ContentPane') ??
        null
      current?.classList.add('Focus-current')
      if (main) main.inert = !!modal
      setPanel(modal)
      if (
        wasModal &&
        !modal &&
        opener.current?.isConnected &&
        document.activeElement === document.body
      )
        opener.current.focus()
      wasModal = !!modal
    }
    const observer = new MutationObserver(refresh)
    observer.observe(target, { childList: true })
    refresh()
    return () => {
      observer.disconnect()
      current?.classList.remove('Focus-current')
      if (main) main.inert = false
      document.body.classList.remove(previous)
    }
  }, [region])
  return panel ? <PanelFocus panel={panel} /> : null
}
