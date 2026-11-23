import { useState } from 'react'
import { useLabels } from '../../data/hooks'
import { settings, useSettings, type AutoLabel } from './store'
import { Toggle, Actions } from './primitives'
export const builtins = [
  'Pitch',
  'Marketing',
  'Social',
  'News',
  'Respond',
  'Waiting',
  'Signature',
  'Calendar',
  'FYI',
  'Contract',
  'Invoice',
  'Login',
  'Meeting',
  'Purchase',
  'Shipping',
  'Tax',
  'Travel',
  'Notifications',
  'Promotions',
]
const types = ['From', 'To', 'Subject', 'Label'] as const
export type Condition = {
  type: (typeof types)[number]
  value: string
  exclude: boolean
}
export function AutoLabels({ id, library }: { id: string; library: boolean }) {
  const p = useSettings(id),
    providerLabels = useLabels(id),
    [detail, select] = useState(''),
    [draft, edit] = useState<AutoLabel>(),
    [original, setOriginal] = useState(''),
    [adding, setAdding] = useState(false),
    [prompt, showPrompt] = useState(false),
    [error, fail] = useState('')
  function start(existing?: AutoLabel) {
    setOriginal(existing?.name ?? '')
    edit(existing ?? { name: '', definition: '', conditions: [] })
    fail('')
    showPrompt(!!existing?.definition)
    setAdding(false)
  }
  if (draft) {
    const conditions = draft.conditions ?? []
    const update = (patch: Partial<AutoLabel>) => edit({ ...draft, ...patch })
    function save() {
      if (!draft) return
      const name = draft.name.trim(),
        conditionList = conditions.filter((c) => c.value.trim())
      if (
        !name ||
        (!draft.definition.trim() && !conditionList.some((c) => !c.exclude))
      ) {
        fail('Auto Labels must include at least one condition.')
        return
      }
      if (
        [
          ...builtins,
          ...p.autoLabels.filter((l) => l.name !== original).map((l) => l.name),
        ].some((n) => n.toLowerCase() === name.toLowerCase())
      ) {
        fail('An Auto Label with this name already exists.')
        return
      }
      if (
        draft.definition.trim() &&
        p.autoLabels.filter((l) => l.name !== original && l.definition.trim())
          .length >= 10
      ) {
        fail(
          'You can have 10 Auto Labels with AI prompts. To add a new one, delete an AI prompt in an existing label.',
        )
        return
      }
      settings.update(id, {
        autoLabels: [
          ...p.autoLabels.filter((l) => l.name !== original),
          {
            name,
            definition: draft.definition.trim(),
            conditions: conditionList,
          },
        ],
      })
      edit(undefined)
    }
    return (
      <>
        <h2>{original ? 'Edit Auto Label' : 'New Auto Label'}</h2>
        <label>
          Name
          <input
            placeholder="Enter a name"
            value={draft.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        {prompt && (
          <label>
            AI Prompt
            <textarea
              value={draft.definition}
              onChange={(e) => update({ definition: e.target.value })}
            />
            <small>
              You can write prompts based on the sender, recipients, subject,
              and email contents.
            </small>
          </label>
        )}
        {conditions.map((c, i) => (
          <div key={i} className="AutoLabelSearchGroup-row">
            <label>
              {c.exclude ? 'Exclude' : 'Include'} · {c.type}
              <input
                list={
                  c.type === 'Label' ? 'auto-label-provider-labels' : undefined
                }
                value={c.value}
                onChange={(e) =>
                  update({
                    conditions: conditions.map((v, n) =>
                      n === i ? { ...v, value: e.target.value } : v,
                    ),
                  })
                }
              />
            </label>
            <button
              aria-label={'Remove ' + c.type + ' condition'}
              onClick={() =>
                update({ conditions: conditions.filter((_, n) => n !== i) })
              }
            >
              ×
            </button>
          </div>
        ))}
        <datalist id="auto-label-provider-labels">
          {providerLabels.map((l) => (
            <option key={l.id} value={l.name} />
          ))}
        </datalist>
        <p>{adding ? 'Exclude' : 'Choose a starting point:'}</p>
        <div className="snippet-variables">
          {types.map((type) => (
            <button
              key={type}
              onClick={() =>
                update({
                  conditions: [
                    ...conditions,
                    { type, value: '', exclude: adding },
                  ],
                })
              }
            >
              {type}
            </button>
          ))}
          {!prompt && !adding && (
            <button onClick={() => showPrompt(true)}>AI Prompt</button>
          )}
        </div>
        {(prompt || conditions.length > 0) && (
          <button className="link" onClick={() => setAdding(!adding)}>
            {adding ? 'Include' : 'Add exclusions'}
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <Actions>
          {original && (
            <button
              onClick={() => {
                settings.update(id, {
                  autoLabels: p.autoLabels.filter((l) => l.name !== original),
                })
                edit(undefined)
              }}
            >
              Delete Auto Label
            </button>
          )}
          <button onClick={() => edit(undefined)}>Cancel</button>
          <button className="isPrimary" onClick={save}>
            Save
          </button>
        </Actions>
      </>
    )
  }
  if (detail)
    return (
      <>
        <h2>{detail}</h2>
        <Toggle
          label={detail}
          checked={p.flags['label:' + detail] ?? true}
          onChange={(v) => settings.setFlag(id, 'label:' + detail, v)}
        />
        <p>
          When turned on, Superhuman Mail will classify new emails and emails
          from the last 14 days.
        </p>
        <Toggle
          label={'Always move ' + detail + ' conversations to Other'}
          checked={p.flags['other:' + detail] ?? false}
          onChange={(v) => settings.setFlag(id, 'other:' + detail, v)}
        />
        <Actions>
          <button onClick={() => select('')}>Back</button>
        </Actions>
      </>
    )
  return (
    <>
      {!library && (
        <>
          <h2>Custom Auto Labels</h2>
          {p.autoLabels.map((l) => (
            <button
              className="Settings-listrow"
              key={l.name}
              onClick={() => start(l)}
            >
              <b>{l.name}</b>
              <span>{l.definition}</span>
            </button>
          ))}
        </>
      )}
      <h2>Built-in Auto Labels</h2>
      <div className={library ? 'AutoLabel-library' : ''}>
        {builtins.map((name) => (
          <button
            className="Settings-listrow"
            key={name}
            onClick={() => select(name)}
          >
            <span className="AutoLabel-chip">{name}</span>
            {p.flags['label:' + name] === false ? 'Off' : '›'}
          </button>
        ))}
      </div>
      <Actions>
        <button className="isPrimary" onClick={() => start()}>
          New Auto Label
        </button>
      </Actions>
    </>
  )
}
