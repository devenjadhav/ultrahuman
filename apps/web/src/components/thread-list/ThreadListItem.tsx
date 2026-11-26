import { threadLabelClass } from '../threadLabel'
import { Keys, Tooltip } from '@ultrahuman/ui'
import { formatRelative } from '@ultrahuman/core/dates'
import {
  IconBolt,
  IconCheck,
  IconClock,
  IconClockSnooze,
  IconEnvelopeDot,
  IconLegacyThreadActionsCommand,
  IconLegacyThreadActionsDone,
  IconLegacyThreadActionsMarkUnread,
  IconLegacyThreadActionsRemind,
  IconLegacyThreadActionsRemind204852,
} from '@ultrahuman/ui/icons'
import { settings } from '../settings/store'
import { Fragment, memo, useMemo, useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import type {
  Account,
  Attachment,
  Label,
  ListId,
  Thread,
  SearchMatch,
} from '@ultrahuman/core'
import { useMailbox, useThread, useThreadRow } from '../../data/hooks'
import { endpoints } from '../../data/api/endpoints'
import type { ThreadListController } from './controller'
import { rowCopy, rowSnippet } from './rowCopy'
import { measure, fitCopy } from './textMetrics'
import { CheckBox, Icon } from './ListGlyph'
import {
  dateInfo,
  type listDateFormatter,
  reminderTooltip,
  fitNames,
  senderInfo,
  senderLabels,
  singleSenderName,
  type rowLabelSelector,
} from './model'

import { addressHit, rowTerms, RowHighlight } from './searchHighlights'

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
      role="gridcell"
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
  thread,
  now = Date.now(),
  unreadMode,
}: {
  c: ThreadListController
  thread?: Thread
  now?: number
  unreadMode?: boolean
}) {
  const id = thread?.id
  const done = thread?.meta.isDone
  const at = thread?.meta.reminder?.at ?? thread?.meta.snoozedUntil
  const snoozed = at != null && at > now
  const remindLabel =
    snoozed && thread?.meta.autoReminder ? 'Auto Reminder' : 'Remind Me'
  let reminderStatus: string | undefined
  if (at != null && thread) {
    reminderStatus = snoozed
      ? reminderTooltip(
          at,
          now,
          settings.reminderDefaults(thread.accountId),
          thread.meta.reminder?.onlyIfNoReply ??
            thread.meta.snoozeOnlyIfNoReply,
        )
      : 'Returned: ' + formatRelative(at, now)
  }
  // MigratedIcon and ThreadActions, page.js 201454 and 324253–324349.
  function action(
    iconClass: string,
    Origin: typeof IconCheck,
    Legacy: typeof IconCheck,
    label: string,
    shortcut: string,
    run: () => void,
    status?: string,
  ) {
    return (
      <Tooltip
        placement="bottom"
        content={
          <>
            {label} <Keys shortcut={shortcut} />
            {status && <div className="Tooltip-reminder-status">{status}</div>}
          </>
        }
      >
        <button
          type="button"
          className="ThreadActions-button"
          aria-label={label}
          onClick={run}
        >
          <span
            className={'ThreadActions-icon ThreadActions-icon-' + iconClass}
          >
            <Origin
              className="ThreadActions-origin-icon"
              size={snoozed && iconClass.startsWith('snooze') ? 18 : 16}
            />
            <Legacy className="ThreadActions-legacy-icon" />
          </span>
        </button>
      </Tooltip>
    )
  }
  return (
    <span className="ThreadActions" onClick={(e) => e.stopPropagation()}>
      {action(
        done ? 'archive isArchived' : 'archive',
        IconCheck,
        IconLegacyThreadActionsDone,
        done ? 'Mark not Done' : 'Mark Done',
        done ? 'shift+e' : 'e',
        () => c.archiveFocusedOrSelected(id, !done),
      )}
      {unreadMode &&
        !thread?.hasDrafts &&
        action(
          'unread',
          IconEnvelopeDot,
          IconLegacyThreadActionsMarkUnread,
          thread?.unreadCount ? 'Mark Read' : 'Mark Unread',
          'u',
          () => c.toggleRead(id),
        )}
      {!thread?.hasDrafts &&
        action(
          snoozed ? 'snooze isSnoozed' : 'snooze',
          snoozed ? IconClockSnooze : IconClock,
          snoozed
            ? IconLegacyThreadActionsRemind
            : IconLegacyThreadActionsRemind204852,
          remindLabel,
          'h',
          () => c.snooze(id),
          reminderStatus,
        )}
      {action(
        'command',
        IconBolt,
        IconLegacyThreadActionsCommand,
        'Superhuman Command',
        'mod+k',
        () => c.command(id),
      )}
    </span>
  )
}

function Status({
  t,
  highlighted,
  interactive,
  now,
}: {
  t: Thread
  interactive: boolean
  highlighted: boolean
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
      title={highlighted && (unread || t.isStarred) ? title : undefined}
    >
      {(interactive || unread || reminder) && (
        <span
          aria-hidden="true"
          className={
            'ThreadStatus-unread' +
            (reminder ? ' ThreadStatus-snooze-unread' : '') +
            (unread || reminder ? '' : ' ThreadStatus-exit')
          }
        />
      )}
      {(interactive || t.isStarred) && (
        <span
          key={interactive ? 'star' : String(unread)}
          aria-hidden="true"
          className={
            'ThreadStatus-star-frame' +
            (t.isStarred ? ' ThreadStatus-starred' : '') +
            (unread && t.isStarred ? ' isUnreadAndStarred' : '')
          }
        />
      )}
    </span>
  )
}

const RowLabel = memo(function RowLabel({
  label,
  outlook,
  multi,
  goToList,
}: {
  label: Label
  outlook: boolean
  multi: boolean
  goToList: ThreadListController['goToList']
}) {
  return (
    <button
      className="ThreadLabel-clickable"
      title={label.name}
      onClick={(e) => {
        if (!multi && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
          e.stopPropagation()
          goToList(`label:${label.id}`)
        }
      }}
    >
      <span className={threadLabelClass(label)} title={label.name}>
        {label.id === 'SPAM' && outlook ? 'Junk' : label.name}
      </span>
    </button>
  )
})

function rowSender(
  t: Thread,
  contacts: Thread['participants'],
  account: Account | undefined,
  terms: ReturnType<typeof rowTerms>,
  match: SearchMatch | undefined,
  width: number,
) {
  if (contacts.length === 1 && !terms.from && !terms.to) {
    const name = singleSenderName(contacts[0]!, account)
    return { names: [name], display: name }
  }
  const hitEmails = new Set<string>()
  const hits = [
    ...(terms.from
      ? (t.messages?.map((m) => m.from) ?? t.senders ?? contacts).filter((c) =>
          addressHit(c, terms.from, match?.from),
        )
      : []),
    ...(terms.to
      ? (t.messages?.flatMap((m) => m.to) ?? t.recipients ?? contacts).filter(
          (c) => addressHit(c, terms.to, match?.to),
        )
      : []),
  ]
  for (const contact of hits) hitEmails.add(contact.email.toLowerCase())
  const senders = senderLabels([...contacts, ...hits], account, hitEmails)
  const names = senders.map((s) => s.name)
  const matched = new Set(
    senders.flatMap(({ contact }, i) =>
      hitEmails.has(contact.email.toLowerCase()) ? [i] : [],
    ),
  )
  const visible = fitNames(
    names,
    width,
    measure,
    matched,
  )
  const senderParts = visible.map((index, i) => {
    const separator = i === 0 ? '' : index === visible[i - 1]! + 1 ? ', ' : ' .. '
    if (!matched.has(index)) return separator + names[index]
    return (
      <Fragment key={senders[index]!.contact.email}>
        {separator}<span className="Snippet-highlight">{names[index]}</span>
      </Fragment>
    )
  })
  return { names, display: matched.size ? senderParts : senderParts.join('') }
}

export interface RowProps {
  match?: SearchMatch
  onPreviewAttachment?(threadId: string, attachment: Attachment): void
  id: string
  rank: number
  listId: ListId
  account?: Account
  labelsForRow: ReturnType<typeof rowLabelSelector>
  c: ThreadListController
  selected: boolean
  highlighted: boolean
  departing: boolean
  arriving?: boolean
  multi: boolean
  unreadMode: boolean
  senderWidth: number
  dateFormatter?: ReturnType<typeof listDateFormatter>
  centerWidth?: number
  now: number
}
export const ThreadListItem = memo(function ThreadListItem({
  id,
  rank,
  listId,
  account,
  labelsForRow,
  c,
  selected,
  highlighted,
  departing,
  arriving,
  multi,
  unreadMode,
  senderWidth,
  centerWidth = 600,
  dateFormatter,
  onPreviewAttachment,
  match,
  now,
}: RowProps) {
  const t = useThreadRow(id)
  const search = listId.startsWith('search:'),
    query = search ? listId.slice(7).trim() : ''
  const terms = useMemo(() => rowTerms(query), [query])
  const { text: subject, runs: subjectRuns } = useMemo(
    () => rowCopy(t?.subject ?? '', match?.subject, false),
    [t?.subject, match?.subject],
  )
  const { text: snippet, runs: snippetRuns } = useMemo(
    () => rowSnippet(t, match?.snippet),
    [t, match?.snippet],
  )
  if (!t) return <div className="ThreadListItem ThreadListItem-empty" />
  const interactiveStatus = highlighted || selected
  const withAttachments = search && t.hasAttachments
  const { contacts, prefix } = senderInfo(t, listId)
  const date = dateInfo(t, listId, now, dateFormatter)
  const count = search && t.messageCount > 1 ? ' (' + t.messageCount + ')' : ''
  const { names, display } = rowSender(
    t, contacts, account, terms, match,
    prefix || listId === 'sent' ? Infinity : senderWidth - (count ? measure(count) : 0),
  )
  const chips = labelsForRow(t)
  const { title, preview, truncated } = fitCopy(
    subject,
    snippet,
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
  const read = !t.unreadCount
  let senderClasses = 'ThreadListItem-from-label ThreadListItem-from-label-font'
  if (read) {
    senderClasses += ' isReadSender'
    if (unreadMode && !selected) senderClasses += ' isContrastSender'
  }
  const classes = [
    'ThreadListItem',
    read && 'isRead',
    unreadMode && read && !selected && !highlighted && 'isContrastRead',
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
      role="row"
      aria-selected={selected}
      aria-description={t.isImportant ? 'Important' : undefined}
      aria-disabled={departing}
      onClick={click}
    >
      <div className="ThreadListItem-first-row" role="gridcell">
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
        {/* page.js 356438–356445: ordinary rows have static status children.
            Keep enter/exit transitions scoped to the active conversation. */}
        <Status
          key={interactiveStatus ? id : undefined}
          t={t}
          highlighted={highlighted}
          interactive={interactiveStatus}
          now={now}
        />
        <button
          type="button"
          className="ThreadListItem-from"
          tabIndex={-1}
          aria-label={`${multi ? (selected ? 'Deselect' : 'Select') : 'Open'} conversation: ${[names.join(', '), subject].filter(Boolean).join(' — ')}`}
        >
          <span
            className={senderClasses}
            dir="auto"
          >
            {prefix && (
              <>
                <span className="ThreadListItem-draft">{prefix} </span>
                {names.length > 0 && 'to '}
              </>
            )}
            {display}
          </span>
          {count && (
            <span className="ThreadListItem-message-count">{count}</span>
          )}
        </button>
        <div className="ThreadListItem-subject-snippet">
          {chips.map((label) => (
            <RowLabel
              key={label.id}
              label={label}
              multi={multi}
              outlook={account?.provider === 'outlook'}
              goToList={c.goToList}
            />
          ))}
          {subject && (
            <div
              className={read ? 'ThreadListItem-subject' : 'ThreadListItem-subject isUnreadSubject'}
              dir="auto"
            >
              <RowHighlight
                text={title}
                query={terms.text}
                runs={subjectRuns}
              />
            </div>
          )}
          <div
            dir="auto"
            className={'ThreadListItem-snippet' + (subject ? '' : ' noSubject')}
          >
            <RowHighlight
              text={preview}
              query={terms.text}
              runs={snippetRuns}
            />
            {truncated && <span className="Snippet-ellipsis">…</span>}
          </div>
        </div>
        {highlighted &&
        !selected &&
        (!t.hasDrafts || t.meta.sharedDraft) &&
        listId !== 'spam' ? (
          <ThreadActions
            key={'actions-' + id}
            c={c}
            thread={t}
            now={now}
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
        <AttachmentCards key={id} id={id} onPreview={onPreviewAttachment} />
      )}
    </div>
  )
})
