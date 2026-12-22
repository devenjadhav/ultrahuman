import { Tooltip } from '@ultrahuman/ui'
import { useEffect, useMemo } from 'react'
import { useStore } from 'zustand'
import type { ListId, SplitInbox } from '@ultrahuman/core'
import { useMailbox } from '../../data/hooks'
import { inboxFamily } from '../thread-list/model'
export interface Folder {
  id: ListId
  name: string
  tip: string
  hideWhenEmpty: boolean
  hidden?: boolean
  count?: number
}
export const builtInSplits = [
  {
    id: 'inbox',
    name: 'Inbox',
    tip: 'Every conversation not marked done',
  },
  {
    id: 'important',
    name: 'Important',
    tip: 'Direct, personal, and high priority messages.',
  },
  {
    id: 'other',
    name: 'Other',
    tip: 'Split conversations from marketing, social networks, and automatic updates.',
  },
] as const
export function useFolders(
  active: ListId,
  splits: SplitInbox[],
  hideEmpty: boolean,
  showUnread: boolean,
  hideOther = false,
) {
  const box = useMailbox()
  const folders = useMemo<Folder[]>(
    () => [
      ...builtInSplits.map((s) => ({
        ...s,
        hideWhenEmpty: s.id === 'other' && (hideOther || hideEmpty),
      })),
      ...[...splits]
        .sort((a, b) => a.position - b.position)
        .map((s) => ({
          id: `split:${s.id}` as ListId,
          name: s.name,
          tip: s.rule.kind === 'query' ? s.rule.query : s.name,
          hideWhenEmpty: s.hideWhenEmpty || hideEmpty,
        })),
    ],
    [splits, hideEmpty, hideOther],
  )
  useEffect(() => {
    if (!inboxFamily(active)) return
    const abort = new AbortController()
    for (const folder of folders)
      if (folder.id !== active) void box.load(folder.id, 'first', abort.signal)
    return () => abort.abort()
  }, [active, box, folders])
  const lists = useStore(box.store, (s) => s.lists)
  return folders.map((f) => {
    const l = lists[f.id]
    return {
      ...f,
      count: l?.loaded ? (showUnread ? l.unreadCount : l.total) : undefined,
      hidden: f.id !== active && f.hideWhenEmpty && l?.loaded && l.total === 0,
    }
  })
}
export function SplitTabs({
  folders,
  active,
  onChange,
  onFolders,
}: {
  folders: Folder[]
  active: ListId
  onChange: (id: ListId) => void
  onFolders?: () => void
}) {
  const visible = folders.filter((f) => !f.hidden)
  return (
    <div
      role="tablist"
      aria-label="Split inboxes"
      className="ThreadList-header-label"
    >
      {folders.map((f) => {
        const bullet = visible.length === 2 && visible[0]?.id === f.id
        const count = f.count ?? 0
        return (
          <div
            key={f.id}
            className={
              'Folder-container' +
              (f.hidden ? ' Folder--hidden' : '') +
              (bullet ? ' hasBullet' : '')
            }
            aria-hidden={f.hidden || undefined}
          >
            <Tooltip placement="bottom" content={f.tip}>
              <button
                role="tab"
                aria-selected={active === f.id}
                tabIndex={f.hidden ? -1 : 0}
                className={
                  'Folder-name' + (active === f.id ? ' isSelected' : '')
                }
                onClick={() =>
                  active === f.id && f.id === 'inbox' && onFolders
                    ? onFolders()
                    : onChange(f.id)
                }
              >
                <span className="Folder-name-label">{f.name}</span>
                {count > 0 && count < 1000 && (
                  <span
                    className={
                      'Folder-count' +
                      (count >= 100
                        ? ' Folder-count-triple-digit'
                        : count >= 10
                          ? ' Folder-count-double-digit'
                          : '')
                    }
                  >
                    {count}
                  </span>
                )}
                {bullet && <span className="Folder-bullet">•</span>}
              </button>
            </Tooltip>
          </div>
        )
      })}
    </div>
  )
}
