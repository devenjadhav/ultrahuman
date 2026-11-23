import { describe, expect, it, vi } from 'vitest'
import { Tabs } from '../src/tabs'
import { parseLink, externalAllowed } from '../src/links'
import { menuTree } from '../src/menu'
import { Notifications } from '../src/notifications'
import type { MenuItemConstructorOptions as Item } from 'electron'

describe('account tabs', () => {
  it('persists order and selection, and chooses the adjacent tab on close', () => {
    const tabs = new Tabs()
    const a = tabs.selected,
      b = tabs.add().id,
      c = tabs.add().id
    tabs.reorder(c, a)
    const restored = new Tabs(JSON.parse(JSON.stringify(tabs.snapshot())))
    expect(restored.items.map((t) => t.id)).toEqual([c, a, b])
    expect(restored.selected).toBe(c)
    restored.close(c)
    expect(restored.selected).toBe(a)
    restored.close(b)
    expect(restored.close(a)).toBe(false)
  })
  it('keeps a restored active tab within the 20-tab limit', () => {
    const tabs = new Tabs()
    for (let i = 0; i < 25; i++) tabs.add()
    const restored = new Tabs(tabs.snapshot())
    expect(restored.items).toHaveLength(20)
    expect(restored.active.id).toBe(tabs.selected)
    expect(restored.overflowNeighbor).toBe(restored.items.at(-2))
  })
  it('cycles in either direction and addresses numbered tabs', () => {
    const t = new Tabs()
    const first = t.selected,
      last = t.add().id
    expect(t.shortcut('Tab', true, false, false, true)).toBe(true)
    expect(t.selected).toBe(first)
    t.shortcut('Tab', true, false, true, true)
    expect(t.selected).toBe(last)
    t.shortcut('1', false, true, false, true)
    expect(t.selected).toBe(first)
    expect(t.shortcut('2', true, false, false, true)).toBe(false)
    t.shortcut('2', true, false, false, false)
    expect(t.selected).toBe(last)
  })
})
describe('protocol links', () => {
  it('decodes repeated mail headers, literal plus, unicode and body newlines', () => {
    expect(
      parseLink(
        'mailto:a+inbox@x,b@x?To=c@x&cc=d@x,e@x&CC=f@x&BCC=g@x&subject=H%C3%A9%20%26%20hi&body=1%0D%0A2+3',
      ),
    ).toEqual({
      type: 'compose',
      to: ['a+inbox@x', 'b@x', 'c@x'],
      cc: ['d@x', 'e@x', 'f@x'],
      bcc: ['g@x'],
      subject: 'Hé & hi',
      body: '1\r\n2+3',
    })
  })
  it('routes add-account links to the optional target mailbox', () => {
    expect(parseLink('ultrahuman://add-account')).toMatchObject({ type: 'add-account' })
    expect(parseLink('ultrahuman://add-account?accountId=two')).toEqual({ type: 'add-account', accountId: 'two' })
    expect(parseLink('ultrahuman://add-account/u')).toBeNull()
  })
  it('routes compose and thread links with optional accounts', () => {
    expect(parseLink('ultrahuman://compose?accountId=a')).toMatchObject({ type: 'compose', accountId: 'a' })
    expect(parseLink('ultrahuman://thread/account/thread%201')).toEqual({
      type: 'thread',
      accountId: 'account',
      threadId: 'thread 1',
    })
    expect(parseLink('ultrahuman://thread/id?accountId=a')).toMatchObject({ accountId: 'a', threadId: 'id' })
  })
  it.each([
    'https://example.org',
    'ultrahuman://thread/',
    'mailto:%',
    'mailto:a?subject=%0aBad',
    'ultrahuman://oops',
  ])('ignores invalid route %s', (value) => expect(parseLink(value)).toBeNull())
  it('restricts external protocols', () => {
    for (const url of ['file:///tmp/x', 'javascript:alert(1)', 'data:text/plain,x', 'invalid'])
      expect(externalAllowed(url)).toBe(false)
    expect(externalAllowed('tel:+1555')).toBe(true)
  })
})
describe('native menus', () => {
  const sub = (items: Item[], name: string) =>
    items.find((i) => (i.label ?? i.role) === name)?.submenu as Item[]
  it.each(['darwin', 'win32', 'linux'])('builds actions for %s', (platform) => {
    const run = vi.fn(),
      items = menuTree(platform, run, true, false, false)
    const next = sub(items, 'window').find((i) => i.label === 'Next Tab')!
    expect(next.accelerator).toBe('CommandOrControl+Shift+]')
    Reflect.apply(next.click!, null, [])
    expect(run).toHaveBeenCalledWith('next')
    const update = sub(items, platform === 'darwin' ? 'Ultrahuman' : 'Help').find((i) =>
      i.label?.startsWith('Check for Updates'),
    )
    expect(update?.enabled).toBe(false)
    expect(sub(items, 'Edit').at(-1)?.checked).toBe(true)
  })
})
it('routes replacement notification actions to their original account tab', () => {
  const callbacks: ((event: 'NOTIFICATION_ACTION', action: number) => void)[] = []
  const route = vi.fn()
  const center = new Notifications((_n, emit) => {
    callbacks.push(emit)
    return { show() {}, close() {} }
  }, route)
  const notice = { id: '1', title: 'Mail', body: 'Hello', accountId: 'a', threadId: 'first' }
  center.put('A', notice, false)
  center.put('B', { ...notice, accountId: 'b' }, false)
  center.put('A', { ...notice, threadId: 'second' }, true)
  callbacks[0]!('NOTIFICATION_ACTION', 0)
  callbacks[2]!('NOTIFICATION_ACTION', 1)
  expect(route).toHaveBeenCalledTimes(1)
  expect(route).toHaveBeenCalledWith('A', 'NOTIFICATION_ACTION', {
    id: '1',
    accountId: 'a',
    threadId: 'second',
    action: 1,
  })
  center.clear('A', '1')
  callbacks[1]!('NOTIFICATION_ACTION', 0)
  expect(route.mock.lastCall?.[0]).toBe('B')
})
