import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react'

export type ComputedTheme = 'light' | 'dark' | 'snow' | 'carbon'
export type ThemeSetting = ComputedTheme | 'auto' | 'origin-auto'
type Root = Document | HTMLElement

function resolve(setting: ThemeSetting, dark: boolean): ComputedTheme {
  switch (setting) {
    case 'auto':
      return dark ? 'carbon' : 'snow'
    case 'origin-auto':
      return dark ? 'dark' : 'light'
    case 'snow':
    case 'carbon':
    case 'dark':
      return setting
    default:
      return 'light'
  }
}

const subscriptions = new WeakMap<HTMLElement, () => void>()
export function applyTheme(
  setting: ThemeSetting,
  root: Root = document,
  changed?: (theme: ComputedTheme) => void,
) {
  const element = 'body' in root ? root.body : root
  subscriptions.get(element)?.()
  const media = element.ownerDocument.defaultView?.matchMedia?.(
    '(prefers-color-scheme: dark)',
  )
  const update = () => {
    const theme = resolve(setting, !!media?.matches)
    for (const name of [...element.classList])
      if (name.startsWith('Theme-')) element.classList.remove(name)
    element.classList.add('Theme-' + theme)
    if (theme === 'light') element.classList.add('Theme-snow')
    if (theme === 'dark') element.classList.add('Theme-carbon')
    element.dataset.originTheme = 'superhuman'
    element.dataset.originMode =
      theme === 'dark' || theme === 'carbon' ? 'dark' : 'light'
    changed?.(theme)
  }
  update()
  if (setting.endsWith('auto')) media?.addEventListener('change', update)
  const dispose = () => {
    media?.removeEventListener('change', update)
    if (subscriptions.get(element) === dispose) subscriptions.delete(element)
  }
  subscriptions.set(element, dispose)
  return dispose
}

const Context = createContext<{ setting: ThemeSetting; theme: ComputedTheme }>({
  setting: 'light',
  theme: 'light',
})
export const useTheme = () => useContext(Context)
export const darkScope = {
  'data-origin-theme': 'superhuman',
  'data-origin-mode': 'dark',
} as const
export function ThemeProvider({
  setting = 'light',
  root,
  children,
}: {
  setting?: ThemeSetting
  root?: Root
  children: ReactNode
}) {
  const [theme, setTheme] = useState<ComputedTheme>(() =>
    resolve(setting, false),
  )
  useLayoutEffect(() => applyTheme(setting, root, setTheme), [setting, root])
  return (
    <Context.Provider value={{ setting, theme }}>{children}</Context.Provider>
  )
}
