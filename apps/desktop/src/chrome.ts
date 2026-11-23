import type { StripAction } from './chrome-types'
const bar = document.querySelector<HTMLElement>('.TabBar')!
const list = document.querySelector<HTMLElement>('.Tabs')!
const strip = window.Strip
function button(label: string, glyph: string, action: StripAction, id?: string) {
  const b = document.createElement('button')
  b.type = 'button'
  b.title = label
  b.setAttribute('aria-label', label)
  b.textContent = glyph
  b.onclick = e => { e.stopPropagation(); strip.act(action, id) }
  return b
}
if (strip.platform === 'win32') {
  list.classList.add('Tabs-Windows')
  const menu = button('Application menu', '☰', 'menu')
  menu.className = 'MenuButton'
  bar.append(menu)
}
bar.ondblclick = e => { if (e.target === bar || e.target === list) strip.act('maximize') }
strip.onState(state => {
  document.body.style.background = state.background
  document.body.className = state.image ? 'zero' : state.theme
  list.replaceChildren()
  list.style.visibility = state.splash ? 'hidden' : 'visible'
  for (const tab of state.tabs) {
    const item = document.createElement('div')
    item.setAttribute('role', 'tab')
    item.setAttribute('aria-selected', String(tab.id === state.selected))
    item.tabIndex = 0
    item.className = 'Tabs-item Tabs-tab'
    if (tab.id === state.selected && state.focused) item.classList.add('Tabs-tab-active')
    if (!state.focused) item.classList.add('Tabs-tab-blurred')
    item.title = tab.account?.email || tab.title
    const title = document.createElement('div')
    title.className = 'Tabs-tab-title'
    if (tab.account?.color) {
      const color = document.createElement('i')
      color.className = 'Account-color-indicator'
      color.style.backgroundColor = tab.account.color
      title.append(color)
    }
    title.append(tab.title)
    item.append(title)
    if (state.tabs.length > 1) {
      const close = button('Close tab', '×', 'close', tab.id)
      close.className = 'close'
      item.append(close)
      item.onauxclick = e => { if (e.button === 1) strip.act('close', tab.id) }
    }
    if (tab.account) {
      const copy = button('Copy URL', '⧉', 'copy', tab.id)
      copy.className = 'copy'
      item.append(copy)
      if (state.tabs.length > 1) item.classList.add('Tabs-tab-icons-2')
    }
    item.onclick = () => strip.act('select', tab.id)
    item.onkeydown = e => { if (e.target === item && ['Enter',' '].includes(e.key)) { e.preventDefault(); item.click() } }
    item.draggable = true
    item.ondragstart = e => e.dataTransfer?.setData('application/x-ultrahuman-tab', tab.id)
    item.ondragover = e => e.preventDefault()
    item.ondrop = e => { e.preventDefault(); strip.act('reorder', e.dataTransfer?.getData('application/x-ultrahuman-tab'), tab.id) }
    list.append(item)
  }
  const add = button('Add account', '', 'add')
  add.className = 'Tabs-item Tabs-add'
  add.innerHTML = '<svg viewBox="0 0 8 8"><path d="M3.5 0h1v8h-1zM0 3.5h8v1H0z"/></svg>'
  list.append(add)
})
