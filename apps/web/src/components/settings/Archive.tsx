import { useState } from 'react'
import groups from './archiveGroups.json'
import { settings, useSettings } from './store'
import { Actions, Toggle } from './primitives'
export type ArchivePolicy = {
  digest: boolean
  enabled: Record<string, boolean>
  actions: Record<string, 'inbox' | 'archive'>
  labels: string[]
  always: string[]
  never: string[]
}
export const defaultPolicy: ArchivePolicy = {
  digest: false,
  enabled: {},
  actions: {},
  labels: [],
  always: [],
  never: [],
}
export function Archive({ id, close }: { id: string; close: () => void }) {
  const prefs = useSettings(id)
  const [policy, set] = useState(prefs.archive ?? defaultPolicy),
    [tab, show] = useState('Overview'),
    [expanded, expand] = useState(''),
    [input, write] = useState(''),
    [error, fail] = useState('')
  const changed =
    JSON.stringify(policy) !== JSON.stringify(prefs.archive ?? defaultPolicy)
  const side = tab === 'Always Archive' ? 'always' : 'never'
  const tabs = [
    'Overview',
    ...(prefs.autoLabels.length ? ['Custom Auto Labels'] : []),
    'Always Archive',
    'Never Archive',
  ]
  const digestAvailable =
    Object.values(policy.enabled).some(Boolean) || policy.labels.length > 0
  function add() {
    const target = input.trim().toLowerCase()
    if (!/^(?:[^@\s]+@)?(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(target)) {
      fail('Please enter a valid email address or domain.')
      return
    }
    set({ ...policy, [side]: [...new Set([...policy[side], target])] })
    write('')
    fail('')
  }
  return (
    <>
      <div className="AutoArchiveTabs">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              show(t)
              fail('')
              write('')
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 'Overview' ? (
        <>
          <fieldset disabled={!digestAvailable}>
            <Toggle
              label="Daily Digest"
              checked={policy.digest && digestAvailable}
              onChange={(digest) => set({ ...policy, digest })}
            />
          </fieldset>
          <p>
            {digestAvailable
              ? 'An overview of what Auto Archive moved out of your inbox. Emailed every day at 5:00 PM.'
              : 'Turn on Auto Archive for at least one category to get a digest.'}
          </p>
          {groups.map((group) => {
            const enabled = !!policy.enabled[group.title],
              items = group.chips.map((chip) => ({
                ...chip,
                action:
                  policy.actions[group.title + ':' + chip.id] ?? chip.action,
              }))
            const count = items.filter(
              (item) => item.action === 'archive',
            ).length
            return (
              <section className="AutoArchiveGroup" key={group.title}>
                <header>
                  <button
                    aria-expanded={expanded === group.title}
                    onClick={() =>
                      expand(expanded === group.title ? '' : group.title)
                    }
                  >
                    {expanded === group.title ? '⌄' : '›'}　{group.title}
                  </button>
                  <small>
                    {enabled ? count : 0} of {items.length} set to Archive
                  </small>
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label={'Auto Archive for ' + group.title}
                    checked={enabled}
                    onChange={() =>
                      set({
                        ...policy,
                        enabled: { ...policy.enabled, [group.title]: !enabled },
                      })
                    }
                  />
                </header>
                {expanded === group.title &&
                  (enabled ? (
                    <>
                      {items
                        .sort(
                          (a, b) =>
                            Number(a.action !== 'archive') -
                              Number(b.action !== 'archive') ||
                            Number(a.id === 'everything_else') -
                              Number(b.id === 'everything_else') ||
                            a.label.localeCompare(b.label),
                        )
                        .map((item) => (
                          <label className="Archive-chip" key={item.id}>
                            <span>
                              {item.emoji}　{item.label}
                            </span>
                            <select
                              value={item.action}
                              onChange={(e) =>
                                set({
                                  ...policy,
                                  actions: {
                                    ...policy.actions,
                                    [group.title + ':' + item.id]: e.target
                                      .value as 'inbox' | 'archive',
                                  },
                                })
                              }
                            >
                              <option value="inbox">Inbox</option>
                              <option value="archive">Archive</option>
                            </select>
                          </label>
                        ))}
                      <button
                        onClick={() =>
                          set({
                            ...policy,
                            actions: Object.fromEntries(
                              Object.entries(policy.actions).filter(
                                ([key]) => !key.startsWith(group.title + ':'),
                              ),
                            ),
                          })
                        }
                      >
                        Reset Defaults
                      </button>
                    </>
                  ) : (
                    <p>All {group.title} will stay in your inbox.</p>
                  ))}
              </section>
            )
          })}
        </>
      ) : tab === 'Custom Auto Labels' ? (
        <>
          <p>Choose which labels to Auto Archive:</p>
          {prefs.autoLabels.map((l) => (
            <Toggle
              key={l.name}
              label={l.name}
              checked={policy.labels.includes(l.name)}
              onChange={(v) =>
                set({
                  ...policy,
                  labels: v
                    ? [...policy.labels, l.name]
                    : policy.labels.filter((n) => n !== l.name),
                })
              }
            />
          ))}
        </>
      ) : (
        <>
          <p>
            Going forward, all conversations from these senders will {side} skip
            the inbox:
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              add()
            }}
          >
            <label>
              Sender or domain
              <input value={input} onChange={(e) => write(e.target.value)} />
            </label>
            <button disabled={!input.trim()}>Add</button>
          </form>
          {policy[side].map((target) => (
            <div key={target}>
              <div className="Settings-listrow">
                <span>{target}</span>
                <button
                  onClick={() =>
                    set({
                      ...policy,
                      [side]: policy[side].filter((v) => v !== target),
                    })
                  }
                >
                  Remove
                </button>
              </div>
              {policy.always.includes(target) &&
                policy.never.includes(target) && (
                  <p>
                    This is also part of your Never Archive list. Conversations
                    from {target} will never archive. Please review your
                    settings.
                  </p>
                )}
            </div>
          ))}
          {error && <p role="alert">{error}</p>}
        </>
      )}
      <Actions>
        <button onClick={close}>Cancel</button>
        <button
          className="isPrimary"
          disabled={!changed}
          onClick={() => {
            settings.update(id, { archive: policy })
            close()
          }}
        >
          Save
        </button>
      </Actions>
    </>
  )
}
