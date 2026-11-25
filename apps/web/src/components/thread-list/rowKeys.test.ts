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

it('inserts a short prefix without moving the overlapping rows behind a recycled tail', () => {
  const down = rowKeys(new Map(), ['b', 'c', 'd', 'e'])
  const up = rowKeys(down, ['a', 'b', 'c', 'd'], 'c')
  expect([...up.values()]).toEqual([4, 0, 1, 2])
  expect([...rowKeys(up, ['b', 'c', 'd', 'e']).values()]).toEqual([0, 1, 2, 4])
})

it('recycles a large incoming prefix unless a retained control has focus', () => {
  const down = rowKeys(new Map(), ['d', 'e', 'f', 'g'])
  const incoming = ['a', 'b', 'c', 'd']
  expect([...rowKeys(down, incoming).values()]).toEqual([1, 2, 3, 0])
  expect([...rowKeys(down, incoming, 'd').values()]).toEqual([4, 5, 6, 0])
})
