import { expect, it } from 'vitest'
import { customLabelStyle } from './threadLabel'

it('keeps readable custom provider ink and supplies AA ink for low-contrast pairs', () => {
  const ink = (background: string, text: string) =>
    customLabelStyle({ background, text })?.['--reader-label-foreground']
  expect(ink('#e5f1f7', '#133550')).toBe('#133550')
  expect(ink('#526172', '#555555')).toBe('#fff')
  expect(ink('#d8cbbf', '#f8ead8')).toBe('#000')
  expect(ink('#767676', 'invalid')).toBe('#000')
  expect(customLabelStyle(undefined)).toBeUndefined()
})
