import { readFileSync } from 'node:fs'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import * as icons from '../src/icons'
it('renders all catalog entries as decorative SVGs and scales them', () => {
  const names = readFileSync('src/icons/CATALOG.md', 'utf8')
    .split('\n')
    .map((row) => /^\| (Icon\w+) \|/.exec(row)?.[1])
    .filter(Boolean)
  expect(names.length).toBeGreaterThan(150)
  const { container } = render(
    <>
      {names.map((name) => {
        const Icon = icons[name as keyof typeof icons]
        return <Icon size={24} key={name} />
      })}
    </>,
  )
  const rendered = container.querySelectorAll(
    'svg[aria-hidden=true][width="24"][height="24"]',
  )
  expect(rendered.length).toBeGreaterThanOrEqual(names.length)
  expect([...rendered].every((svg) => svg.childElementCount > 0)).toBe(true)
})
