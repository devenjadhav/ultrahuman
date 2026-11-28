import { mailText } from '../mailText'
import { buildReplyRecipients } from '@ultrahuman/mail-render'
import { useMemo, useState, type ReactNode } from 'react'
import type { Message, Thread } from '@ultrahuman/core'
import {
  formatListDate,
  formatRelative,
  formatSnoozeBadge,
} from '@ultrahuman/core/dates'
import { useMailbox, useMessageBody, useRuntime } from '../../data/hooks'
import { parseInvite, useCalendarAttachment } from './calendar'
import { Icon } from './ThreadGlyph'
import { Tool } from './primitives'
import { MessageBody } from './MessageBody'
import { DownloadAll } from './DownloadAll'
import { inlineAttachmentMetadata } from './blockedImages'
import { cidAttachmentKey } from './attachmentUrls'
import { AttachmentCard } from './Attachments'
import { addressName, bodyParts, expandedParticipants, resolveFiles } from './model'
import { CalendarInvite, type Invite, type RSVP } from './Cards'
import type { ComposeKind, PreviewState, MessageStatus } from './contracts'

interface Props {
  message: Message
  today: number
  exactDate: Intl.DateTimeFormat
  thread: Thread
  own: string[]
  group: boolean
  expanded: boolean
  focused: boolean
  details: boolean
  quoted: boolean
  dark: boolean
  focus(): void
  toggle(): void
  toggleDetails(): void
  toggleQuoted(): void
  compose(kind: ComposeKind): void
  star(): void
  onPreview(state: PreviewState): void
  onLinkHover(url: string): void
  renderCalendarInvite?(ics: string): ReactNode
  invite?: Invite
  onRespond?: (r: RSVP) => void
  inlineHidden?: boolean
  inline?: ReactNode
  status?: MessageStatus
}
function Details({ m }: { m: Message }) {
  return (
    <div
      className="MessagePane-emailHeader"
      role="region"
      aria-label="Message details"
    >
      {Object.entries({ From: [m.from], To: m.to, Cc: m.cc, Bcc: m.bcc }).map(
        ([label, people]) =>
          people.length > 0 && (
            <div key={label}>
              <span className="MessagePane-headerLabel">{label}</span>
              {people.map((p, i) => (
                <span className="ContactName" key={i}>
                  {i ? ', ' : ''}
                  {p.name && p.name + ' '}
                  {p.email ? '<' + p.email + '>' : 'Unknown'}
                </span>
              ))}
            </div>
          ),
      )}
    </div>
  )
}
export function MessagePane(p: Props) {
  const m = p.message
  const [original, setOriginal] = useState(false)
  const [showImages, setShowImages] = useState(false)
  const header = useMemo(() => {
    if (!p.expanded) return
    const replyAll = buildReplyRecipients(m, 'replyAll', p.own)
    return {
      ...expandedParticipants(m, p.own, p.group),
      showReplyAll: replyAll.to.length + replyAll.cc.length > 1,
    }
  }, [p.expanded, m, p.own, p.group])
  const self =
    p.own.includes(m.from.email.toLowerCase()) &&
    !m.cc.length &&
    !m.bcc.length &&
    m.to.length > 0 &&
    m.to.every((a) => p.own.includes(a.email.toLowerCase()))
  const readStatus =
    p.status?.readStatus ?? (self ? "You're reading this right now" : undefined)
  const indicator = readStatus && (
    <span
      className={'ReadStatus' + (p.status?.opened === false ? '' : ' isOpened')}
      aria-label={readStatus}
      title={readStatus}
    >
      <Icon
        name="SingleCheck"
        size={14}
        legacy={p.status?.opened === false ? 'LegacySingleCheck' : 'LegacyDoubleCheck'}
      />
    </span>
  )
  const collapsedSnippet = p.expanded ? undefined : m.snippet
  const snippet = useMemo(
    () => collapsedSnippet && mailText(collapsedSnippet, 'snippet'),
    [collapsedSnippet],
  )
  const date = m.date ?? m.internalDate
  const scheduled = m.isDraft && p.thread.meta.scheduledSendAt
  const detailed = p.details && p.expanded
  const time = useMemo(() => {
    const title = p.exactDate.format(date)
    return (
      <time
        className={'MessagePane-datetime' + (scheduled ? ' isScheduled' : '')}
        dateTime={new Date(date).toISOString()}
        title={title}
      >
        {scheduled
          ? 'Scheduled: ' + formatSnoozeBadge(scheduled, p.today)
          : detailed ? title : formatListDate(date, p.today)}
      </time>
    )
  }, [date, scheduled, detailed, p.today, p.exactDate])
  return (
    <article
      className="MessagePane"
      data-message-id={m.id}
      aria-label={'Message from ' + (m.from.name || m.from.email)}
      onFocus={p.focus}
      onMouseDown={p.focus}
    >
      {!header ? (
        <button
          className={'MessagePane-collapsed' + (p.focused ? ' isFocus' : '')}
          onClick={p.toggle}
          aria-expanded={false}
        >
          <span className="MessagePane-focus-corners" />
          <span className="MessagePane-from">{addressName(m.from, p.own)}{indicator}</span>
          <span className="MessagePane-snippet">{snippet}</span>
          {m.hasAttachments && <Icon name="Paperclip" />}
          {time}
        </button>
      ) : (
        <div
          className={
            'MessagePane-expanded' +
            (p.focused ? ' isFocus' : '') +
            (p.inline && !p.inlineHidden ? ' hasComposeForm' : '')
          }
        >
          <span className="MessagePane-focus-corners" />
          <div
            className={
              'MessagePane-header' + (p.details ? ' headerExpanded' : '')
            }
            onClick={(e) => {
              if (!(e.target as Element).closest('button,time')) p.toggle()
            }}
          >
            <button
              className="MessagePane-from"
              onClick={p.toggleDetails}
              aria-expanded={p.details}
              title="Details (Shift H)"
            >
              <span className="MessageParticipantList">
                <span className="MessageParticipantList-full">{header.full}</span>
                <span className="MessageParticipantList-condensed">
                  {header.condensed}
                </span>
              </span>
              {indicator}
              <Icon
                name={p.details ? 'CaretSmallUp' : 'CaretSmallDown'}
                size={14}
              />
            </button>
            <div className="MessagePane-action-buttons">
              <Tool
                label="Reply"
                keys="R"
                icon="ArrowReply"
                legacy="LegacyReply"
                onClick={() => p.compose('reply')}
              />
              {header.showReplyAll && (
                <Tool
                  label="Reply all"
                  keys="A"
                  icon="ArrowsReplyAll"
                  legacy="LegacyReplyAll"
                  onClick={() => p.compose('replyAll')}
                />
              )}
              <Tool
                label="Forward"
                keys="F"
                icon="ArrowForward"
                legacy="LegacyForward"
                onClick={() => p.compose('forward')}
              />
            </div>
            {time}
          </div>
          {p.details && (
            <>
              <Details m={m} />
              <div className="MessagePane-more">
                <button aria-pressed={m.isStarred} onClick={p.star}>
                  {m.isStarred ? 'Unstar message' : 'Star message'}
                </button>
                {m.id !== p.thread.messages?.at(-1)?.id && !m.isDraft && !p.inline && (
                  <button onClick={p.toggle}>Collapse message</button>
                )}
                {p.dark && (
                  <button onClick={() => setOriginal(!original)}>
                    {original ? 'Use dark appearance' : 'Show original colors'}
                  </button>
                )}
              </div>
            </>
          )}
          {p.status?.via && (
            <span className="MessagePane-via">Sent via {p.status.via}</span>
          )}
          <ExpandedContent
            {...p}
            dark={p.dark && !original}
            showImages={showImages}
            onShowImages={() => setShowImages(true)}
          />
          {p.inline && (
            <div className="MessagePane-inlineCompose" hidden={p.inlineHidden}>
              <div className="MessagePane-composeFormSeparator" />
              {p.inline}
            </div>
          )}
        </div>
      )}
      {p.expanded && p.thread.messages?.at(-1)?.id === m.id &&
        !!p.status?.openedBy?.length && (
          <div className="MessageFooterHint MessageFooterIndicators">
            Opened by{' '}
            {p.status.openedBy.join(
              p.status.openedBy.length === 2 ? ' and ' : ' & ',
            )}{' '}
            {p.status.openedAt && formatRelative(p.status.openedAt)}
          </div>
        )}
    </article>
  )
}
function ExpandedContent(
  p: Props & { showImages: boolean; onShowImages(): void },
) {
  const body = useMessageBody(p.message.id) ?? p.message
  const base = useRuntime().api.base
  const files = useMemo(
    () => resolveFiles(body, base),
    [body.attachments, body.accountId, body.id, base],
  )
  const forwarded = /^fwd:/i.test(body.subject)
  const ics = useCalendarAttachment(files, !forwarded && (!p.invite || !!p.renderCalendarInvite))
  const invite = !forwarded && (p.invite ?? (ics && parseInvite(ics, p.own)))
  const calendarCard = ics && p.renderCalendarInvite?.(ics)
  const mailbox = useMailbox(body.accountId)
  const parts = useMemo(() => bodyParts(body, mailbox), [mailbox, body.bodyHtml, body.bodyText])
  const attachmentKey = useMemo(() => cidAttachmentKey(files), [files])
  const preparedMatchesFiles = parts.attachmentKey === attachmentKey
  const inlineMetadata = useMemo(() => {
    if (preparedMatchesFiles && parts.inlineMetadata) return parts.inlineMetadata
    if (files.some(file => file.isInline && file.contentId))
      return inlineAttachmentMetadata(body.bodyHtml ?? '', files)
  }, [body.bodyHtml, files, parts.inlineMetadata, preparedMatchesFiles])
  const cards = files.filter(
    (f) =>
      (!f.isInline || !f.contentId || inlineMetadata?.unreferenced.has(f.id)) &&
      !(
        invite &&
        (/\.ics$/i.test(f.filename) || f.mimeType.startsWith('text/calendar'))
      ),
  )
  return (
    <div className="MessagePane-iframe-wrapper">
      {calendarCard || (invite && <CalendarInvite invite={invite} onRespond={p.onRespond} />)}
      <MessageBody
        parts={parts}
        preparedMatchesFiles={preparedMatchesFiles}
        hasBlockedImages={inlineMetadata?.hasBlockedImages}
        showImages={p.showImages}
        onShowImages={p.onShowImages}
        message={body}
        files={files}
        dark={p.dark}
        quoted={p.quoted}
        onQuote={p.toggleQuoted}
        onFocus={p.focus}
        onPreview={(f) => p.onPreview({ files, index: files.indexOf(f) })}
        onLinkHover={p.onLinkHover}
      />
      {cards.length > 0 && (
        <div className="AttachmentList">
          {cards.map((file, index) => (
            <AttachmentCard
              key={file.id}
              file={file}
              onPreview={() => p.onPreview({ files: cards, index })}
            />
          ))}
        </div>
      )}
      {cards.length > 1 && <DownloadAll files={cards} subject={body.subject} />}
    </div>
  )
}
