import type { Account, SplitInbox, Snippet } from '@ultrahuman/core'
import { notifyWithSettings } from '../notifications'
import { fakeServer } from '../../../data/dev/fakeServer'
import { Client } from '../../../data/api/client'
import { Runtime } from '../../../data/runtime'
import { endpoints } from '../../../data/api/endpoints'
const prefix = 'ultrahuman.settings.preview.'
function read<T>(key: string, fallback: T): T {
  return JSON.parse(localStorage.getItem(prefix + key) ?? 'null') ?? fallback
}
function write<T>(key: string, value: T) {
  localStorage.setItem(prefix + key, JSON.stringify(value))
}
export function approveDemoAccount(token: string) {
  if (read('pending', '') !== token)
    throw Error('This sign-in request has expired.')
  const accounts = read<Account[]>('accounts', []),
    n = accounts.length + 1
  const id = crypto.randomUUID()
  write('accounts', [
    ...accounts,
    {
      id,
      email: 'alex+' + n + '@example.com',
      displayName: 'Alex Morgan',
      position: n,
      createdAt: Date.now(),
      provider: 'gmail',
      aliases: [],
    },
  ])
  localStorage.removeItem(prefix + 'pending')
}
export function previewRuntime() {
  const fake = fakeServer()
  const rt = new Runtime(
    new Client(location.origin, async (input, init) => {
      const path = new URL(String(input)).pathname
      const json = (data: unknown) => Response.json(data)
      if (path === '/api/accounts/google/start' && init?.method === 'POST') {
        const token = crypto.randomUUID()
        write('pending', token)
        return json({
          url: location.origin + '/settings-preview.html?authorize=' + token,
        })
      }
      if (path === endpoints.accounts)
        return json([
          ...(await fake.api.get<Account[]>(path)),
          ...read<Account[]>('accounts', []),
        ])
      const match = path.match(/^\/api\/([^/]+)\/(splits|snippets)$/)
      if (match) {
        const type = match[2]!,
          initial =
            match[1] === 'demo'
              ? await fake.api.get<(SplitInbox | Snippet)[]>(path)
              : []
        const rows = read(path, initial)
        if (init?.method === 'POST') {
          const value = JSON.parse(String(init.body)) as SplitInbox | Snippet
          write(path, [...rows.filter((row) => row.id !== value.id), value])
          return json(value)
        }
        return json(rows)
      }
      if (path.startsWith('/api/') && !path.startsWith('/api/demo/'))
        return json(
          path.includes('/lists/')
            ? { threads: [], nextCursor: null, total: 0 }
            : path.endsWith('/sync')
              ? { phase: 'idle' }
              : [],
        )
      return json(await fake.api.get(path + new URL(String(input)).search))
    }),
    fake.bus,
    notifyWithSettings,
  )
  window.addEventListener('storage', (e) => {
    if (e.key === prefix + 'accounts') rt.bus.emit({ type: 'accounts.changed' })
  })
  return rt
}
