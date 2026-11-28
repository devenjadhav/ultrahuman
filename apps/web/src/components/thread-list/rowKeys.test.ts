import { expect, it } from 'vitest'
import { rowKeys } from './rowKeys'

it('retains overlapping rows and reassigns only vacated slots in DOM order', () => {
  const first = rowKeys(new Map(), ['a', 'b', 'c', 'd'])
  expect([...rowKeys(first, ['c', 'd', 'e', 'f', 'g'])]).toEqual([
    ['c', 2], ['d', 3], ['e', 0], ['f', 1], ['g', 4],
  ])
  expect([...first.values()]).toEqual([0, 1, 2, 3])
})

it('retires the focused slot when its conversation leaves the window', () => {
  const first = rowKeys(new Map(), ['a', 'b', 'c'])
  expect([...rowKeys(first, ['d', 'e', 'f'], 'b').values()]).toEqual([0, 2, 3])
  expect([...rowKeys(first, [], 'b')]).toEqual([])
})
