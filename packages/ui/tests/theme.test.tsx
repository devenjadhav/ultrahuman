import { act, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import {
  applyTheme,
  ThemeProvider,
  useTheme,
  type ThemeSetting,
} from '../src/theme'
const matrix: [ThemeSetting, boolean, string, string][] = [
  ['snow', false, 'Theme-snow', 'light'],
  ['carbon', false, 'Theme-carbon', 'dark'],
  ['light', true, 'Theme-light Theme-snow', 'light'],
  ['dark', false, 'Theme-dark Theme-carbon', 'dark'],
  ['auto', false, 'Theme-snow', 'light'],
  ['auto', true, 'Theme-carbon', 'dark'],
  ['origin-auto', false, 'Theme-light Theme-snow', 'light'],
  ['origin-auto', true, 'Theme-dark Theme-carbon', 'dark'],
]
function media(dark: boolean) {
  const query = Object.assign(new EventTarget(), { matches: dark })
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => query),
  )
  return query
}
it.each(matrix)(
  'applies %s with OS dark=%s',
  (setting, dark, classes, mode) => {
    media(dark)
    const root = document.createElement('div')
    root.className = 'existing Theme-obsolete'
    const dispose = applyTheme(setting, root)
    expect(root.className).toEqual('existing ' + classes)
    expect(root.dataset).toMatchObject({
      originTheme: 'superhuman',
      originMode: mode,
    })
    dispose()
  },
)
it('updates context and body on OS changes and unregisters replaced subscriptions', () => {
  const query = media(false)
  function Sample() {
    return <output>{useTheme().theme}</output>
  }
  const { rerender } = render(
    <ThemeProvider setting="origin-auto">
      <Sample />
    </ThemeProvider>,
  )
  act(() => {
    query.matches = true
    query.dispatchEvent(new Event('change'))
  })
  expect(screen.getByRole('status').textContent).toBe('dark')
  expect(document.body.dataset.originMode).toBe('dark')
  rerender(
    <ThemeProvider setting="snow">
      <Sample />
    </ThemeProvider>,
  )
  act(() => query.dispatchEvent(new Event('change')))
  expect(document.body.className).toBe('Theme-snow')
})
it('seeds the preboot setting for an account and applies the optional legacy bridge', () => {
  const email = 'editor@example.test'
  media(false)
  const { rerender } = render(
    <ThemeProvider email={email} setting="snow" legacyOrigin>
      <span />
    </ThemeProvider>,
  )
  expect(localStorage.getItem(email + ':theme')).toBe('snow')
  expect(document.body.className).toBe('Theme-legacy-origin Theme-light')
  rerender(
    <ThemeProvider email={email} legacyOrigin setting="carbon">
      <span />
    </ThemeProvider>,
  )
  expect(document.body.className).toBe('Theme-dark Theme-legacy-origin')
  rerender(
    <ThemeProvider email={email}>
      <span />
    </ThemeProvider>,
  )
  expect(document.body.className).toBe('Theme-carbon')
  localStorage.removeItem(email + ':theme')
})
