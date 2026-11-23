import { expect, it, vi } from 'vitest'
import {
  CommandRegistry,
  RecentCommands,
  fuzzyScore,
  type Command,
  type Usage,
} from '@ultrahuman/core/commands'
it('scores boundaries, consecutive characters and exact prefixes and reports half-open ranges', () => {
  expect(fuzzyScore('mt', 'MoveThread')?.ranges).toEqual([
    [0, 1],
    [4, 5],
  ])
  expect(fuzzyScore('arch', 'archive')!.score).toBeGreaterThan(
    fuzzyScore('arch', 'search')!.score,
  )
  expect(fuzzyScore('abc', 'a b c')!.ranges).toEqual([
    [0, 1],
    [2, 3],
    [4, 5],
  ])
  expect(fuzzyScore('aa', 'a')).toBeNull()
  expect(fuzzyScore('', 'abc')?.ranges).toEqual([])
})
it('filters by availability and ranks recently used commands across reloads', () => {
  let data: Record<string, Usage> = {},
    now = 0
  const storage = {
    load: () => data,
    save: (v: Record<string, Usage>) => {
      data = v
    },
  }
  const recent = new RecentCommands(storage, () => now),
    reg = new CommandRegistry(recent)
  const base: Command = {
    id: 'a',
    title: 'Archive',
    scope: 'global',
    section: 'Actions',
    run: vi.fn(),
  }
  const remove = reg.register(base)
  reg.register({ ...base, id: 'b', title: 'Block', scope: 'thread' })
  reg.register({ ...base, id: 'c', hidden: true })
  reg.register({ ...base, id: 'd', when: () => false })
  expect(reg.list({ scope: 'list' })).toEqual([base])
  expect(() => reg.register(base)).toThrow()
  recent.record('b')
  recent.record('b')
  expect(reg.suggestCommands('', { scope: 'thread' })[0]?.command.id).toBe('b')
  const before = recent.score('b')
  now += 86400000
  expect(new RecentCommands(storage, () => now).score('b')).toBeLessThan(before)
  remove()
  expect(reg.get('a')).toBeUndefined()
})
it('records successful executions and checks availability immediately before running', async () => {
  const registry = new CommandRegistry(),
    command: Command = {
      id: 'schedule',
      scope: 'compose',
      section: 'Compose',
      title: 'Send Later',
      args: { kind: 'time' },
      run: (_ctx, value) => value,
    }
  registry.register(command)
  await expect(registry.run(command.id, { scope: 'list' }, 42)).rejects.toThrow(
    'unavailable',
  )
  expect(registry.recent.score(command.id)).toBe(0)
  expect(await registry.run(command.id, { scope: 'compose' }, 42)).toBe(42)
  expect(registry.recent.score(command.id)).toBeGreaterThan(0)
})
