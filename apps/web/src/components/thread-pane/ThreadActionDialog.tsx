import { GenericList } from '@ultrahuman/ui'
import { useState } from 'react'
import type { Thread, Message, Label } from '@ultrahuman/core'
import { getSnoozePresets } from '@ultrahuman/core/dates'
import { useMailbox } from '../../data/hooks'
import { Modal } from './primitives'
import { sanitizeEmailHtml } from './mail-render.js'
import { bodyParts, openExternal, resolveFiles } from './model'
import type { ThreadPaneController } from './contracts'
export type Panel =
  | 'open'
  | 'menu'
  | 'unsubscribe'
  | 'label'
  | 'move'
  | 'snooze'
  | 'remind'
  | null

interface Props {
  panel: NonNullable<Panel>
  thread: Thread
  active: Message
  base: string
  controller: ThreadPaneController
  source?: Message
  labels: Label[]
  canMute: boolean
  muted: boolean
  close(): void
  moveTo(label: Label): void
  toggleLabel(id: string, has: boolean): void
  confirmUnsubscribe(source: Message): void
  setDate(
    kind: 'snooze' | 'remind',
    at: number | null,
    onlyIfNoReply: boolean,
  ): void
}
export function ThreadActionDialog({
  panel,
  thread: t,
  active,
  base,
  controller: c,
  source,
  labels,
  canMute,
  muted,
  close,
  moveTo,
  toggleLabel,
  confirmUnsubscribe,
  setDate,
}: Props) {
  const mailbox = useMailbox(t.accountId)
  const [when, setWhen] = useState('')
  const [ifNoReply, setIfNoReply] = useState(
    (panel === 'snooze'
      ? t.meta.snoozeOnlyIfNoReply
      : t.meta.reminder?.onlyIfNoReply) ?? true,
  )
  const menuActions = [
    [
      t.isInInbox ? 'Mark Done' : 'Mark not Done',
      t.isInInbox ? c.archive : c.unarchive,
    ],
    [t.isInTrash ? 'Remove from Trash' : 'Trash', c.trash],
    ['Snooze', c.snooze],
    ['Remind Me', c.remind],
    [t.isStarred ? 'Unstar' : 'Star', c.star],
    [t.unreadCount ? 'Mark Read' : 'Mark Unread', c.read],
    ['Labels', c.labels],
    ['Move', c.move],
    [t.isInSpam ? 'Mark not Spam' : 'Spam', c.spam],
    [muted ? 'Unmute' : 'Mute', c.mute],
    ['Print', c.print],
    ['Unsubscribe', c.unsubscribe],
  ] as const
  return (
    <Modal
      title={
        {
          menu: 'Thread actions',
          open: 'Open',
          unsubscribe: 'Unsubscribe',
          label: 'Labels',
          move: 'Move to',
          remind: 'Remind Me',
          snooze: 'Snooze',
        }[panel]
      }
      close={() => close()}
    >
      <section>
        {panel === 'menu' && (
          <GenericList
            label="Thread actions"
            options={menuActions
              .filter(([, run]) => run !== c.mute || canMute)
              .map(([label]) => ({ value: label, label }))}
            onSelect={(label) => {
              const action = menuActions.find(([name]) => name === label)
              if (action) {
                close()
                action[1]()
              }
            }}
          />
        )}
        {panel === 'open' && (
          <>
            <div className="ThreadPane-action-menu">
              {sanitizeEmailHtml(bodyParts(active, mailbox).visible, {}).links.map(
                (link, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      close()
                      openExternal(link.href)
                    }}
                  >
                    {link.text || link.href}
                  </button>
                ),
              )}
              {resolveFiles(active, base).map((file, i) => (
                <button
                  key={file.id}
                  onClick={() => {
                    close()
                    c.openAttachment(i)
                  }}
                >
                  {file.filename}
                </button>
              ))}
            </div>
          </>
        )}
        {panel === 'unsubscribe' && (
          <>
            <p>
              {source
                ? 'Would you like to unsubscribe from ' +
                  (source.from.name || source.from.email) +
                  '?'
                : "There isn't an unsubscribe link here."}
            </p>
            {source && (
              <button
                className="isPrimary"
                onClick={() => confirmUnsubscribe(source)}
              >
                Confirm
              </button>
            )}
          </>
        )}
        {(panel === 'label' || panel === 'move') && (
          <>
            <GenericList
              label={panel === 'label' ? 'Labels' : 'Move to'}
              options={labels
                .filter(
                  (l) =>
                    l.type === 'user' || (panel === 'move' && l.id === 'INBOX'),
                )
                .map((l) => ({
                  value: l.id,
                  label: l.name,
                  content:
                    (panel === 'label' && t.labelIds.includes(l.id)
                      ? '✓ '
                      : '') + l.name,
                }))}
              onSelect={(id) => {
                const label = labels.find((l) => l.id === id)
                if (label)
                  panel === 'label'
                    ? toggleLabel(id, t.labelIds.includes(id))
                    : moveTo(label)
              }}
            />
          </>
        )}
        {(panel === 'snooze' || panel === 'remind') && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const at = new Date(when).getTime()
              if (!(at > Date.now())) return
              setDate(panel, at, ifNoReply)
            }}
          >
            <label>
              When{' '}
              <input
                type="datetime-local"
                value={when}
                required
                onChange={(e) => setWhen(e.target.value)}
              />
            </label>
            {panel === 'remind' && (
              <label>
                <input
                  type="checkbox"
                  checked={ifNoReply}
                  onChange={(e) => setIfNoReply(e.target.checked)}
                />{' '}
                Only if no reply
              </label>
            )}
            <button
              className="isPrimary"
              disabled={!(new Date(when).getTime() > Date.now())}
            >
              Confirm
            </button>
            <div className="ThreadPane-action-menu">
              {getSnoozePresets(Date.now(), { mode: panel }).map((option) => (
                <button
                  type="button"
                  key={option.id}
                  onClick={() => setDate(panel, +option.date, ifNoReply)}
                >
                  {option.label}
                </button>
              ))}
              {(panel === 'remind' ? t.meta.reminder : t.meta.snoozedUntil) && (
                <button
                  type="button"
                  onClick={() => setDate(panel, null, ifNoReply)}
                >
                  Remove {panel === 'remind' ? 'reminder' : 'snooze'}
                </button>
              )}
            </div>
          </form>
        )}
        <button onClick={() => close()}>Cancel</button>
      </section>
    </Modal>
  )
}
