import { MailWordmark } from '../settings/SettingsGlyph'
import { useEffect, useState, type ReactNode } from 'react'
import type { Account } from '@ultrahuman/core'
import { useAccounts, useRuntime, useCatalog } from '../../data/hooks'
import { settings, useSettings } from '../settings/store'
import { settingsLinks } from '../settings/menu'
import { openSettings } from '../settings/controller'
import { ThemePicker, ThemeBinding } from '../settings/ThemePicker'
import { Signature } from '../settings/Accounts'
import { templates, TemplatePreview } from '../settings/Catalog'
import { Toggle } from '../settings/primitives'
import { LogIn } from './Login'
import steps from './tutorialSteps.json'
import phones from './assets/phones.png'
import qr from './assets/qr.png'
const setupTitles = [
  'Theme',
  'Your ideal Split Inbox setup',
  'Signatures',
  'Import settings',
]
export function AccountSetup({
  account,
  finish,
}: {
  account: Account
  finish: () => void
}) {
  const [step, go] = useState(() =>
      Math.min(
        3,
        Math.max(0, Number(settings.account(account.id).text.setupStep) || 0),
      ),
    ),
    rt = useRuntime(),
    { splits } = useCatalog(account.id),
    accounts = useAccounts()
  const [selected, choose] = useState<string[]>([]),
    [source, setSource] = useState(''),
    [busy, setBusy] = useState(false),
    [error, fail] = useState('')
  const options = templates.filter((t) => t.query)
  async function next() {
    setBusy(true)
    fail('')
    try {
      if (step === 1) {
        for (const name of selected) {
          if (rt.mailbox(account.id).state.splits.some((s) => s.name === name))
            continue
          const t = options.find((t) => t.name === name)!
          await settings.saveSplit(rt, {
            id: crypto.randomUUID(),
            accountId: account.id,
            name,
            template: name,
            rule: { kind: 'query', query: t.query },
            hideWhenEmpty: false,
            position: rt.mailbox(account.id).state.splits.length,
          })
        }
      }
      if (step === 3) {
        settings.setText(account.id, 'setupStep', '0')
        if (source) {
          const p = settings.account(source)
          settings.update(account.id, {
            theme: settings.theme(source),
            flags: { ...p.flags },
            text: { ...p.text },
          })
        }
        settings.update(account.id, { setupComplete: true })
        finish()
      } else {
        settings.setText(account.id, 'setupStep', String(step + 1))
        go(step + 1)
      }
    } catch (e) {
      fail(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="AccountSetup">
      <div className="AccountSetup-pane left">
        <div className="AccountSetup-content-container">
          <section className="AccountSetup-content">
            <h1>{setupTitles[step]}</h1>
            {step === 0 && <ThemePicker id={account.id} />}
            {step === 1 && (
              <>
                <p className="AccountSetupSection-subcopy">
                  Splits automatically sort incoming messages, so you can stay
                  organized and focus on what matters most.
                </p>
                <div className="SplitOnboardingRow">
                  <strong>Inbox</strong>
                  <small>Default</small>
                </div>
                {options.map((t) => (
                  <div className="SplitOnboardingRow" key={t.name}>
                    {splits.some((s) => s.name === t.name) ? (
                      <b>{t.name} ✓</b>
                    ) : (
                      <Toggle
                        label={t.name}
                        checked={selected.includes(t.name)}
                        onChange={(v) =>
                          choose(
                            v
                              ? [...selected, t.name]
                              : selected.filter((n) => n !== t.name),
                          )
                        }
                      />
                    )}
                  </div>
                ))}
              </>
            )}
            {step === 2 && <Signature account={account} />}
            {step === 3 && (
              <label>
                Import preferences from
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                >
                  <option value="">Use current setup</option>
                  {settings
                    .visibleAccounts(accounts)
                    .filter((a) => a.id !== account.id)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.email}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {error && <p role="alert">{error}</p>}
          </section>
          <footer className="AccountSetup-button-container">
            {step > 0 && (
              <button disabled={busy} onClick={() => go(step - 1)}>
                Back
              </button>
            )}
            <button className="isPrimary" disabled={busy} onClick={next}>
              {
                ['Next', 'Continue with this setup', 'Next', 'Start tutorial'][
                  step
                ]
              }
            </button>
          </footer>
        </div>
      </div>
      <div className="AccountSetup-pane right">
        <TemplatePreview
          name={step === 1 ? (selected.at(-1) ?? 'Inbox') : account.email}
          color="#b7a5d1"
        />
      </div>
    </main>
  )
}
export function TutorialSplashScreen({ start }: { start: () => void }) {
  return (
    <main className="TutorialSplashScreen-main">
      <section>
        <h1>
          Start saving
          <br />
          hours every week
        </h1>
        <p>
          Learn how to take back your inbox, collaborate instantly with full
          context, and get time back for what matters.
        </p>
      </section>
      <section>
        {[
          'Take back your inbox',
          'Collaborate faster than ever before',
          'Work effortlessly with AI',
        ].map((t) => (
          <h2 key={t}>{t}</h2>
        ))}
        <button autoFocus className="isPrimary" onClick={start}>
          Get started
        </button>
      </section>
    </main>
  )
}
export function TutorialOverlayBar({
  index,
  next,
}: {
  index: number
  next: () => void
}) {
  const step = steps[index]!,
    [wrong, setWrong] = useState(false)
  useEffect(() => {
    setWrong(false)
    const handle = (e: KeyboardEvent) => {
      if (
        e.key === 'Tab' ||
        e.repeat ||
        ['Alt', 'Control', 'Shift', 'Meta'].includes(e.key)
      )
        return
      const key = (e.metaKey || e.ctrlKey ? 'mod+' : '') + e.key.toLowerCase()
      if (key === step.key) {
        e.preventDefault()
        e.stopImmediatePropagation()
        next()
      } else if (!e.metaKey && !e.ctrlKey) setWrong(true)
    }
    window.addEventListener('keydown', handle, true)
    return () => window.removeEventListener('keydown', handle, true)
  }, [index, step, next])
  return (
    <footer className="TutorialOverlayBar">
      <div>
        <h2>{step.title}</h2>
        <p>{step.instruction}</p>
      </div>
      <button
        className={'TutorialOverlayBar-keystroke ' + (wrong ? 'error' : '')}
        onClick={next}
      >
        {step.key.replace(
          'mod+',
          /Mac/.test(navigator.platform) ? '⌘ ' : 'Ctrl + ',
        )}
      </button>
    </footer>
  )
}
export function Tutorial({ finish }: { finish: () => void }) {
  const [index, set] = useState(-1)
  if (index < 0) return <TutorialSplashScreen start={() => set(0)} />
  if (index === steps.length)
    return (
      <main className="TutorialSplashScreen-main">
        <section>
          <h1>Congratulations!</h1>
          <h2>You hit Inbox Zero.</h2>
          <p>
            Spend less time in your inbox, and more time on what matters most.
          </p>
          <button autoFocus className="isPrimary" onClick={finish}>
            Hit enter to return to your inbox!
          </button>
        </section>
      </main>
    )
  const subjects = [
    'Welcome to Superhuman Mail',
    'Lunch next week?',
    'Meeting notes',
    'Project update',
    'A quick question',
    'Your next steps',
  ]
  return (
    <main className="PracticeInbox">
      <h1>Inbox</h1>
      {subjects.slice(Math.min(5, Math.floor(index / 4))).map((s, i) => (
        <div className="Settings-listrow" key={s}>
          <b>{['Amelia', 'Team', 'Nicole'][i % 3]}</b>
          <span>{s}</span>
        </div>
      ))}
      <TutorialOverlayBar index={index} next={() => set(index + 1)} />
    </main>
  )
}
const items = [
  ['Set up your first inbox', 'firstInbox'],
  ['Add more email accounts', 'add-account'],
  ['Download our mobile app', 'mobile-download'],
  ['Connect to ChatGPT, Claude, & more', 'mcp'],
  ['Learn more ways to work faster', 'shortcuts'],
] as const
export function GettingStartedChecklist({
  id,
  onDismiss,
}: {
  id: string
  onDismiss?: () => void
}) {
  const p = useSettings(id),
    [menu, show] = useState(false),
    [now, clock] = useState(Date.now)
  useEffect(() => {
    if (!p.openedChecklist) {
      settings.update(id, { openedChecklist: Date.now() })
      return
    }
    const end = p.openedChecklist + 7 * 86400000
    const timer = setTimeout(
      () => clock(Date.now()),
      Math.max(0, end - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [id, p.openedChecklist])
  if (
    p.hiddenChecklist ||
    (p.openedChecklist && now >= p.openedChecklist + 7 * 86400000)
  )
    return null
  const count = 1 + p.completed.length,
    complete = count === 5,
    hide = () => {
      settings.update(id, { hiddenChecklist: Date.now() })
      onDismiss?.()
    }
  return (
    <section className="GettingStartedChecklist-card">
      <header>
        <button
          className="Checklist-more"
          aria-label={complete ? 'Close' : 'More'}
          aria-expanded={menu}
          onClick={() => (complete ? hide() : show(!menu))}
        >
          {complete ? '×' : '···'}
        </button>
        {menu && (
          <div role="menu">
            <button role="menuitem" onClick={hide}>
              Hide suggestions
            </button>
          </div>
        )}
        <h2>
          {complete
            ? 'You finished your account setup!'
            : 'Finish your account setup'}
        </h2>
        <p>Get the most out of Superhuman Mail</p>
        <progress aria-label={count + ' of 5 complete'} value={count} max="5" />
      </header>
      {items.map(([label, key], i) => (
        <button
          key={key}
          disabled={!i}
          onClick={() => {
            settings.update(id, {
              completed: [...new Set([...p.completed, key])],
            })
            if (i === 4)
              window.open(settingsLinks.Learn, '_blank', 'noopener,noreferrer')
            else openSettings(key)
          }}
        >
          {!i || p.completed.includes(key) ? '☑' : '○'}　{label}
        </button>
      ))}
    </section>
  )
}
export function MobileDownloadDialog() {
  const [message, status] = useState('')
  return (
    <div className="MobileDownloadDialog">
      <section>
        <h2>Get Superhuman Mail for iPhone, iPad, or Android</h2>
        <p>Download the most productive email app ever made:</p>
        <ul>
          {[
            'Focus on what matters with Split Inbox',
            'Find what you need instantly with Ask AI',
            'Respond in seconds with Write with Voice',
          ].map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <img src={qr} alt="QR code to https://superhuman.com/mobile" />
        <button
          className="isPrimary"
          onClick={() =>
            navigator.clipboard
              .writeText('https://superhuman.com/mobile')
              .then(() =>
                status('"https://superhuman.com/mobile" copied to clipboard.'),
              )
              .catch((e) => status(String(e)))
          }
        >
          Copy link
        </button>
        <p role="status">{message}</p>
      </section>
      <aside>
        <img src={phones} alt="" />
      </aside>
    </div>
  )
}
export function Install({ start }: { start: () => void }) {
  return (
    <main className="LogIn-Wrapper">
      <div className="LogIn">
        <section className="LogIn-inner">
          <MailWordmark />
          <p className="LogIn-prompt">
            The most productive email app <em>ever made.</em>
          </p>
          <button className="LogIn-button" onClick={start}>
            Get Started Now
          </button>
        </section>
      </div>
    </main>
  )
}
export function FirstRunGate({
  ready,
  children,
}: {
  ready: boolean
  children: ReactNode
}) {
  const accounts = useAccounts()
  useSettings('')
  const available = settings.visibleAccounts(accounts),
    [signedIn, setup] = useState<Account>(),
    [tutorial, practice] = useState(false)
  // Keep OAuth mounted through the account reload that completes it.
  const newAccount =
    signedIn ??
    available.find((a) => settings.account(a.id).setupComplete === false)
  const [auth, login] = useState(false)
  useEffect(() => {
    if (ready && !available.length) login(true)
  }, [ready, available.length])
  if (!ready) return <p role="status">Loading accounts…</p>
  if (auth || !available.length)
    return (
      <div className="uh-settings">
        <LogIn
          onConnected={(a) => {
            settings.update(a.id, { setupComplete: false })
            setup(a)
            login(false)
          }}
        />
      </div>
    )
  if (newAccount)
    return (
      <div className="uh-settings">
        <ThemeBinding id={newAccount.id} />
        {tutorial ? (
          <Tutorial
            finish={() => {
              setup(undefined)
              practice(false)
            }}
          />
        ) : (
          <AccountSetup account={newAccount} finish={() => practice(true)} />
        )}
      </div>
    )
  return <>{children}</>
}
