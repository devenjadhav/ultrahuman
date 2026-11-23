export function searchShortcut(e: KeyboardEvent, focus: () => void) {
  const target = e.target
  if (e.defaultPrevented || (e.key !== '/' && e.key !== '&')) return
  if (
    target instanceof Element &&
    target.closest('input,textarea,[contenteditable=true]') &&
    !e.metaKey &&
    !e.ctrlKey
  )
    return
  e.preventDefault()
  focus()
}
