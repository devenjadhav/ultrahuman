import { Key } from '@ultrahuman/ui'
import { useState, type ReactNode } from 'react'
import { Icon } from './ThreadGlyph'
import './calendar-images.css'
import { formatRelative, formatSnoozeBadge } from '@ultrahuman/core/dates'
import type { Thread } from '@ultrahuman/core'
export type RSVP = 'Yes' | 'Maybe' | 'No'
export interface Invite {
  subject: string
  when: string
  where?: string
  who?: string[]
  about?: string
  imageUrl?: string
  videoUrl?: string
  status?: string
  response?: RSVP
}
function inviteImage(invite: Invite) {
  const rules: [string, RegExp][] = [
    ['beach', /beach|swim|surf|boat|jet[- ]?ski|scuba|paddling|kayak|sail/i],
    ['birthday', /birth ?day|b'?day/i],
    [
      'meeting',
      /meeting|interview|planning|stand-?up|agenda|all[ -]?hand|on-?boarding/i,
    ],
    ['call', /(?<!video )\bcall\b|phone/i],
    ['coffee', /coff?ee|caf[eé]\b|espresso|starbucks|cappuccino|mocha/i],
    ['dinner', /dinner|restaurant|cook-off|dining|dine|supper/i],
    [
      'drinks',
      /drink|\bbar\b|happy hour|cocktail|whiske?y|bourbon|vodka|tequila|liquor|\bwine\b/i,
    ],
    ['exercise', /exercise|workout|\bgym\b|treadmill|\brun\b/i],
    ['flight', /flight|airport|flying|airplane|\bjet\b/i],
    ['hike', /hike|hiking/i],
    ['breakfast', /breakfast|brunch/i],
    ['lunch', /lunch|\beat\b|food|meal/i],
    ['party', /party|rave|rager|celebration|gala/i],
    ['tea', /\b(tea|ocha|matcha)\b/i],
    ['1on1', /1[ -]?on[ -]?1|1 ?[:/-] ?1|one[ -]?on[ -]?one/i],
  ]
  for (const text of [invite.subject, invite.about ?? '']) {
    const match = rules.find(([, pattern]) => pattern.test(text))
    if (match) return match[0]
    if (/<[ -]?>/.test(text))
      return invite.who?.length === 2 ? '1on1' : 'meeting'
  }
  return 'default'
}
export function CalendarInvite({
  invite,
  onRespond,
}: {
  invite: Invite
  onRespond?: (response: RSVP) => void
}) {
  const [more, setMore] = useState(false)
  const video =
    invite.videoUrl && /^https?:\/\//i.test(invite.videoUrl)
      ? invite.videoUrl
      : undefined
  return (
    <section className="CalendarInvite" aria-label={invite.subject}>
      <div
        className={
          'CalendarInvite-image CalendarInvite-image-' + inviteImage(invite)
        }
        style={
          invite.imageUrl
            ? {
                backgroundImage: 'url(' + JSON.stringify(invite.imageUrl) + ')',
              }
            : undefined
        }
      >
        <strong className="CalendarInvite-status-update">
          {invite.status ?? invite.subject}
        </strong>
      </div>
      <div className="CalendarInvite-rows">
        <div className="CalendarInvite-row">
          <b className="CalendarInvite-question">RSVP</b>
          {(['Yes', 'Maybe', 'No'] as const).map((r) => (
            <button
              key={r}
              className={
                'CalendarInvite-rsvpButton' +
                (r === invite.response ? ' isSelected' : '')
              }
              disabled={!onRespond}
              aria-pressed={r === invite.response}
              onKeyDown={(e) => {
                const step = ['ArrowRight', 'ArrowDown'].includes(e.key)
                  ? 1
                  : ['ArrowLeft', 'ArrowUp'].includes(e.key)
                    ? -1
                    : 0
                if (!step) return
                const choices = Array.from(
                  e.currentTarget.parentElement!.querySelectorAll('button'),
                )
                choices[
                  (choices.indexOf(e.currentTarget) + step + choices.length) %
                    choices.length
                ]?.focus()
                e.preventDefault()
                e.stopPropagation()
              }}
              onClick={() => onRespond?.(r)}
            >
              {r}
            </button>
          ))}
        </div>
        {Object.entries({
          When: invite.when,
          Where: invite.where,
          Who:
            invite.who &&
            invite.who.slice(0, 15).join(', ') +
              (invite.who.length > 15
                ? ' and ' + (invite.who.length - 15) + ' more'
                : ''),
          About:
            invite.about && !more && invite.about.length > 300
              ? invite.about.slice(0, 300) + '…'
              : invite.about,
        }).map(
          ([label, value]) =>
            value && (
              <div key={label} className="CalendarInvite-row">
                <b className="CalendarInvite-question">{label}</b>
                <div className="CalendarInvite-property">
                  {value}
                  {label === 'About' &&
                    invite.about &&
                    invite.about.length > 300 && (
                      <button
                        className="CalendarInvite-showmore"
                        onClick={() => setMore(!more)}
                      >
                        {more ? 'show less' : 'show more'}
                      </button>
                    )}
                </div>
              </div>
            ),
        )}
        {video && (
          <div className="CalendarInvite-row">
            <b className="CalendarInvite-question">
              {/zoom\.us/i.test(video)
                ? 'Zoom'
                : /meet\.google/i.test(video)
                  ? 'Meet'
                  : /teams\.microsoft/i.test(video)
                    ? 'Teams'
                    : 'Video'}
            </b>
            <a href={video} rel="noreferrer" target="_blank">
              {video}
            </a>
          </div>
        )}
      </div>
    </section>
  )
}
export type Summary = {
  lastMessageId?: string
  feedback?: ReactNode
  loading?: boolean
  headline?: string
  detail?: ReactNode
  copyText?: string
}
export function ThreadSummary({
  summary,
  expanded,
  toggle,
}: {
  summary?: Summary
  expanded: boolean
  toggle(): void
}) {
  if (!summary?.headline && !summary?.loading)
    return (
      <button className="ThreadPane-header-status" onClick={toggle}>
        Hit <Key>I</Key> to summarize
      </button>
    )
  return (
    <div
      className={
        'ThreadSummary' +
        (expanded ? ' isSummaryExpanded' : '') +
        (summary.loading ? ' isSummaryLoading' : '')
      }
    >
      <div className="ThreadSummary-header">
        {summary.loading ? (
          'Summarizing…'
        ) : (
          <>
            <button
              aria-expanded={expanded}
              className="ThreadSummary-button"
              title={
                (expanded ? 'Collapse Summary' : 'Expand Summary') + ' (I)'
              }
              onClick={toggle}
            >
              <span>{expanded ? 'Summary' : summary.headline}</span>
              <span className="ThreadSummary-toggle-icon">
                <Icon
                  name={expanded ? 'CaretSmallUp' : 'CaretSmallDown'}
                  size={14}
                />
              </span>
            </button>
            {expanded && summary.copyText && (
              <button
                className="ThreadSummary-clipboard-icon"
                aria-label="Copy summary"
                onClick={() =>
                  void navigator.clipboard.writeText(summary.copyText!)
                }
              >
                Copy
              </button>
            )}
          </>
        )}
      </div>
      {expanded && !summary.loading && (
        <div className="ThreadSummary-multiline-summary">
          <div className="ThreadSummary-scroll-bar">
            <div className="ThreadSummary-summary">
              {summary.detail ?? summary.headline}
            </div>
            {summary.feedback}
          </div>
        </div>
      )}
    </div>
  )
}
export function ThreadBanners({ thread: t }: { thread: Thread }) {
  const { snoozedUntil, reminder, scheduledSendAt } = t.meta
  return (
    <>
      {t.isInSpam && (
        <div className="MessagePane-trashed-indicator">
          This conversation is in Spam.
        </div>
      )}
      {snoozedUntil && (
        <div className="ThreadShareMarker">
          Snoozed until {formatSnoozeBadge(snoozedUntil)}
        </div>
      )}
      {reminder && (
        <div className="ThreadShareMarker">
          {reminder.at <= Date.now()
            ? 'Reminder returned · ' + formatRelative(reminder.at)
            : 'Returning: ' +
              formatSnoozeBadge(reminder.at) +
              (reminder.onlyIfNoReply ? ' if no reply' : '')}
        </div>
      )}
      {scheduledSendAt && (
        <div className="ThreadShareMarker">
          Scheduled: {formatSnoozeBadge(scheduledSendAt)}
        </div>
      )}
    </>
  )
}
export function Nudge({
  children,
  onFollowUp,
}: {
  children?: ReactNode
  onFollowUp(): void
}) {
  return (
    <aside className="Nudge-container">
      <span>{children ?? 'Follow up?'}</span>{' '}
      <button className="Nudge-button" onClick={onFollowUp}>
        Reply
      </button>
    </aside>
  )
}
export function EmailPreviewWindow({
  rows,
}: {
  rows: Pick<Thread, 'id' | 'subject' | 'participants' | 'lastMessageAt'>[]
}) {
  return (
    <div className="EmailPreviewWindow">
      <div className="EmailPreviewWindow-chrome">
        <span>○ ○ ○</span>
      </div>
      <div className="EmailPreviewWindow-threads">
        {rows.map((row) => (
          <div key={row.id} className="EmailPreviewWindow-thread">
            <b>{row.participants[0]?.name || row.participants[0]?.email}</b>
            <span>{row.subject}</span>
            <time>{new Date(row.lastMessageAt).toLocaleDateString()}</time>
          </div>
        ))}
      </div>
    </div>
  )
}
