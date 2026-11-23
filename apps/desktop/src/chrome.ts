import type { StripAction } from './chrome-types'
const bar = document.querySelector<HTMLElement>('.TabBar')!
const list = document.querySelector<HTMLElement>('.Tabs')!
const strip = window.Strip
const accountColors: Record<string, string> = {
  thistle: '#c4bbd3',
  orchid: '#e4cde0',
  bubblegum: '#efcbe9',
  sea: '#b2cae5',
  water: '#aed8ea',
  shell: '#cfdfe1',
  woods: '#aec8cb',
  grass: '#b4e3cc',
  leaf: '#d1d6b7',
  wine: '#d8baba',
  blush: '#edbcb5',
  honey: '#f5d2aa',
}
function button(label: string, glyph: string, action: StripAction, id?: string) {
  const b = document.createElement('button')
  b.type = 'button'
  b.title = label
  b.setAttribute('aria-label', label)
  b.textContent = glyph
  b.onclick = (e) => {
    e.stopPropagation()
    strip.act(action, id)
  }
  return b
}
const controls = document.createElement('div')
bar.append(controls)
if (strip.platform === 'darwin') {
  controls.className = 'Mac-WindowControls'
  for (const [label, glyph, action] of [
    ['Close', '×', 'closeWindow'],
    ['Minimize', '−', 'minimize'],
    ['Full Screen', '+', 'fullscreen'],
  ] as const) {
    const control = button(label, glyph, action)
    control.onclick = (e) => strip.act(action === 'fullscreen' && e.altKey ? 'maximize' : action)
    controls.append(control)
  }
}
if (strip.platform === 'win32') {
  controls.className = 'Windows-WindowControls'
  controls.append(
    button('Minimize', '−', 'minimize'),
    button('Maximize or restore', '□', 'maximize'),
    button('Close', '×', 'closeWindow'),
  )
  list.classList.add('Tabs-Windows')
  const menu = button('Application menu', '☰', 'menu')
  menu.className = 'MenuButton'
  bar.append(menu)
}
bar.ondblclick = (e) => {
  if (e.target === bar || e.target === list) strip.act('maximize')
}
const finder = document.createElement('div')
finder.className = 'FindInPage Tabs-item'
const input = document.createElement('input')
input.className = 'FindInPage-input'
input.setAttribute('aria-label', 'Find in page')
input.type = 'search'
const count = document.createElement('span')
count.className = 'FindInPage-count'
const closeFind = document.createElement('button')
closeFind.textContent = '×'
closeFind.setAttribute('aria-label', 'Close find')
closeFind.onclick = () => strip.stopFind()
input.oninput = () => {
  count.textContent = ''
  strip.find(input.value, false, true)
}
input.onkeydown = (e) => {
  if (e.key === 'Escape') strip.stopFind()
  if (e.key === 'Enter') strip.find(input.value, true, !e.shiftKey)
}
finder.append(input, count, closeFind)
strip.onFind((event) => {
  if (event === 'show') {
    finder.classList.add('isVisible')
    input.focus()
    input.select()
  } else if (event === 'hide') finder.classList.remove('isVisible')
  else count.textContent = event.activeMatchOrdinal + ' / ' + event.matches
})
strip.onState((state) => {
  document.body.style.background = state.image ? 'transparent' : state.background
  controls.hidden = state.fullscreen && strip.platform === 'darwin'
  controls.classList.toggle('windowIsBlurred', !state.focused)
  document.body.className = state.image ? 'zero' : state.theme
  if (state.theme === 'light' || state.theme === 'dark') {
    document.body.dataset.originMode = state.theme
    document.body.dataset.originTheme = 'superhuman'
  } else {
    delete document.body.dataset.originMode
    delete document.body.dataset.originTheme
  }
  const refocus = document.activeElement === input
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
      color.style.backgroundColor = accountColors[tab.account.color] ?? tab.account.color
      title.append(color)
    }
    title.append(tab.title)
    item.append(title)
    if (state.tabs.length > 1) {
      const close = button('Close tab', '×', 'close', tab.id)
      close.className = 'close'
      item.append(close)
      item.onauxclick = (e) => {
        if (e.button === 1) strip.act('close', tab.id)
      }
    }
    if (tab.account) {
      const copy = button('Copy URL', '⧉', 'copy', tab.id)
      copy.className = 'copy'
      item.append(copy)
      if (state.tabs.length > 1) item.classList.add('Tabs-tab-icons-2')
    }
    item.onclick = () => strip.act('select', tab.id)
    item.onkeydown = (e) => {
      if (e.target === item && ['Enter', ' '].includes(e.key)) {
        e.preventDefault()
        item.click()
      }
    }
    item.draggable = true
    item.ondragstart = (e) => e.dataTransfer?.setData('application/x-ultrahuman-tab', tab.id)
    item.ondragover = (e) => e.preventDefault()
    item.ondrop = (e) => {
      e.preventDefault()
      strip.act('reorder', e.dataTransfer?.getData('application/x-ultrahuman-tab'), tab.id)
    }
    list.append(item)
  }
  const add = button('Add account', '', 'add')
  add.className = 'Tabs-item Tabs-add'
  add.innerHTML = '<svg viewBox="0 0 8 8"><path d="M3.5 0h1v8h-1zM0 3.5h8v1H0z"/></svg>'
  list.append(finder, add)
  if (refocus) input.focus()
})
