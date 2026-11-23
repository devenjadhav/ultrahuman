import type { ReactNode } from 'react'
import { formatRelative, formatSnoozeBadge } from '@ultrahuman/core/dates'
import type { Thread } from '@ultrahuman/core'
export type RSVP = 'Yes'|'Maybe'|'No'
export interface Invite {
  subject:string; when:string; where?:string; who?:string[]; about?:string
  imageUrl?:string; status?:string; response?:RSVP
}
export function CalendarInvite({invite,onRespond}: {invite:Invite;onRespond?:(response:RSVP)=>void}) {
  return <section className="CalendarInvite" aria-label={invite.subject}>
    <div className="CalendarInvite-image" style={invite.imageUrl?{backgroundImage:'url('+JSON.stringify(invite.imageUrl)+')'}:undefined}>
      <strong className="CalendarInvite-status-update">{invite.status ?? invite.subject}</strong>
    </div>
    <div className="CalendarInvite-rows"><div className="CalendarInvite-row"><b className="CalendarInvite-question">RSVP</b>
      {(['Yes','Maybe','No'] as const).map(r => <button key={r} className={'CalendarInvite-rsvpButton'+(r===invite.response?' isSelected':'')} disabled={!onRespond} aria-pressed={r===invite.response} onClick={() => onRespond?.(r)}>{r}</button>)}</div>
      {Object.entries({When:invite.when,Where:invite.where,Who:invite.who?.slice(0,15).join(', ')+(invite.who && invite.who.length>15?' and '+(invite.who.length-15)+' more':''),About:invite.about}).map(([label,value]) => value && value!=='undefined' && <div key={label} className="CalendarInvite-row"><b className="CalendarInvite-question">{label}</b><div className="CalendarInvite-property">{value}</div></div>)}
    </div>
  </section>
}
export type Summary = {loading?:boolean; headline?:string; detail?:ReactNode; copyText?:string}
export function ThreadSummary({summary,expanded,toggle}: {summary?:Summary;expanded:boolean;toggle():void}) {
  if (!summary?.headline && !summary?.loading) return <button className="ThreadPane-header-status" onClick={toggle}>Hit <kbd>I</kbd> to summarize</button>
  return <div className={'ThreadSummary'+(expanded?' isSummaryExpanded':'')+(summary.loading?' isSummaryLoading':'')}>
    <div className="ThreadSummary-header">{summary.loading ? 'Summarizing…' : <><button aria-expanded={expanded} className="ThreadSummary-button" onClick={toggle}>{expanded?'Summary':summary.headline} {expanded?'⌃':'⌄'}</button>
      {expanded && summary.copyText && <button aria-label="Copy summary" onClick={() => void navigator.clipboard.writeText(summary.copyText!)}>Copy</button>}</>}</div>
    {expanded && !summary.loading && <div className="ThreadSummary-summary">{summary.detail ?? summary.headline}</div>}
  </div>
}
export function ThreadBanners({thread:t}: {thread:Thread}) {
  const {snoozedUntil,reminder,scheduledSendAt} = t.meta
  return <>{t.isInSpam && <div className="MessagePane-trashed-indicator">This conversation is in Spam.</div>}
    {snoozedUntil && <div className="ThreadShareMarker">Snoozed until {formatSnoozeBadge(snoozedUntil)}</div>}
    {reminder && <div className="ThreadShareMarker">{reminder.at<=Date.now()?'Reminder returned · '+formatRelative(reminder.at):'Returning: '+formatSnoozeBadge(reminder.at)+(reminder.onlyIfNoReply?' if no reply':'')}</div>}
    {scheduledSendAt && <div className="ThreadShareMarker">Scheduled: {formatSnoozeBadge(scheduledSendAt)}</div>}</>
}
export function Nudge({children,onFollowUp}: {children?:ReactNode;onFollowUp():void}) {
  return <aside className="Nudge-container"><span>{children ?? 'Follow up?'}</span> <button className="Nudge-button" onClick={onFollowUp}>Reply</button></aside>
}
export function EmailPreviewWindow({rows}: {rows:Pick<Thread,'id'|'subject'|'participants'|'lastMessageAt'>[]}) {
  return <div className="EmailPreviewWindow"><div className="EmailPreviewWindow-chrome"><span>○ ○ ○</span></div>
    <div className="EmailPreviewWindow-threads">{rows.map(row => <div key={row.id} className="EmailPreviewWindow-thread"><b>{row.participants[0]?.name || row.participants[0]?.email}</b><span>{row.subject}</span><time>{new Date(row.lastMessageAt).toLocaleDateString()}</time></div>)}</div></div>
}
