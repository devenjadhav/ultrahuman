import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Account } from '@ultrahuman/core'
import { useStore } from 'zustand'
import { Client } from '../../../data/api/client'
import { Runtime } from '../../../data/runtime'
import {
  DataContext,
  AccountContext,
  useAccounts,
  useList,
  useThreadRow,
} from '../../../data/hooks'
import { parseRoute, useRoute } from '../../../data/router'
import { notifyWithSettings } from '../notifications'
import { SettingsSurface, SettingsGear } from '../Surface'
import { openSettings } from '../controller'
import { settings, useSettings } from '../store'
import { FirstRunGate } from '../../onboarding'
import { approveDemoAccount, previewRuntime } from './mock'
import '../_tokens.dev.css'
import './preview.css'
function Row({ id }: { id: string }) {
  const thread = useThreadRow(id)
  if (!thread) return null
  return (
    <div className="preview-thread">
      <i style={{ opacity: thread.unreadCount ? 1 : 0 }} />
      <strong>
        {thread.participants[0]?.name ?? thread.participants[0]?.email}
      </strong>
      <span>
        {thread.subject} <small>{thread.snippet}</small>
      </span>
      <small>
        {new Date(thread.lastMessageAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        })}
      </small>
    </div>
  )
}
function Inbox({ account }: { account: Account }) {
  const list = useList(account.id, 'inbox')
  return (
    <main className="preview-inbox">
      <h1>Inbox</h1>
      <header>Important　 •　 Other</header>
      {list.ids.map((id) => (
        <Row id={id} key={id} />
      ))}
    </main>
  )
}
function Shell({ account }: { account: Account }) {
  return (
    <AccountContext.Provider value={account.id}>
      <div className="preview-shell">
        <aside className="preview-sidebar">
          <div className="preview-nav">
            <b>{account.displayName}</b>
            {['Inbox', 'Starred', 'Reminders', 'Done', 'Drafts', 'Sent'].map(
              (t) => (
                <p key={t}>{t}</p>
              ),
            )}
          </div>
          <SettingsSurface account={account} />
          <footer className="preview-footer">
            <select
              aria-label="Preview screen"
              value=""
              onChange={(e) => openSettings(e.target.value)}
            >
              <option value="" disabled>
                Preview screens
              </option>
              {[
                ['accounts', 'Accounts'],
                ['theme', 'Theme'],
                ['login', 'Log in'],
                ['account-setup', 'Account setup'],
                ['tutorial', 'Tutorial'],
                ['getting-started-checklist', 'Checklist'],
                ['mobile-download', 'Mobile download'],
                ['install', 'Install'],
              ].map(([v, l]) => (
                <option value={v} key={v}>
                  {l}
                </option>
              ))}
            </select>
            <SettingsGear />
          </footer>
        </aside>
        <Inbox account={account} />
      </div>
    </AccountContext.Provider>
  )
}
function Preview({ rt, fake }: { rt: Runtime; fake: boolean }) {
  const accounts = useAccounts(),
    route = useRoute(),
    [ready, setReady] = useState(false),
    error = useStore(rt.accounts, (s) => s.error)
  useSettings('')
  useEffect(() => {
    const stop = rt.start(!fake)
    void rt.loadAccounts().then(() => setReady(true))
    return stop
  }, [rt, fake])
  const previous =
    route.kind === 'settings'
      ? parseRoute(history.state?.settingsBackground ?? '/')
      : route
  const id =
    'accountIndex' in previous ? accounts[previous.accountIndex]?.id : undefined
  const visible = settings.visibleAccounts(accounts),
    account = visible.find((a) => a.id === id) ?? visible[0]
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={() => rt.loadAccounts()}>Retry</button>
      </p>
    )
  return (
    <FirstRunGate ready={ready}>
      {account && <Shell account={account} />}
    </FirstRunGate>
  )
}
function Consent({ token }: { token: string }) {
  const [message, set] = useState('')
  return (
    <main className="preview-inbox">
      <h1>Connect a preview account</h1>
      {message ? (
        <p>{message}</p>
      ) : (
        <button
          onClick={() => {
            try {
              approveDemoAccount(token)
              set('Account connected. Return to the preview.')
            } catch (e) {
              set(String(e))
            }
          }}
        >
          Connect demo account
        </button>
      )}
    </main>
  )
}
async function boot() {
  const root = createRoot(document.getElementById('root')!),
    fake = import.meta.env.VITE_ULTRAHUMAN_FAKE === '1',
    params = new URLSearchParams(location.search)
  document.body.dataset.originMode = 'light'
  document.body.dataset.originTheme = 'superhuman'
  if (fake && params.has('authorize')) {
    root.render(<Consent token={params.get('authorize')!} />)
    return
  }
  const rt = fake
    ? previewRuntime()
    : new Runtime(
        new Client(
          (await window.NativeApi?.getServerBaseUrl()) ||
            import.meta.env.VITE_ULTRAHUMAN_SERVER_URL ||
            'http://127.0.0.1:7777',
        ),
        undefined,
        notifyWithSettings,
      )
  openSettings(params.get('section') ?? '')
  root.render(
    <DataContext.Provider value={rt}>
      <Preview rt={rt} fake={fake} />
    </DataContext.Provider>,
  )
}
void boot()
