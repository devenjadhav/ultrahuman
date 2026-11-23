import { Key } from '@ultrahuman/ui'
import { useEffect, useState } from 'react'
import type { Account } from '@ultrahuman/core'
import { useSyncStatus } from '../../data/hooks'
import { settings, useSettings } from './store'
import { Toggle, Actions } from './primitives'
import { openSettings } from './controller'
import { native } from './theme'
import webPackage from '../../../package.json'
import shortcuts from './shortcuts.json'
export function Flag({
  id,
  name,
  label = name,
  initial = false,
}: {
  id: string
  name: string
  label?: string
  initial?: boolean
}) {
  const p = useSettings(id)
  return (
    <Toggle
      label={label}
      checked={p.flags[name] ?? initial}
      onChange={(v) => settings.setFlag(id, name, v)}
    />
  )
}
function Choice({
  id,
  label,
  options,
  initial,
}: {
  id: string
  label: string
  options: string[]
  initial?: string
}) {
  const p = useSettings(id)
  return (
    <label>
      {label}
      <select
        value={p.text[label] ?? initial ?? options[0]}
        onChange={(e) => settings.setText(id, label, e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  )
}
export function Notifications({ id }: { id: string }) {
  const p = useSettings(id),
    [message, status] = useState('')
  return (
    <>
      <Toggle
        label="Email notifications"
        checked={p.flags.notifications ?? true}
        onChange={async (value) => {
          if (
            value &&
            !native() &&
            'Notification' in window &&
            (await Notification.requestPermission()) !== 'granted'
          ) {
            status('Allow notifications in your browser settings.')
            return
          }
          settings.setFlag(id, 'notifications', value)
          status('')
        }}
      />
      <p>If Important • Other is on, notify for Important only</p>
      <Flag id={id} name="sounds" label="Notification sounds" initial />
      <Toggle
        label="Show unread badge"
        checked={p.flags.badge ?? true}
        onChange={(v) => {
          settings.setFlag(id, 'badge', v)
          if (!v)
            void native()
              ?.setBadge('')
              .catch((e) => status(String(e)))
        }}
      />
      <h2>Calendar notifications</h2>
      <p>
        <button
          className="link"
          onClick={() => openSettings('calendar-accounts')}
        >
          Enable a calendar
        </button>{' '}
        to receive notifications
      </p>
      <Choice
        id={id}
        label="Notify me:"
        options={[
          '1 min before events',
          '2 mins before events',
          '5 mins before events',
        ]}
        initial="2 mins before events"
      />
      {message && <p role="status">{message}</p>}
    </>
  )
}
export function Reminders({ id }: { id: string }) {
  const p = useSettings(id)
  return (
    <>
      <h2>Default Reminder</h2>
      <p>
        For Auto Reminders and when no date or time is specified, remind me:
      </p>
      <div className="Settings-inline">
        <label>
          in{' '}
          <input
            type="number"
            min="1"
            max="99"
            value={p.text.days ?? '2'}
            onChange={(e) => {
              if (e.target.validity.valid && e.target.value)
                settings.setText(id, 'days', e.target.value)
            }}
          />{' '}
          days
        </label>
        <label>
          at{' '}
          <input
            type="time"
            value={p.text.time ?? '08:00'}
            onChange={(e) => {
              if (e.target.value) settings.setText(id, 'time', e.target.value)
            }}
          />
        </label>
      </div>
      <Choice
        id={id}
        label="Reminder condition"
        options={['If no reply', 'Regardless']}
      />
      <h2>Auto Reminders</h2>
      <Choice
        id={id}
        label="Automatically add your default reminder to these messages:"
        initial="No messages"
        options={[
          'All messages that need a follow-up',
          'All messages with an external recipient',
          'No messages',
        ]}
      />
      <h2>Weekdays Only</h2>
      <p>When reminders are set as a number of days, count weekdays only.</p>
      <Flag id={id} name="weekdays" label="Use weekdays only" initial />
      <h2>Send Later</h2>
      <p>
        Scheduled messages use the same default time of {p.text.time ?? '08:00'}
        .
      </p>
    </>
  )
}
function displayKeys(key: string) {
  const mac = /Mac/.test(navigator.platform)
  return key
    .split('+')
    .map(
      (part) =>
        ({
          mod: mac ? '⌘' : 'Ctrl',
          ctralt: mac ? 'control' : 'alt',
          shift: mac ? '⇧' : 'Shift',
          enter: 'Enter',
          escape: 'Esc',
          backspace: '⌫',
          up: '↑',
          down: '↓',
          left: '←',
          right: '→',
        })[part] ?? part,
    )
    .join(' ')
}
export function Shortcuts() {
  const [query, set] = useState('')
  return (
    <>
      <label>
        Search shortcuts
        <input
          type="search"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {shortcuts
        .filter((s) =>
          (s.title + ' ' + s.keys.join(' '))
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .map((s, i) => (
          <div className="Settings-listrow" key={i}>
            <span>{s.title}</span>
            <span>
              {s.keys.slice(0, 3).map((key) => (
                <Key key={key}>{displayKeys(key)}</Key>
              ))}
            </span>
          </div>
        ))}
    </>
  )
}
export function CalendarSettings({
  id,
  section,
}: {
  id: string
  section: string
}) {
  return (
    <>
      {section === 'timezones' && (
        <Choice
          id={id}
          label="Secondary timezone"
          options={[
            'None',
            Intl.DateTimeFormat().resolvedOptions().timeZone,
            'UTC',
            'America/New_York',
            'Europe/London',
          ]}
        />
      )}
      {section === 'scheduling' && (
        <Choice
          id={id}
          label="Default meeting duration"
          options={['30 minutes', '15 minutes', '45 minutes', '60 minutes']}
        />
      )}
      {section === 'meeting-links' && (
        <Choice
          id={id}
          label="Meeting link"
          options={['None', 'Google Meet', 'Phone Call']}
        />
      )}
      <h2>Options</h2>
      {[
        'Start week on Monday',
        'Show weekends',
        'Show declined events',
        'Show secondary timezone',
      ].map((label) => (
        <Flag
          key={label}
          id={id}
          name={label}
          initial={label === 'Show weekends'}
        />
      ))}
    </>
  )
}
export function Advanced({ id, section }: { id: string; section: string }) {
  const api = native(),
    p = useSettings(id),
    sync = useSyncStatus(),
    [path, setPath] = useState(''),
    [zoom, setZoom] = useState(1),
    [msg, status] = useState('')
  useEffect(() => {
    if (!api) return
    let alive = true
    void Promise.all([api.getDownloadsLocation(), api.getZoom()])
      .then(([d, z]) => {
        if (alive) {
          setPath(d)
          setZoom(z)
        }
      })
      .catch((e) => status(String(e)))
    const off = api.onZoomChange(setZoom)
    return () => {
      alive = false
      off()
    }
  }, [api])
  async function pick() {
    const d = await api?.pickDownloadsLocation()
    if (d) {
      await api?.changeDownloadsLocation(d)
      setPath(d)
    }
  }
  function exportSettings() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'ultrahuman-settings.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  if (section === 'about')
    return (
      <>
        <h2>Ultrahuman Mail</h2>
        <p>Version {api?.version ?? webPackage.version}</p>
        <p>Sync status · {sync?.phase ?? 'Loading…'}</p>
      </>
    )
  return (
    <>
      <label>
        Downloads location
        <input
          readOnly
          value={path || (api ? 'Loading…' : 'Browser default')}
        />
      </label>
      <button
        disabled={!api}
        onClick={() => pick().catch((e) => status(String(e)))}
      >
        Choose folder…
      </button>
      {section !== 'downloads' && (
        <>
          <label>
            Zoom
            <select
              disabled={!api}
              value={zoom}
              onChange={(e) => {
                const z = Number(e.target.value)
                api
                  ?.setZoom(z)
                  .then(() => setZoom(z))
                  .catch((err) => status(String(err)))
              }}
            >
              {Array.from(new Set([0.75, 0.9, 1, 1.1, 1.25, 1.5, 2, zoom]))
                .sort((a, b) => a - b)
                .map((z) => (
                  <option key={z} value={z}>
                    {Math.round(z * 100)}%
                  </option>
                ))}
            </select>
          </label>
          <label>
            Spellcheck language
            <select
              disabled={!api}
              value={p.text.spellcheck ?? 'en-US'}
              onChange={(e) => {
                const lang = e.target.value
                api
                  ?.setSpellcheckLanguages([lang])
                  .then(() => settings.setText(id, 'spellcheck', lang))
                  .catch((err) => status(String(err)))
              }}
            >
              {['en-US', 'en-GB', 'de', 'es', 'fr'].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            Data directory
            <input readOnly value="~/.ultrahuman/ (default)" />
          </label>
          <button onClick={exportSettings}>Export settings</button>
          {[
            'Set as default mail client',
            'Clear cache & restart',
            'Check for updates',
          ].map((label) => (
            <button
              key={label}
              className="Settings-listrow"
              disabled
              title="Unavailable in this desktop bridge"
            >
              {label}
            </button>
          ))}
        </>
      )}
      {msg && <p role="alert">{msg}</p>}
    </>
  )
}
export function OutOfOffice({
  account,
  close,
}: {
  account: Account
  close: () => void
}) {
  const id = account.id,
    p = useSettings(id)
  const today = new Date()
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset())
  const [flags, setFlags] = useState({ ...p.flags }),
    [text, setText] = useState({
      'First day': p.text['First day'] ?? today.toISOString().slice(0, 10),
      ...p.text,
    } as Record<string, string>)
  const flag = (key: string, label = key, initial = false) => (
    <Toggle
      key={key}
      label={label}
      checked={flags[key] ?? initial}
      onChange={(v) => setFlags({ ...flags, [key]: v })}
    />
  )
  function save() {
    settings.update(id, {
      flags: { ...settings.account(id).flags, ...flags },
      text: { ...settings.account(id).text, ...text },
    })
    close()
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      {flag('ooo', 'Enable Out of Office Reply')}
      <fieldset disabled={!flags.ooo}>
        <div className="Settings-inline">
          {['First day', 'Last day'].map((v, i) => (
            <label key={v}>
              {v}:
              <input
                type="date"
                required={!i}
                min={i ? text['First day'] : undefined}
                value={text[v] ?? ''}
                onChange={(e) => setText({ ...text, [v]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <label>
          Subject
          <input
            placeholder="Enter subject"
            maxLength={250}
            value={text.subject ?? ''}
            onChange={(e) => setText({ ...text, subject: e.target.value })}
          />
        </label>
        <label>
          Message
          <textarea
            placeholder="Enter message"
            required
            value={text.message ?? ''}
            onChange={(e) => setText({ ...text, message: e.target.value })}
          />
        </label>
        <p>Only send automatic replies to:</p>
        {flag('contactsOnly', 'People in my contacts')}
        {!account.email.endsWith('@gmail.com') &&
          flag('domainOnly', 'People at ' + account.email.split('@')[1])}
      </fieldset>
      <Actions>
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button className="isPrimary">Save</button>
      </Actions>
    </form>
  )
}
export function Personalization({
  id,
  close,
}: {
  id: string
  close: () => void
}) {
  const p = useSettings(id),
    categories = [
      'Job Title & Company',
      'Writing',
      'Scheduling',
      'Events',
      'About Me',
      'Home',
      'Knowledge Base',
    ],
    [category, set] = useState(categories[0]),
    [values, write] = useState({ ...p.text })
  return (
    <>
      <div className="Personalization-settings-layout">
        <nav aria-label="Personalization categories">
          {categories.map((c) => (
            <button
              aria-current={c === category}
              key={c}
              onClick={() => set(c)}
            >
              {c}
            </button>
          ))}
        </nav>
        <section>
          <p>Personalize how Superhuman AI writes and schedules for you.</p>
          {(category === categories[0]
            ? ['Job title', 'Company', 'Company description']
            : [category!]
          ).map((field, i) => (
            <label key={field}>
              {field}
              <textarea
                maxLength={5000}
                placeholder={
                  category === categories[0]
                    ? [
                        'Founder',
                        'Superhuman, Inc.',
                        'The most productive email app ever made',
                      ][i]
                    : undefined
                }
                value={values[field] ?? ''}
                onChange={(e) => write({ ...values, [field]: e.target.value })}
              />
            </label>
          ))}
        </section>
      </div>
      <Actions>
        <button onClick={close}>Cancel</button>
        <button
          className="isPrimary"
          onClick={() => {
            settings.update(id, { text: values })
            close()
          }}
        >
          Save
        </button>
      </Actions>
    </>
  )
}
