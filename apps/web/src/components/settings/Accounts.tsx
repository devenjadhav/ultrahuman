import { Key } from '@ultrahuman/ui'
import { useEffect, useRef, useState } from 'react'
import type { Account } from '@ultrahuman/core'
import { useAccounts } from '../../data/hooks'
import {
  settings,
  useSettings,
  palette,
  type Color,
  accountAliases,
  plainText,
} from './store'
import { openSettings } from './controller'
import { Toggle, Actions } from './primitives'
import { native } from './theme'
export function Accounts({ account }: { account: Account }) {
  useSettings(account.id)
  const accounts = settings.visibleAccounts(useAccounts()),
    [picker, pick] = useState(''),
    drag = useRef('')
  const [removing, remove] = useState<Account>()
  function reorder(id: string, target: string) {
    const ids = accounts.map((a) => a.id)
    ids.splice(ids.indexOf(id), 1)
    ids.splice(
      accounts.findIndex((a) => a.id === target),
      0,
      id,
    )
    settings.reorder(ids)
  }
  if (removing)
    return <SignOut account={removing} cancel={() => remove(undefined)} />
  return (
    <>
      <div className="AccountSettings-accountList">
        {accounts.map((a, i) => {
          const color = settings.account(a.id).color ?? 'thistle'
          return (
            <div
              key={a.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag.current) reorder(drag.current, a.id)
                drag.current = ''
              }}
            >
              <div className="AccountSettings-row">
                <b
                  className="account-icon"
                  style={{ background: palette[color] }}
                >
                  {a.email[0]?.toUpperCase()}
                </b>
                <span className="name">{a.email}</span>
                <button
                  className="AccountSettings-signOut"
                  onClick={() => remove(a)}
                >
                  Sign out
                </button>
                {accounts.length > 1 && (
                  <>
                    <button
                      draggable
                      onDragStart={() => {
                        drag.current = a.id
                      }}
                      onDragEnd={() => {
                        drag.current = ''
                      }}
                      onClick={() =>
                        reorder(a.id, accounts[(i + 1) % accounts.length]!.id)
                      }
                      aria-label={'Reorder Account ' + a.email}
                    >
                      ⠿
                    </button>
                    <Key>
                      {/Mac/.test(navigator.platform) ? 'control' : 'alt'}{' '}
                      {i + 1}
                    </Key>
                  </>
                )}
                <button
                  aria-label={'Choose color for ' + a.email}
                  className="AccountSettings-swatch"
                  style={{ background: palette[color] }}
                  onClick={() => pick(picker === a.id ? '' : a.id)}
                />
              </div>
              {picker === a.id && (
                <div className="accountColorTooltip">
                  {Object.entries(palette).map(([name, hex]) => (
                    <button
                      aria-label={name}
                      key={name}
                      style={{ background: hex }}
                      onClick={() => {
                        settings.update(a.id, { color: name as Color })
                        pick('')
                        if (a.id === account.id)
                          void native()
                            ?.setAccount({ ...a, color: hex })
                            .catch(console.error)
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p className="Dialog-footer">
        <button className="link" onClick={() => openSettings('add-account')}>
          Sign in with your email provider
        </button>{' '}
        to add an account.
      </p>
      <button className="link" onClick={() => openSettings('aliases')}>
        Aliases and send-as
      </button>
    </>
  )
}
export function SignOut({
  account,
  cancel,
}: {
  account: Account
  cancel: () => void
}) {
  return (
    <>
      <h2>One last thing…</h2>
      <p>
        Remove {account.email} from this browser? Your account will continue
        syncing on the local service.
      </p>
      <Actions>
        <button onClick={cancel}>Cancel</button>
        <button
          className="isPrimary"
          onClick={() => {
            settings.disconnect(account.id)
            cancel()
          }}
        >
          Sign Out
        </button>
      </Actions>
    </>
  )
}
export function AliasSettings({ account }: { account: Account }) {
  const p = useSettings(account.id)
  return (
    <label>
      Default send-as address
      <select
        value={
          p.defaultAlias ??
          account.aliases.find((a) => a.isDefault)?.email ??
          account.email
        }
        onChange={(e) =>
          settings.update(account.id, { defaultAlias: e.target.value })
        }
      >
        {accountAliases(account).map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
    </label>
  )
}
export function Signature({ account }: { account: Account }) {
  const p = useSettings(account.id),
    [alias, select] = useState(
      p.defaultAlias ??
        account.aliases.find((a) => a.isDefault)?.email ??
        account.email,
    )
  const [confirm, setConfirm] = useState(false)
  const editor = useRef<HTMLDivElement>(null),
    saved =
      p.signatures[alias] ??
      (alias === account.email ? plainText(account.signatureHtml ?? '') : '')
  useEffect(() => {
    if (
      editor.current &&
      editor.current.textContent !== saved &&
      editor.current.innerText !== saved
    )
      editor.current.textContent = saved
  }, [alias, saved, confirm])
  if (confirm)
    return (
      <section>
        <h2>Are you sure?</h2>
        <p>
          You get a free month of Superhuman Mail for everyone who joins through
          your signature!
        </p>
        <p>
          Do you still want to remove "Sent via Superhuman" from your signature?
        </p>
        <Actions>
          <button onClick={() => setConfirm(false)}>Go Back</button>
          <button
            className="isPrimary"
            onClick={() => {
              settings.setFlag(account.id, 'sentVia', false)
              setConfirm(false)
            }}
          >
            I'm Sure
          </button>
        </Actions>
      </section>
    )
  return (
    <div className="Signature-panel">
      <label>
        Signature for:{' '}
        <select value={alias} onChange={(e) => select(e.target.value)}>
          {accountAliases(account).map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <div
        ref={editor}
        role="textbox"
        aria-label="Signature"
        aria-multiline="true"
        contentEditable
        suppressContentEditableWarning
        className="Signature-settings"
        onPaste={(e) => {
          e.preventDefault()
          document.execCommand(
            'insertText',
            false,
            e.clipboardData.getData('text/plain'),
          )
        }}
        onInput={(e) =>
          settings.setSignature(
            account.id,
            alias,
            e.currentTarget.innerText ?? e.currentTarget.textContent ?? '',
          )
        }
      />
      {saved && (
        <Toggle
          label="Include signature on replies and forwards"
          checked={p.flags.signatureReplies ?? true}
          onChange={(v) => settings.setFlag(account.id, 'signatureReplies', v)}
        />
      )}
      <Toggle
        label={'Include "Sent via Superhuman"'}
        checked={p.flags.sentVia ?? true}
        onChange={(v) =>
          v ? settings.setFlag(account.id, 'sentVia', true) : setConfirm(true)
        }
      />
    </div>
  )
}
