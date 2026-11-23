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

export function readThemeSetting(
  email: string,
  storage?: Storage,
): ThemeSetting {
  try {
    const setting = (storage ?? globalThis.localStorage).getItem(
      email + ':theme',
    )
    switch (setting) {
      case 'snow':
      case 'carbon':
      case 'auto':
      case 'light':
      case 'dark':
      case 'origin-auto':
        return setting
    }
  } catch {
    /* Private contexts can deny storage. */
  }
  return 'light'
}
/** Share the host's registered font faces with a same-origin reading or editing frame. */
export function syncEmailFonts(frame: HTMLIFrameElement) {
  const content = frame.contentDocument
  if (!content?.body) return
  // FontFace objects retain their trusted host stylesheet as the resource owner.
  // The reader can keep its default-src 'none' policy for sender content.
  frame.ownerDocument.fonts?.forEach((face) => {
    if (face.family.includes(' Email') || face.family.includes('emoji')) {
      content.fonts?.add(face)
    }
  })
  content.body.style.fontFamily = getComputedStyle(frame).getPropertyValue(
    '--uh-email-font-family',
  )
}

export interface ThemeOptions {
  legacyOrigin?: boolean
  onChange?: (theme: ComputedTheme) => void
}
const subscriptions = new WeakMap<HTMLElement, () => void>()
export function applyTheme(
  setting: ThemeSetting = 'light',
  root: Root = document,
  { legacyOrigin = false, onChange }: ThemeOptions = {},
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
    if (legacyOrigin && theme === 'snow')
      element.classList.add('Theme-legacy-origin', 'Theme-light')
    else if (legacyOrigin && theme === 'carbon')
      element.classList.add('Theme-dark', 'Theme-legacy-origin')
    else {
      element.classList.add('Theme-' + theme)
      if (!legacyOrigin && theme === 'light')
        element.classList.add('Theme-snow')
      if (!legacyOrigin && theme === 'dark')
        element.classList.add('Theme-carbon')
    }
    element.dataset.originTheme = 'superhuman'
    element.dataset.originMode =
      theme === 'dark' || theme === 'carbon' ? 'dark' : 'light'
    onChange?.(theme)
  }
  update()
  if (setting === 'auto' || setting === 'origin-auto')
    media?.addEventListener('change', update)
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
  setting: supplied,
  email,
  legacyOrigin,
  reduceMotion,
  root,
  children,
}: {
  setting?: ThemeSetting
  root?: Root
  email?: string
  legacyOrigin?: boolean
  reduceMotion?: boolean
  children: ReactNode
}) {
  const setting = supplied ?? (email ? readThemeSetting(email) : 'light')
  useLayoutEffect(() => {
    if (!email || !supplied) return
    try {
      globalThis.localStorage.setItem(email + ':theme', supplied)
    } catch {
      /* The active theme still applies. */
    }
  }, [email, supplied])
  useLayoutEffect(() => {
    if (reduceMotion === undefined) return
    const target = root ?? document
    const element = 'body' in target ? target.body : target
    element.toggleAttribute('data-reduce-motion', reduceMotion)
    return () => {
      element.removeAttribute('data-reduce-motion')
    }
  }, [root, reduceMotion])
  const [theme, setTheme] = useState<ComputedTheme>(() =>
    resolve(setting, false),
  )
  useLayoutEffect(
    () => applyTheme(setting, root, { legacyOrigin, onChange: setTheme }),
    [setting, root, legacyOrigin],
  )
  return (
    <Context.Provider value={{ setting, theme }}>{children}</Context.Provider>
  )
}
