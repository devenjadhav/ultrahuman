const editable =
  'input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]'
export const editingElement = (event: KeyboardEvent) =>
  event
    .composedPath()
    .find(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && el.matches(editable),
    )
function prefixAtCaret(el: HTMLElement) {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)
    return el.value.slice(0, el.selectionStart ?? 0)
  const selection = el.ownerDocument.getSelection()
  if (!selection?.rangeCount) return ''
  const range = selection.getRangeAt(0).cloneRange()
  if (!el.contains(range.startContainer)) return ''
  const block =
    range.startContainer.parentElement?.closest('div,p,li,blockquote') ?? el
  range.setStart(el.contains(block) ? block : el, 0)
  return range.toString()
}
export function acceptsTyping(id: string, region: string, e: KeyboardEvent) {
  const el = editingElement(e)
  if (!el) return true
  if (
    ![
      'compose',
      'recipient-list',
      'search',
      'color-picker',
      'crm-form',
      'calendar-create',
      'dialog',
      'alert',
    ].includes(region)
  )
    return [
      'COMMAND_PALETTE',
      'NEW_AI_CONVERSATION',
      'CYCLE_APP_FOCUS',
      'COPY_PRIVATE_CURRENT_LOCATION_LINK',
    ].includes(id)
  if (region !== 'compose') return true
  if (id === 'FORMAT_LINK') {
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)
      return el.selectionStart !== el.selectionEnd
    const selection = el.ownerDocument.getSelection()
    return (
      !!selection &&
      (!selection.isCollapsed ||
        !!selection.anchorNode?.parentElement?.closest('a[href]'))
    )
  }
  if (id === 'USE_SNIPPET_INLINE') return /(?:^|\n)\s*$/.test(prefixAtCaret(el))
  if (id === 'FORMAT_INDENT_LIST')
    return !!el.ownerDocument
      .getSelection()
      ?.anchorNode?.parentElement?.closest('li')
  if (id === 'UNDO' || id === 'INSTANT_EVENT') return false
  return true
}
