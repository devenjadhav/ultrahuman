import { Key } from '@ultrahuman/ui'
import '../settings/settings.css'
import { MailWordmark } from '../settings/SettingsGlyph'
import { useEffect, useRef, useState } from 'react'
import type { Account } from '@ultrahuman/core'
import { useRuntime, useAccounts } from '../../data/hooks'
import { native } from '../settings/theme'
import { settings, palette, useSettings } from '../settings/store'
type Flow = {
  phase: 'idle' | 'starting' | 'waiting' | 'error'
  url?: string
  message?: string
}
type Props = { onConnected: (account: Account) => void }
export function AuthButtons({
  onConnected,
  login = false,
}: { login?: boolean } & Props) {
  const rt = useRuntime(),
    seq = useRef(0),
    [flow, set] = useState<Flow>({ phase: 'idle' })
  const [known, setKnown] = useState<string[]>([])
  const [restore, offerRestore] = useState<Account[]>([])
  const done = useRef(onConnected)
  done.current = onConnected
  function cancel() {
    seq.current++
    set({ phase: 'idle' })
    void native()?.setPendingAuthProvider(null).catch(console.error)
  }
  useEffect(
    () => () => {
      seq.current++
      void native()?.setPendingAuthProvider(null).catch(console.error)
    },
    [],
  )
  useEffect(() => {
    if (flow.phase !== 'waiting' && flow.phase !== 'starting') return
    const token = seq.current
    function check() {
      const account = settings
        .visibleAccounts(rt.accounts.getState().items)
        .find((a) => !known.includes(a.id))
      if (account && seq.current === token) {
        cancel()
        done.current(account)
      }
    }
    check()
    const off = rt.accounts.subscribe(check)
    const changed = rt.bus.subscribe(async (event) => {
      if (event.type !== 'accounts.changed') return
      await rt.loadAccounts()
      if (seq.current !== token || rt.accounts.getState().error) return
      const items = rt.accounts.getState().items
      const added = items.find((a) => !known.includes(a.id))
      if (added) {
        settings.reconnect(added.id)
        cancel()
        done.current(added)
      } else {
        const hidden = items.filter((a) =>
          settings.snapshot().disconnected.includes(a.id),
        )
        cancel()
        offerRestore(hidden)
        set({
          phase: 'error',
          message: hidden.length
            ? 'Choose a locally removed account to show again.'
            : 'This account is already connected.',
        })
      }
    })
    const refresh = () => {
      void rt.loadAccounts()
    }
    window.addEventListener('focus', refresh)
    const timer = setTimeout(() => {
      cancel()
      set({
        phase: 'error',
        message: 'Sorry, this login attempt has expired. Please try again.',
      })
    }, 600000)
    return () => {
      window.removeEventListener('focus', refresh)
      clearTimeout(timer)
      off()
      changed()
    }
  }, [flow.phase, known, rt])
  async function open(url: string, reserved?: Window | null) {
    const parsed = new URL(url)
    if (
      parsed.protocol !== 'https:' &&
      !(
        parsed.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(parsed.hostname)
      )
    )
      throw Error('Invalid sign-in URL')
    if (native()) await native()!.openExternal(url)
    else {
      const popup =
        reserved === undefined ? window.open('about:blank', '_blank') : reserved
      if (!popup) throw Error('Allow pop-ups to open the sign-in page.')
      popup.opener = null
      popup.location.href = url
    }
  }
  async function start() {
    const token = ++seq.current
    offerRestore([])
    setKnown(rt.accounts.getState().items.map((a) => a.id))
    set({ phase: 'starting' })
    const reserved = native() ? undefined : window.open('about:blank', '_blank')
    if (reserved) reserved.opener = null
    try {
      await native()?.setPendingAuthProvider('google')
      const { url } = await rt.api.post<{ url: string }>(
        '/api/accounts/google/start',
        undefined,
      )
      if (seq.current !== token) {
        reserved?.close()
        return
      }
      set({ phase: 'waiting', url })
      try {
        await open(url, reserved)
      } catch (error) {
        if (seq.current === token)
          set({ phase: 'waiting', url, message: String(error) })
      }
    } catch (e) {
      reserved?.close()
      if (seq.current === token) {
        cancel()
        set({
          phase: 'error',
          message:
            e instanceof Error
              ? e.message
              : 'Sorry, something went wrong! Please try again later.',
        })
      }
    }
  }
  const pending = flow.phase === 'waiting' || flow.phase === 'starting'
  const cls = login ? 'LogIn-button' : 'AddAccountOverlay-provider-link'
  return (
    <>
      <div
        className={login ? 'LogIn-providers' : 'AddAccountOverlay-providers'}
      >
        {!pending ? (
          <>
            <button className={cls} onClick={start}>
              Sign in with Google
            </button>
            <span title="Microsoft sign-in is not available in Ultrahuman">
              <button className={cls} disabled>
                Sign in with Microsoft
              </button>
            </span>
          </>
        ) : (
          <>
            {flow.url && (
              <button
                className={cls}
                onClick={() =>
                  open(flow.url!).catch((e) =>
                    set({ ...flow, message: String(e) }),
                  )
                }
              >
                Open browser again
              </button>
            )}
            <button onClick={cancel}>Cancel</button>
          </>
        )}
      </div>
      <p
        role={flow.phase === 'error' ? 'alert' : 'status'}
        className="AddAccountOverlay-message"
      >
        {flow.message ?? (pending ? 'Connecting your account…' : '')}
      </p>
      {restore.map((a) => (
        <button
          key={a.id}
          onClick={() => {
            settings.reconnect(a.id)
            done.current(a)
          }}
        >
          {a.email}
        </button>
      ))}
    </>
  )
}
export function LogIn({ back, ...props }: Props & { back?: () => void }) {
  return (
    <main className="LogIn-Wrapper">
      {back && (
        <button
          className="LogIn-back"
          aria-label="Back to signed-in account"
          onClick={back}
        >
          ←
        </button>
      )}
      <div className="LogIn">
        <div className="LogIn-inner">
          <div className="LogIn-form">
            <MailWordmark />
            <p className="LogIn-prompt">
              The most productive email app <em>ever made.</em>
            </p>
            <AuthButtons {...props} login />
          </div>
        </div>
      </div>
    </main>
  )
}
export function AddAccountOverlay({
  onSwitch,
  ...props
}: Props & { onSwitch: (a: Account) => void }) {
  useSettings('')
  const list = settings.visibleAccounts(useAccounts()),
    mac = /Mac/.test(navigator.platform)
  return (
    <div className="AddAccountOverlay">
      <p className="AddAccountOverlay-description">
        Your Superhuman Mail subscription covers every one of your accounts:
        work, personal, or otherwise. Hit <Key>{mac ? 'control' : 'alt'}</Key>{' '}
        {!mac && <Key>shift</Key>} <Key>0</Key> to add one from anywhere.
      </p>
      <div className="AddAccountOverlay-accountList">
        {list.map((a, i) => (
          <button
            key={a.id}
            onClick={() => onSwitch(a)}
            className="AddAccountOverlay-connectedAccount"
          >
            <b
              className="account-icon"
              style={{
                background: palette[settings.account(a.id).color ?? 'thistle'],
              }}
            >
              {a.email[0]?.toUpperCase()}
            </b>
            <b className="AddAccountOverlay-connectedAccount-email">
              {a.email}
            </b>
            <Key>
              {mac ? 'control' : 'alt'} {i + 1}
            </Key>
          </button>
        ))}
      </div>
      <AuthButtons {...props} />
    </div>
  )
}
