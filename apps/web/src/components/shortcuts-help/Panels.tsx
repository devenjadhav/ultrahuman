import { useState } from 'react'
import { helpGroups, type HelpFlags } from './groups'
import { Key } from '../command-palette/Key'
import { commandScore } from '../command-palette/suggestions'
import './panels.css'
const titles = {
  developer: 'Developer',
  actions: 'Actions',
  navigation: 'Navigation',
  conversations: 'Conversations',
  labels: 'Labels',
  messages: 'Messages',
  compose: 'Compose',
  popOutCompose: 'Pop Out Compose',
  format: 'Format',
  folders: 'Folders',
  windows: 'Windows',
  calendar: 'Calendar',
  filters: 'Filters',
}
export function ShortcutsHelp({
  flags,
  close,
}: {
  flags: HelpFlags
  close(): void
}) {
  const [query, setQuery] = useState(''),
    [scrolled, setScrolled] = useState(false)
  const groups = helpGroups(flags)
  return (
    <aside className="ShortcutsHelp" aria-label="Shortcuts">
      <div className="ShortcutsHelp-inner">
        <header className="ShortcutsHelp-header">
          <div className="ShortcutsHelp-input-container">
            <input
              autoFocus
              aria-label="Search shortcuts"
              placeholder="Search"
              className="ShortcutsHelp-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' || e.key === '?') {
                  e.preventDefault()
                  close()
                }
              }}
            />
          </div>
          <button
            aria-label="Close"
            className="ShortcutsHelp-close"
            onClick={close}
          >
            ×
          </button>
        </header>
        <div
          className={
            'ShortcutsHelp-header-gradient' + (scrolled ? ' show' : '')
          }
        />
        <div
          className="ShortcutsHelp-column"
          onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)}
        >
          {(Object.keys(titles) as (keyof typeof titles)[]).map((group) => {
            if (
              (group === 'developer' && !flags.developer) ||
              (group === 'labels' && flags.microsoft)
            )
              return null
            const rows = groups[group].filter((r) => !('hide' in r && r.hide))
            if (
              query &&
              !commandScore(titles[group], query) &&
              !rows.some((r) => commandScore(r.name, query))
            )
              return null
            return (
              <section key={group}>
                <span className="ShortcutsHelp-subtable-title">
                  {titles[group]}
                </span>
                <table className="ShortcutsHelp-subtable-table">
                  <tbody>
                    {rows.map(({ name, key }) => {
                      const active = !!query && commandScore(name, query) > 0
                      return (
                        <tr
                          key={name}
                          className={
                            'ShortcutsHelp-shortcut-row' +
                            (active
                              ? ' ShortcutsHelp-shortcut-row-highlighted'
                              : '')
                          }
                        >
                          <td>
                            <span className="ShortcutsHelp-shortcut-name">
                              {name}
                            </span>
                          </td>
                          <td>
                            {key.split(' ').map((label, i) => (
                              <Key
                                key={i}
                                label={label}
                                pane
                                highlight={active}
                              />
                            ))}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </section>
            )
          })}
        </div>
      </div>
    </aside>
  )
}
type Pair = [string, string]
export function ShortcutPanel({
  go = false,
  microsoft = false,
  gmail = !microsoft,
  selectAll = false,
  snippets = false,
  unified = false,
}: {
  go?: boolean
  microsoft?: boolean
  gmail?: boolean
  selectAll?: boolean
  snippets?: boolean
  unified?: boolean
}) {
  const nav: Pair[] = go
    ? [
        [unified ? 'Inbox' : 'Important', 'G then I'],
        ...(gmail ? [['Starred', 'G then S'] as Pair] : []),
        ['Drafts', 'G then D'],
        ['Sent', 'G then T'],
        ['Done', 'G then E'],
        ['Reminders', 'G then H'],
        ['Snippets', 'G then ;'],
        ...(!unified ? [['Other', 'G then O'] as Pair] : []),
        ['All Mail', 'G then A'],
        ...(!microsoft ? [['Muted', 'G then M'] as Pair] : []),
        [microsoft ? 'Junk Email' : 'Spam', 'G then !'],
        [microsoft ? 'Deleted Items' : 'Trash', 'G then #'],
      ]
    : [
        ['Next ' + (snippets ? 'Snippet' : 'Conversation'), 'J'],
        ['Previous ' + (snippets ? 'Snippet' : 'Conversation'), 'K'],
        ['Select ' + (snippets ? 'Snippet' : 'Conversation'), 'X'],
        ['Clear Selection', 'esc'],
        ...(snippets
          ? [['Discard Snippet', '#'] as Pair]
          : ([
              ['Select All From Here', 'mod A'],
              ['Select All', 'mod shift A'],
            ] as Pair[])),
      ]
  const action: Pair[] = [
    ['Mark Done (Archive)', 'E'],
    ['Remind Me (Snooze)', 'H'],
    [microsoft ? 'Flag' : 'Star', 'S'],
    ['Mark Read or Unread', 'U'],
    ['Mute', 'shift M'],
    [microsoft ? 'Delete' : 'Trash', '#'],
    ['Discard Draft', 'mod shift ,'],
    [microsoft ? 'Mark as Junk Email' : 'Mark as Spam', '!'],
    ['Move', 'V'],
    ['Add or Remove Label', 'L'],
    ['Remove from Label', 'Y'],
    ['Remove All Labels', 'shift Y'],
  ]
  const groups: [string, Pair[]][] = [[go ? '' : 'Navigation', nav]]
  if (!go && !snippets)
    groups.push([
      'Actions',
      action.filter(
        ([, key]) =>
          !(
            (selectAll && ['H', 'mod shift ,', 'shift Y'].includes(key)) ||
            (microsoft && ['L', 'Y', 'shift Y', 'shift M'].includes(key))
          ),
      ),
    ])
  return (
    <aside className="MultiSelectShortcuts">
      <header className="MultiSelectShortcuts-header">
        <span>{go ? 'Go to…' : 'Shortcuts'}</span>
      </header>
      <table className="MultiSelectShortcuts-table">
        {groups.map(([name, rows]) => (
          <tbody key={name}>
            {name && (
              <tr className="MultiSelectShortcuts-subheader">
                <td colSpan={2}>
                  <span>{name}</span>
                </td>
              </tr>
            )}
            {rows.map(([name, keys]) => (
              <tr className="MultiSelectShortcuts-shortcut-row" key={name}>
                <td>
                  <span className="MultiSelectShortcuts-shortcut-name">
                    {name}
                  </span>
                </td>
                <td>
                  {keys.split(' ').map((k, i) => (
                    <Key label={k} pane key={i} />
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </aside>
  )
}
