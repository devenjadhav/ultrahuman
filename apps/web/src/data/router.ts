import { useSyncExternalStore } from 'react'
import type { ListId } from '@ultrahuman/core'
type AccountRoute = { accountIndex: number }
export type Route =
  | (AccountRoute &
      (
        | { kind: 'list'; listId: ListId }
        | { kind: 'thread'; threadId: string }
        | { kind: 'search'; q: string }
        | { kind: 'calendar'; parts: string[] }
      ))
  | { kind: 'settings'; parts: string[] }
  | { kind: 'compose'; draftId: string }
const enc = encodeURIComponent
export function parseRoute(input: string): Route {
  const u = new URL(input, 'http://local')
  const [a, b, c, d, ...rest] = u.pathname
    .split('/')
    .slice(1)
    .map((s) => {
      try {
        return decodeURIComponent(s)
      } catch {
        return s
      }
    })
  if (a === 'settings')
    return {
      kind: 'settings',
      parts: [b, c, d, ...rest].filter((x): x is string => !!x),
    }
  if (a === 'compose' && b) return { kind: 'compose', draftId: b }
  const accountIndex = /^\d+$/.test(a ?? '') ? Number(a) : 0
  if (b === 'thread' && c) return { accountIndex, kind: 'thread', threadId: c }
  if (b === 'calendar')
    return {
      accountIndex,
      kind: 'calendar',
      parts: [c, d, ...rest].filter((x): x is string => !!x),
    }
  if (b === 'search')
    return {
      accountIndex,
      kind: 'search',
      q: u.searchParams.get('q') ?? c ?? '',
    }
  return {
    accountIndex,
    kind: 'list',
    listId:
      b === 'inbox' && c === 'split' && d
        ? `split:${d}`
        : b === 'list' && c
          ? (c as ListId)
          : 'inbox',
  }
}
export function href(r: Route): string {
  switch (r.kind) {
    case 'settings':
      return '/' + ['settings', ...r.parts.map(enc)].join('/')
    case 'compose':
      return '/compose/' + enc(r.draftId)
  }
  const p = '/' + r.accountIndex + '/'
  switch (r.kind) {
    case 'thread':
      return p + 'thread/' + enc(r.threadId)
    case 'calendar':
      return p + ['calendar', ...r.parts.map(enc)].join('/')
    case 'search':
      return p + 'search?' + new URLSearchParams({ q: r.q })
    case 'list':
      return (
        p +
        (r.listId === 'inbox'
          ? 'inbox'
          : r.listId.startsWith('split:')
            ? 'inbox/split/' + enc(r.listId.slice(6))
            : 'list/' + enc(r.listId))
      )
  }
}
export function navigate(r: Route) {
  const old = parseRoute(location.href)
  const background =
    r.kind === 'thread' &&
    'accountIndex' in old &&
    r.accountIndex === old.accountIndex
      ? old.kind === 'thread'
        ? history.state?.background
        : location.pathname + location.search
      : undefined
  if (
    r.kind === 'thread' &&
    old.kind === 'thread' &&
    r.accountIndex === old.accountIndex
  )
    history.replaceState({ background }, '', href(r))
  else history.pushState({ background }, '', href(r))
  window.dispatchEvent(new Event('popstate'))
}
export function closeThread() {
  if (history.state?.background) history.back()
  else {
    const r = parseRoute(location.href)
    if (r.kind === 'thread') {
      history.replaceState(
        {},
        '',
        href({ kind: 'list', accountIndex: r.accountIndex, listId: 'inbox' }),
      )
      window.dispatchEvent(new Event('popstate'))
    }
  }
}
const subscribe = (fn: () => void) => {
  window.addEventListener('popstate', fn)
  return () => window.removeEventListener('popstate', fn)
}
export function useRoute() {
  return parseRoute(useSyncExternalStore(subscribe, () => location.href))
}
