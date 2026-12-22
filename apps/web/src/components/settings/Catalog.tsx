import { Key } from '@ultrahuman/ui'
import { useState, useRef } from 'react'
import type { Snippet, SplitInbox, SplitRule } from '@ultrahuman/core'
import { parse } from '@ultrahuman/core/search'
import { useStore } from 'zustand'
import { useRuntime, useCatalog, useMailbox, useLabels } from '../../data/hooks'
import { plainText, escapedHtml, settings, useSettings } from './store'
import { Dialog, Toggle, Actions } from './primitives'
import { openSettings } from './controller'
import { builtInSplits } from '../split-inbox/SplitTabs'
function useSettingsCatalog(id: string) {
  const catalog = useCatalog(id),
    box = useMailbox(id)
  const initial = useRef(catalog)
  const error = useStore(box.store, (s) => s.error)
  return {
    ...catalog,
    loading:
      initial.current.splits === catalog.splits &&
      initial.current.snippets === catalog.snippets,
    error,
  }
}
export const templates = [
  {
    name: 'VIP',
    description: 'Messages from your most important contacts.',
    query: '',
    color: '#baa1d4',
  },
  {
    name: 'Team',
    description: 'Conversations from your teammates.',
    query: '',
    color: '#9ebcd5',
  },
  {
    name: 'News',
    description: 'News updates and newsletters.',
    query: 'category:updates',
    color: '#acc9b7',
  },
  {
    name: 'Documents',
    description: 'Updates from Google Docs.',
    query: 'from:comments-noreply@docs.google.com',
    color: '#c5aed3',
  },
  {
    name: 'GitHub Mentions',
    description: 'Conversations where you were mentioned on GitHub.',
    query: 'to:mention@noreply.github.com',
    color: '#98c6cf',
  },
  {
    name: 'Linear Notifications',
    description: 'Updates from Linear.',
    query:
      'from:notifications@mail.linear.app OR from:notifications@linear.app',
    color: '#cbbadf',
  },
] as const
type Template = (typeof templates)[number]
export function TemplatePreview({
  name,
  color,
}: {
  name: string
  color: string
}) {
  return (
    <div
      aria-hidden="true"
      className="SplitInboxTemplatePreview"
      style={{ backgroundColor: color }}
    >
      <div>
        <b>{name}</b>
        {[1, 2, 3].map((i) => (
          <span key={i}>
            <i />
            <i />
          </span>
        ))}
      </div>
    </div>
  )
}
const slug = (str: string) =>
  str
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
export function validateSplit(
  name: string,
  query: string,
  others: SplitInbox[],
  original?: SplitInbox,
  template?: string,
) {
  const key = slug(name)
  if (!key) return 'Please enter a name for this Split Inbox.'
  if (
    others.some((s) => s.id !== original?.id && slug(s.name) === key) ||
    (!template &&
      key !== slug(original?.name ?? '') &&
      [
        'inbox',
        'important',
        'other',
        'vip',
        'team',
        'news',
        'docs',
        'shared',
        'calendar',
      ].includes(key))
  )
    return 'A Split Inbox with this name already exists. Please choose a different name.'
  if (!query.trim())
    return 'There is no definition for this Split Inbox. Please add a definition to continue using it.'
  try {
    parse(query)
  } catch {
    return 'Please enter a valid search query.'
  }
  return ''
}
function ruleSummary(rule: SplitRule): string {
  switch (rule.kind) {
    case 'query':
      return rule.query
    case 'from':
      return [...rule.addresses, ...rule.domains]
        .map((v) => 'from:' + v)
        .join(' OR ')
    case 'label':
      return rule.labelIds.map((v) => 'label:' + v).join(' OR ')
    case 'and':
    case 'or':
      return rule.rules
        .map((r) => '(' + ruleSummary(r) + ')')
        .join(rule.kind === 'or' ? ' OR ' : ' ')
    case 'not':
      return '-(' + ruleSummary(rule.rule) + ')'
    case 'important':
      return 'is:important'
    case 'all':
      return 'in:anywhere'
    case 'other':
      return 'Other'
  }
}
export function Splits({
  id,
  section,
  close,
}: {
  id: string
  section: string
  close: () => void
}) {
  const rt = useRuntime(),
    data = useSettingsCatalog(id),
    p = useSettings(id)
  const [draft, edit] = useState<{ split?: SplitInbox; template?: Template }>()
  const [error, fail] = useState(''),
    [busy, setBusy] = useState(false),
    drag = useRef('')
  const [inactive, showInactive] = useState(false)
  const splits = data.splits
    .filter((s) => !p.removedSplits.includes(s.id))
    .sort((a, b) => a.position - b.position)
  const rank = (s: SplitInbox) =>
    p.splitOrder.includes(s.id) ? p.splitOrder.indexOf(s.id) : Infinity
  splits.sort((a, b) => rank(a) - rank(b))
  if (data.loading)
    return (
      <Dialog title="Split Inbox" close={close}>
        <p role={data.error ? 'alert' : 'status'}>
          {data.error ?? 'Loading Split Inboxes…'}
        </p>
      </Dialog>
    )
  if (draft)
    return (
      <SplitEditor
        id={id}
        splits={splits}
        {...draft}
        close={() => edit(undefined)}
      />
    )
  async function move(from: string, to: string) {
    if (busy || from === to) return
    const before = splits.map((s) => s.id),
      order = before.filter((id) => id !== from)
    order.splice(before.indexOf(to), 0, from)
    // Keep the complete order locally even if a legacy sequence of individual POSTs fails.
    settings.update(id, { splitOrder: order })
    setBusy(true)
    fail('')
    try {
      for (const [position, key] of order.entries()) {
        const row = splits.find((s) => s.id === key)!
        if (row.position !== position)
          await settings.saveSplit(rt, { ...row, position })
      }
      settings.update(id, { splitOrder: [] })
    } catch (e) {
      fail('Order saved locally. ' + String(e))
    } finally {
      setBusy(false)
    }
  }
  const library = section === 'split-inbox-library',
    hide = section === 'hide-empty-split-inboxes'
  const shown = splits.filter(
    (s) => !!p.flags['inactive:' + s.id] === (!hide && inactive),
  )
  const hideOther = !!p.flags.hideOtherWhenEmpty,
    allHidden = hideOther && shown.every((s) => s.hideWhenEmpty)
  async function toggle(rows: SplitInbox[], value: boolean) {
    setBusy(true)
    try {
      for (const s of rows)
        if (s.hideWhenEmpty !== value)
          await settings.saveSplit(rt, { ...s, hideWhenEmpty: value })
      fail('')
    } catch (e) {
      fail(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={
        library
          ? 'Split Inbox Library'
          : hide
            ? 'Hide Empty Split Inboxes'
            : 'Split Inbox Settings'
      }
      close={close}
      className={
        library
          ? 'SplitInboxTemplateLibrary-dialog'
          : hide
            ? 'HideEmptySplitsSettings'
            : 'SplitInboxSettings'
      }
    >
      {library ? (
        <>
          <p>Organize your inbox exactly how you want.</p>
          <div className="SplitInboxTemplateLibrary-grid">
            {templates.map((t) => (
              <button
                className="SplitInboxTemplateLibrary-item"
                key={t.name}
                onClick={() =>
                  edit({
                    template: t,
                    split: splits.find((s) => s.name === t.name),
                  })
                }
              >
                <TemplatePreview {...t} />
                <strong>{t.name}</strong>
                <p>{t.description}</p>
              </button>
            ))}
          </div>
          <Actions>
            <button onClick={() => edit({})}>Create from scratch</button>
          </Actions>
        </>
      ) : (
        <>
          {!hide && (
            <>
              <div className="SplitInboxSettings-header-row">
                <p>
                  Customize your splits, create new ones, or explore the library
                  to find your ideal workflow and focus on what matters most.
                </p>
                <button
                  className="isPrimary"
                  onClick={() => openSettings('split-inbox-library')}
                >
                  Add Split Inbox
                </button>
              </div>
              <div className="AutoArchiveTabs">
                {[false, true].map((v) => (
                  <button
                    key={String(v)}
                    aria-pressed={inactive === v}
                    onClick={() => showInactive(v)}
                  >
                    {v ? 'Inactive' : 'Active'}
                  </button>
                ))}
                <button
                  className="link"
                  onClick={() => openSettings('hide-empty-split-inboxes')}
                >
                  Hide Empty Split Inboxes
                </button>
              </div>
            </>
          )}
          {hide && (
            <>
              <div className="HideEmptySplitsSettings-subheader">
                <p>
                  Choose which Split Inboxes are hidden when they have no
                  messages.
                </p>
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => {
                    settings.setFlag(id, 'hideOtherWhenEmpty', !allHidden)
                    void toggle(shown, !allHidden)
                  }}
                >
                  {allHidden ? 'Unselect all' : 'Select all'}
                </button>
              </div>
              <div className="Settings-listrow">
                <label>
                  <input
                    type="checkbox"
                    checked={hideOther}
                    onChange={(e) =>
                      settings.setFlag(
                        id,
                        'hideOtherWhenEmpty',
                        e.target.checked,
                      )
                    }
                  />
                  Other
                </label>
              </div>
            </>
          )}
          {!hide &&
            !inactive &&
            builtInSplits.map((s) => (
              <div className="Settings-listrow" key={s.id}>
                <div className="grow">
                  <strong>{s.name}</strong>
                  <small>{s.tip}</small>
                </div>
              </div>
            ))}
          {!hide && inactive && !shown.length && (
            <p>When you turn off a Split, it will appear here.</p>
          )}
          {shown.map((s, i) => (
            <div
              className="Settings-listrow"
              key={s.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag.current) void move(drag.current, s.id)
                drag.current = ''
              }}
            >
              {hide ? (
                <label>
                  <input
                    type="checkbox"
                    checked={s.hideWhenEmpty}
                    disabled={busy}
                    onChange={(e) => void toggle([s], e.target.checked)}
                  />
                  {s.name}
                </label>
              ) : (
                <>
                  <button className="grow" onClick={() => edit({ split: s })}>
                    <strong>{s.name}</strong>
                    <small>{ruleSummary(s.rule)}</small>
                  </button>
                  <button
                    aria-label={'Reorder Split Inbox ' + s.name}
                    draggable={!busy}
                    onDragStart={() => {
                      drag.current = s.id
                    }}
                    onDragEnd={() => {
                      drag.current = ''
                    }}
                    disabled={busy || shown.length < 2}
                    onClick={() => move(s.id, shown[i === 0 ? 1 : i - 1]!.id)}
                  >
                    ⠿
                  </button>
                </>
              )}
            </div>
          ))}
          {!hide && (
            <Actions>
              <button onClick={() => edit({})}>New Split Inbox</button>
            </Actions>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Dialog>
  )
}
function SplitEditor({
  id,
  splits,
  split,
  template,
  close,
}: {
  id: string
  splits: SplitInbox[]
  split?: SplitInbox
  template?: Template
  close: () => void
}) {
  const rt = useRuntime(),
    p = useSettings(id),
    labels = useLabels(id)
  const initialQuery = split ? ruleSummary(split.rule) : (template?.query ?? '')
  const [name, setName] = useState(split?.name ?? template?.name ?? ''),
    [query, setQuery] = useState(initialQuery),
    [hide, setHide] = useState(split?.hideWhenEmpty ?? false)
  const [alsoShow, setAlsoShow] = useState(
    p.flags['alsoShow:' + split?.id] ?? false,
  )
  const [error, fail] = useState(''),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState<'discard' | 'delete'>()
  const dirty =
    alsoShow !== (p.flags['alsoShow:' + split?.id] ?? false) ||
    name !== (split?.name ?? template?.name ?? '') ||
    query !== initialQuery ||
    hide !== (split?.hideWhenEmpty ?? false)
  const cancel = () => {
    if (busy) return
    if (dirty) setConfirm('discard')
    else close()
  }
  async function save() {
    const msg = validateSplit(
      name,
      query,
      splits,
      split,
      template?.name ?? split?.template,
    )
    if (msg) {
      fail(msg)
      return
    }
    setBusy(true)
    try {
      const splitId = split?.id ?? crypto.randomUUID()
      await settings.saveSplit(rt, {
        id: splitId,
        accountId: id,
        name: name.trim(),
        position:
          split?.position ?? Math.max(-1, ...splits.map((s) => s.position)) + 1,
        template: template?.name ?? split?.template,
        rule:
          split && query === initialQuery
            ? split.rule
            : { kind: 'query', query: query.trim() },
        hideWhenEmpty: hide,
      })
      settings.setFlag(id, 'inactive:' + splitId, false)
      settings.setFlag(id, 'alsoShow:' + splitId, alsoShow)
      close()
    } catch (e) {
      fail(String(e))
      setBusy(false)
    }
  }
  if (confirm)
    return (
      <Dialog
        title={confirm === 'delete' ? 'Delete Split' : 'Discard changes?'}
        close={() => setConfirm(undefined)}
      >
        <p>
          {confirm === 'delete'
            ? 'Would you like to delete the split ' + name + '?'
            : 'Your changes will not be saved.'}
        </p>
        <Actions>
          <button onClick={() => setConfirm(undefined)}>Cancel</button>
          <button
            className="isPrimary"
            onClick={() => {
              if (confirm === 'delete' && split)
                settings.update(id, {
                  removedSplits: [...p.removedSplits, split.id],
                })
              close()
            }}
          >
            {confirm === 'delete' ? 'Delete' : 'Discard'}
          </button>
        </Actions>
      </Dialog>
    )
  return (
    <Dialog
      title={template?.name ?? (split ? 'Edit Split Inbox' : 'New Split Inbox')}
      close={cancel}
    >
      {template && (
        <>
          <TemplatePreview {...template} />
          <p>{template.description}</p>
        </>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label>
          Name
          <input
            value={name}
            placeholder="Enter a Split Inbox name"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Definition
          <input
            list="split-label-queries"
            value={query}
            placeholder="Enter a search query that every conversation in this Split Inbox must match"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <datalist id="split-label-queries">
          {labels.map((l) => (
            <option key={l.id} value={'label:"' + l.name + '"'} />
          ))}
        </datalist>
        <details>
          <summary>Search query examples</summary>
          <p>
            Write the search query based on the sender, recipients, subject
            line, or label. For example:
          </p>
          <ul>
            <li>from:alice@example.com OR to:feedback@example.com</li>
            <li>subject:"survey results"</li>
            <li>label:"Team Updates"</li>
          </ul>
        </details>
        <Toggle
          label="Also show conversations that match this Split Inbox in Important or Other"
          checked={alsoShow}
          onChange={setAlsoShow}
        />
        <Toggle
          label="Hide this Split Inbox when empty"
          checked={hide}
          onChange={setHide}
        />
        {error && <p role="alert">{error}</p>}
        <Actions>
          {split && !p.flags['inactive:' + split.id] && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                settings.setFlag(id, 'inactive:' + split.id, true)
                close()
              }}
            >
              Turn Off Split Inbox
            </button>
          )}
          {split && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirm('delete')}
            >
              Delete Split Inbox
            </button>
          )}
          <button type="button" disabled={busy} onClick={cancel}>
            Cancel
          </button>
          <button
            className="isPrimary"
            disabled={busy || !name.trim() || !query.trim()}
          >
            {split
              ? p.flags['inactive:' + split.id]
                ? 'Turn On Split Inbox'
                : 'Save'
              : template
                ? 'Turn on Split Inbox'
                : 'Create'}
          </button>
        </Actions>
      </form>
    </Dialog>
  )
}
const variables = [
  'first_name',
  'last_name',
  'full_name',
  'sender_first_name',
  'sender_last_name',
  'sender_full_name',
]
export function Snippets({ id, close }: { id: string; close: () => void }) {
  const { snippets, loading, error } = useSettingsCatalog(id),
    p = useSettings(id),
    [draft, edit] = useState<Snippet>()
  if (loading)
    return (
      <Dialog title="Snippets" close={close}>
        <p role={error ? 'alert' : 'status'}>{error ?? 'Loading snippets…'}</p>
      </Dialog>
    )
  if (draft)
    return <SnippetEditor id={id} draft={draft} close={() => edit(undefined)} />
  return (
    <Dialog title="Snippets" close={close}>
      {snippets
        .filter((s) => !p.removedSnippets.includes(s.id))
        .map((s) => (
          <button
            className="Settings-listrow"
            onClick={() => edit(s)}
            key={s.id}
          >
            <b>{s.name}</b>
            <Key>{s.shortcut}</Key>
          </button>
        ))}
      <h2>Tips</h2>
      <p>
        Instantly insert phrases, paragraphs, or whole emails. Type less, do
        more!
      </p>
      <Actions>
        <button
          className="isPrimary"
          onClick={() =>
            edit({
              id: crypto.randomUUID(),
              accountId: id,
              name: '',
              bodyHtml: '',
              usageCount: 0,
              updatedAt: 0,
            })
          }
        >
          Create Snippet
        </button>
      </Actions>
    </Dialog>
  )
}
function SnippetEditor({
  id,
  draft,
  close,
}: {
  id: string
  draft: Snippet
  close: () => void
}) {
  const rt = useRuntime(),
    [s, edit] = useState(draft),
    [body, write] = useState(plainText(draft.bodyHtml)),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(''),
    ref = useRef<HTMLTextAreaElement>(null)
  async function save() {
    setBusy(true)
    try {
      await settings.saveSnippet(rt, id, {
        ...s,
        name: s.name.trim(),
        bodyHtml:
          body === plainText(draft.bodyHtml)
            ? draft.bodyHtml
            : escapedHtml(body),
        updatedAt: Date.now(),
      })
      close()
    } catch (e) {
      fail(String(e))
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={draft.updatedAt ? 'Edit Snippet' : 'Create Snippet'}
      close={() => {
        if (!busy) close()
      }}
    >
      {(['name', 'shortcut', 'subject'] as const).map((k) => (
        <label key={k}>
          {k[0]!.toUpperCase() + k.slice(1)}
          <input
            value={s[k] ?? ''}
            onChange={(e) => edit({ ...s, [k]: e.target.value })}
          />
        </label>
      ))}
      <label>
        Message
        <textarea
          value={body}
          ref={ref}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <p>You can include these variables:</p>
      <div className="snippet-variables">
        {variables.map((v) => (
          <button
            key={v}
            onClick={() => {
              const el = ref.current!,
                pos = el.selectionStart,
                token = '{' + v + '}'
              write(body.slice(0, pos) + token + body.slice(el.selectionEnd))
              requestAnimationFrame(() => {
                el.focus()
                el.setSelectionRange(pos + token.length, pos + token.length)
              })
            }}
          >
            {'{' + v + '}'}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <Actions>
        {!!draft.updatedAt && (
          <button
            disabled={busy}
            onClick={() => {
              settings.update(id, {
                removedSnippets: [
                  ...settings.account(id).removedSnippets,
                  draft.id,
                ],
              })
              close()
            }}
          >
            Delete
          </button>
        )}
        <button disabled={busy} onClick={close}>
          Cancel
        </button>
        <button
          className="isPrimary"
          disabled={busy || !s.name.trim() || !body.trim()}
          onClick={save}
        >
          Save
        </button>
      </Actions>
    </Dialog>
  )
}
