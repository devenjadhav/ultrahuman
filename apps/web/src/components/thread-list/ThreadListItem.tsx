import { Tooltip } from '@ultrahuman/ui'
import { memo, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import type {
  Account,
  Attachment,
  Label,
  ListId,
  Thread,
} from '@ultrahuman/core'
import { useMailbox, useThread, useThreadRow } from '../../data/hooks'
import { endpoints } from '../../data/api/endpoints'
import type { ThreadListController } from './controller'
import { measure, fitCopy } from './textMetrics'
import { CheckBox, Icon } from './ListGlyph'
import {
  dateInfo,
  fitNames,
  senderInfo,
  visibleLabels,
  labelColors,
} from './model'

function Highlight({ text, query }: { text: string; query: string }) {
  const pos = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1
  return pos < 0 ? (
    <>{text}</>
  ) : (
    <>
      {text.slice(0, pos)}
      <b className="Snippet-highlight">{text.slice(pos, pos + query.length)}</b>
      <Highlight text={text.slice(pos + query.length)} query={query} />
    </>
  )
}

function fileType(filename: string) {
  const ext = filename.includes('.')
    ? filename.split('.').at(-1)!.toLowerCase()
    : ''
  for (const [kind, extensions] of Object.entries({
    isSpreadsheet: ['xls', 'xlsx', 'csv', 'ods'],
    isPresentation: ['ppt', 'pptx', 'key'],
    isDocument: ['doc', 'docx', 'odt'],
    isPdf: ['pdf'],
    isCalendarInvite: ['ics'],
    isDesignDoc: ['fig', 'psd', 'sketch'],
  })) {
    if (extensions.includes(ext)) return { ext, kind }
  }
  return { ext, kind: '' }
}

function AttachmentCards({
  id,
  onPreview,
}: {
  id: string
  onPreview?: RowProps['onPreviewAttachment']
}) {
  const box = useMailbox(),
    thread = useThread(box.id, id, false)
  const files =
    thread?.messages?.flatMap((m) =>
      m.attachments.filter((a) => !a.isInline),
    ) ?? []
  const viewport = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  useEffect(() => {
    const el = viewport.current
    if (!el) return
    const update = () =>
      setEdges({
        left: el.scrollLeft > 1,
        right: el.scrollWidth - el.clientWidth - el.scrollLeft > 1,
      })
    update()
    const resize = new ResizeObserver(update)
    resize.observe(el)
    el.addEventListener('scroll', update)
    return () => {
      resize.disconnect()
      el.removeEventListener('scroll', update)
    }
  }, [files.length])
  return (
    <div
      className={
        'ThreadListAttachments' +
        (edges.left ? ' previous' : '') +
        (edges.right ? ' next' : '')
      }
      onClick={(e) => e.stopPropagation()}
    >
      <div className="ThreadListAttachments-viewport" ref={viewport}>
        <div className="ThreadListAttachments-inner">
          {files.map((a) => {
            const { ext, kind } = fileType(a.filename)
            return (
              <a
                key={a.messageId + ':' + a.id}
                className="SmallAttachmentCard"
                href={
                  new URL(
                    endpoints.attachment(box.id, a.messageId, a.id),
                    box.api.base,
                  ).href
                }
                onClick={(e) => {
                  if (onPreview && !e.ctrlKey && !e.metaKey) {
                    e.preventDefault()
                    onPreview(id, a)
                  }
                }}
                download={a.filename}
                title={a.filename}
              >
                {ext && (
                  <span className={'SmallAttachmentCard-fileType ' + kind}>
                    <span className="SmallAttachmentCard-fileType-inner">
                      {ext}
                    </span>
                  </span>
                )}
                <span className="SmallAttachmentCard-name-part">
                  <span className="SmallAttachmentCard-name">
                    {ext ? a.filename.slice(0, -ext.length - 1) : a.filename}
                  </span>
                </span>
              </a>
            )
          })}
        </div>
      </div>
      {(['left', 'right'] as const).map(
        (side) =>
          edges[side] && (
            <button
              key={side}
              aria-label={
                side === 'left' ? 'Previous attachments' : 'More attachments'
              }
              className={
                'ThreadListAttachments-navigation-' +
                side +
                '-clickable isVisible'
              }
              onClick={() =>
                viewport.current?.scrollBy({
                  left: side === 'left' ? -192 : 192,
                  behavior: 'smooth',
                })
              }
            >
              <span className="ThreadListAttachments-navigation-circle">
                <i
                  className={'ThreadListAttachments-' + side + '-chevron-icon'}
                />
              </span>
            </button>
          ),
      )}
    </div>
  )
}

export function ThreadActions({
  c,
  id,
  done,
  unread,
  unreadMode,
}: {
  c: ThreadListController
  id?: string
  done?: boolean
  unread?: boolean
  unreadMode?: boolean
}) {
  function action(
    name: Parameters<typeof Icon>[0]['name'],
    label: string,
    run: () => void,
  ) {
    return (
      <Tooltip content={label}>
        <button
          type="button"
          className="ThreadActions-button"
          aria-label={label}
          onClick={run}
        >
          <span className={'ThreadActions-icon ThreadActions-icon-' + name}>
            <Icon name={name} />
          </span>
        </button>
      </Tooltip>
    )
  }
  return (
    <span className="ThreadActions" onClick={(e) => e.stopPropagation()}>
      {action('done', done ? 'Mark not Done' : 'Mark Done', () =>
        c.archiveFocusedOrSelected(id, !done),
      )}
      {unreadMode &&
        action('unread', unread ? 'Mark Read' : 'Mark Unread', () =>
          c.toggleRead(id),
        )}
      {action('snooze', 'Remind Me', () => c.snooze(id))}
      {action('command', 'Superhuman Command', () => c.command(id))}
    </span>
  )
}

function Status({
  t,
  c,
  now,
}: {
  t: Thread
  c: ThreadListController
  now: number
}) {
  const unread = t.unreadCount > 0
  const reminder =
    (t.meta.reminder?.at ?? Infinity) <= now && !t.labelIds.includes('SENT')
  const title =
    'Conversation is ' +
    (t.isStarred ? 'Starred' + (unread ? ' and Unread' : '') : 'Unread')
  return (
    <span
      className="ThreadStatus"
      title={unread || t.isStarred ? title : undefined}
    >
      <span
        aria-hidden="true"
        className={
          'ThreadStatus-unread' +
          (reminder ? ' ThreadStatus-snooze-unread' : '') +
          (unread || reminder ? '' : ' ThreadStatus-exit')
        }
      />
      <button
        type="button"
        className={
          'ThreadStatus-star' +
          (t.isStarred ? ' ThreadStatus-starred' : '') +
          (unread ? ' isUnreadAndStarred' : '')
        }
        aria-label={t.isStarred ? 'Unstar' : 'Star'}
        aria-pressed={t.isStarred}
        onClick={(e) => {
          e.stopPropagation()
          c.toggleStar(t.id)
        }}
      ></button>
    </span>
  )
}

export interface RowProps {
  onPreviewAttachment?(threadId: string, attachment: Attachment): void
  id: string
  rank: number
  listId: ListId
  account?: Account
  labels: Label[]
  c: ThreadListController
  selected: boolean
  highlighted: boolean
  departing: boolean
  arriving?: boolean
  multi: boolean
  unreadMode: boolean
  senderWidth: number
  centerWidth?: number
  now: number
}
export const ThreadListItem = memo(function ThreadListItem({
  id,
  rank,
  listId,
  account,
  labels,
  c,
  selected,
  highlighted,
  departing,
  arriving,
  multi,
  unreadMode,
  senderWidth,
  centerWidth = 600,
  onPreviewAttachment,
  now,
}: RowProps) {
  const t = useThreadRow(id)
  if (!t) return <div className="ThreadListItem ThreadListItem-empty" />
  const search = listId.startsWith('search:'),
    query = search ? listId.slice(7).trim() : ''
  const withAttachments = search && t.hasAttachments
  const { names, prefix } = senderInfo(t, listId, account),
    date = dateInfo(t, listId, now)
  const count = search && t.messageCount > 1 ? ' (' + t.messageCount + ')' : ''
  const from =
    names.length > 2 && !prefix && listId !== 'sent'
      ? fitNames(
          names,
          senderWidth - (count ? measure(count) : 0),
          measure,
          query,
        )
      : names.join(', ')
  const chips = visibleLabels(t, listId, labels)
  const { title, preview, truncated } = fitCopy(
    t.subject,
    t.snippet,
    chips.map((l) => l.name),
    centerWidth,
    !!t.meta.isDone,
  )
  function click(e: MouseEvent, checkbox = false) {
    if (departing) return
    if (e.shiftKey) c.selectRange(id)
    else if (checkbox || multi || e.ctrlKey || e.metaKey) c.toggleSelect(id)
    else c.open(id)
    c.focus(rank, false)
  }
  const classes = [
    'ThreadListItem',
    !t.unreadCount && 'isRead',
    selected && 'isSelected',
    highlighted && 'isHighlighted',
    departing && 'ThreadListItem-transition-out',
    arriving && !departing && 'ThreadListItem-transition-in',
    withAttachments && 'ThreadListItem-with-attachments',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div
      id={'ThreadListItem-' + id}
      {...{ rank }}
      className={classes}
      role="option"
      aria-selected={selected}
      aria-description={t.isImportant ? 'Important' : undefined}
      aria-disabled={departing}
      onClick={click}
    >
      <div className="ThreadListItem-first-row">
        <button
          className="ThreadListItem-checkmark-clickable"
          aria-label={
            selected ? 'Deselect conversation' : 'Select conversation'
          }
          onClick={(e) => {
            e.stopPropagation()
            click(e, true)
          }}
        >
          <span
            className={
              'ThreadListItem-checkmark' + (selected ? ' selected' : '')
            }
          >
            <CheckBox checked={selected} />
          </span>
        </button>
        <Status t={t} c={c} now={now} />
        <div className="ThreadListItem-from">
          <div
            className="ThreadListItem-from-label ThreadListItem-from-label-font"
            dir="auto"
          >
            {prefix && (
              <>
                <span className="ThreadListItem-draft">{prefix} </span>
                {names.length > 0 && 'to '}
              </>
            )}
            <Highlight text={from} query={query} />
          </div>
          {count && <div className="ThreadListItem-message-count">{count}</div>}
        </div>
        <div className="ThreadListItem-subject-snippet">
          {chips.map((l) => {
            const { background: bg, text: fg } = labelColors(l)
            return (
              <button
                className="ThreadLabel-clickable"
                key={l.id}
                title={l.name}
                onClick={(e) => {
                  if (!multi && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
                    e.stopPropagation()
                    c.goToList(`label:${l.id}`)
                  }
                }}
              >
                <span
                  className={'ThreadLabel background-' + bg + ' text-' + fg}
                  title={l.name}
                >
                  {l.id === 'SPAM' && account?.provider === 'outlook'
                    ? 'Junk'
                    : l.name}
                </span>
              </button>
            )
          })}
          {t.subject && (
            <div className="ThreadListItem-subject" dir="auto">
              <Highlight text={title} query={query} />
            </div>
          )}
          <div
            dir="auto"
            className={
              'ThreadListItem-snippet' + (t.subject ? '' : ' noSubject')
            }
          >
            <Highlight text={preview} query={query} />
            {truncated && <span className="Snippet-ellipsis">…</span>}
          </div>
        </div>
        {highlighted && !selected && !t.hasDrafts && listId !== 'spam' ? (
          <ThreadActions
            c={c}
            id={id}
            done={t.meta.isDone}
            unread={!!t.unreadCount}
            unreadMode={unreadMode}
          />
        ) : (
          <span className="ThreadListItem-metadata">
            {t.hasAttachments ? (
              <span
                className="ThreadListItem-attachmentIcon"
                aria-label="Attachment"
              >
                <Icon name="clip" />
              </span>
            ) : t.messages?.some((m) =>
                m.attachments.some((a) => a.mimeType === 'text/calendar'),
              ) ? (
              <span
                className="ThreadListItem-calendarIcon"
                aria-label="Calendar invite"
              >
                <Icon name="calendar" />
              </span>
            ) : (
              <span className="ThreadListItem-adjustRight" />
            )}
            {t.meta.isDone && (
              <span className="ThreadListItem-doneIcon" aria-label="Done">
                <Icon name="done" />
              </span>
            )}
            <span
              title={date.title}
              className={
                'ThreadListItem-datetime' +
                (date.modifier
                  ? ' ThreadListItem-datetime-' + date.modifier
                  : '')
              }
            >
              {date.text}
            </span>
          </span>
        )}
      </div>
      {withAttachments && (
        <AttachmentCards id={id} onPreview={onPreviewAttachment} />
      )}
    </div>
  )
})
