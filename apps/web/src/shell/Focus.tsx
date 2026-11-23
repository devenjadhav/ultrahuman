import { useEffect, useLayoutEffect, useState } from 'react'
import { useScope } from '../commands/shortcuts'

const names: Record<string,string> = {
  list:'THREAD_LIST', thread:'THREAD_MESSAGES', compose:'COMPOSE_FORM', search:'SEARCH_BAR',
  calendar:'CALENDAR', dialog:'DIALOG', 'action-pane':'ACTION_PANE','label-switcher':'LABEL_SWITCHER',
}
export function Focus({primary}: {primary:string}) {
  const [region, setRegion] = useState(primary)
  useLayoutEffect(() => setRegion(primary), [primary])
  useEffect(() => {
    function focus(event:FocusEvent) {
      const target = event.target
      if (!(target instanceof Element) || !target.closest('.MainContainer')) return
      setRegion(target.closest('.ComposeForm,.ComposePaneView') ? 'compose' :
        target.closest('.ActionPane-floating') ? 'action-pane' :
        target.closest('.SearchBar') ? 'search' : target.closest('.ThreadListView') ? 'list' :
        target.closest('.LeftPane-content') ? 'label-switcher' : primary)
    }
    document.addEventListener('focusin',focus)
    return () => document.removeEventListener('focusin',focus)
  }, [primary])
  useScope(region)
  useLayoutEffect(() => {
    const target = document.querySelector('.LayerTarget-modal')!
    let previous = ''
    const main = document.querySelector<HTMLElement>('.MainContainer')
    function refresh() {
      const modal = target.querySelector('.Command,.ShortcutsHelp')
      const name = modal?.matches('.Command') ? 'COMMAND' : modal ? 'SHORTCUTS_HELP' : names[region] ?? 'THREAD_LIST'
      if (previous) document.body.classList.remove(previous)
      previous = 'Focus-' + name
      document.body.classList.add(previous)
      if (main) main.inert = !!modal
    }
    const observer = new MutationObserver(refresh)
    observer.observe(target, {childList:true})
    refresh()
    return () => {
      observer.disconnect()
      if (main) main.inert = false
      document.body.classList.remove(previous)
    }
  }, [region])
  return null
}
