import { useState } from 'react'
import type { Account, ListPage } from '@ultrahuman/core'
import { Client } from '../../data/api/client'
import { fakeServer } from '../../data/dev/fakeServer'
import { Runtime } from '../../data/runtime'
import {
  previewRuntime,
  approveDemoAccount,
} from '../../components/settings/preview/mock'
import { notifyWithSettings } from '../../components/settings/notifications'

// The settings fixture owns simulated consent, account changes and catalog
// writes. Each mailbox keeps a normal fake modifier queue and mailbox fixture.
export function demoRuntime() {
  const catalog = previewRuntime()
  const clients = new Map([['demo', fakeServer(undefined, catalog.bus).api]])
  const jobs = new Map<string, Client>()
  async function owner(path: string) {
    const [, , key, id] = path.split('/')
    if (key === 'modifiers') return jobs.get(id!)
    if (
      !key ||
      key === 'accounts' ||
      /^\/api\/[^/]+\/(splits|snippets)(?:\?|$)/.test(path)
    )
      return
    const accountId = decodeURIComponent(key)
    if (!clients.has(accountId)) {
      const accounts = await catalog.api.get<Account[]>('/api/accounts')
      const account = accounts.find((a) => a.id === accountId)
      if (!account) throw Error('Unknown demo account')
      clients.set(accountId, fakeServer(account, catalog.bus).api)
    }
    return clients.get(accountId)
  }
  class DemoClient extends Client {
    override async get<T>(path: string, signal?: AbortSignal) {
      return ((await owner(path)) ?? catalog.api).get<T>(path, signal)
    }
    override async post<T>(path: string, body: unknown) {
      if (path === '/api/accounts/google/start') {
        const result = await catalog.api.post<{ url: string }>(path, body)
        const url = new URL(result.url)
        url.pathname = '/'
        return { url: url.href } as T
      }
      const client = (await owner(path)) ?? catalog.api
      const result = await client.post<T>(path, body)
      if (path.endsWith('/modifiers'))
        jobs.set((result as { id: string }).id, client)
      return result
    }
    // Every transport the Client exposes has to reach the owning fixture;
    // anything left on the base class would hit the real network.
    override async put<T>(path: string, body: unknown) {
      return ((await owner(path)) ?? catalog.api).put<T>(path, body)
    }
    override async patch<T>(path: string, body: unknown) {
      return ((await owner(path)) ?? catalog.api).patch<T>(path, body)
    }
    override async delete<T>(path: string) {
      return ((await owner(path)) ?? catalog.api).delete<T>(path)
    }
    override async searchPage(
      path: string,
      preview: (page: ListPage) => void,
      signal?: AbortSignal,
    ) {
      return ((await owner(path)) ?? catalog.api).searchPage(
        path,
        preview,
        signal,
      )
    }
    override upload(
      ...args: Parameters<Client['upload']>
    ): ReturnType<Client['upload']> {
      return owner(args[0]).then((client) =>
        (client ?? catalog.api).upload(...args),
      )
    }
    override invalidate(path: string) {
      super.invalidate(path)
      catalog.api.invalidate(path)
      for (const client of clients.values()) client.invalidate(path)
    }
  }
  return new Runtime(
    new DemoClient('http://local.test'),
    catalog.bus,
    notifyWithSettings,
  )
}
export function DemoConsent({ token }: { token: string }) {
  const [message, setMessage] = useState('')
  return (
    <main className="shell-page">
      <h1>Connect a demo account</h1>
      {message ? (
        <p role="status">{message}</p>
      ) : (
        <button
          onClick={() => {
            try {
              approveDemoAccount(token)
              setMessage('Account connected. Return to Ultrahuman.')
            } catch (e) {
              setMessage(String(e))
            }
          }}
        >
          Connect demo account
        </button>
      )}
    </main>
  )
}
