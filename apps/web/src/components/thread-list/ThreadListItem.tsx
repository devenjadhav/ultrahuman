import { memo, useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import type { Account, Label, ListId, Thread } from '@ultrahuman/core'
import { useMailbox, useThread, useThreadRow } from '../../data/hooks'
import { endpoints } from '../../data/api/endpoints'
import type { ThreadListController } from './controller'
import { CheckBox, Icon } from './icons'
import { dateInfo, fitNames, senderInfo, visibleLabels } from './model'

function Highlight({text, query}: {text: string; query: string}) {
  const pos = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1
  return pos < 0 ? <>{text}</> : <>{text.slice(0,pos)}<b className="Snippet-highlight">{text.slice(pos,pos+query.length)}</b><Highlight text={text.slice(pos+query.length)} query={query}/></>
}

function AttachmentCards({id}: {id:string}) {
  const box = useMailbox(), thread = useThread(box.id,id,false)
  const files = thread?.messages?.flatMap(m=>m.attachments.filter(a=>!a.isInline)) ?? []
  const viewport = useRef<HTMLDivElement>(null)
  const [edges,setEdges] = useState({left:false,right:false})
  useEffect(()=>{
    const el = viewport.current
    if (!el) return
    const update = () => setEdges({left:el.scrollLeft > 1,right:el.scrollWidth-el.clientWidth-el.scrollLeft > 1})
    update()
    const resize = new ResizeObserver(update)
    resize.observe(el)
    el.addEventListener('scroll',update)
    return () => {resize.disconnect();el.removeEventListener('scroll',update)}
  },[files.length])
  return <div className={'ThreadListAttachments'+(edges.left?' previous':'')+(edges.right?' next':'')} onClick={e=>e.stopPropagation()}>
    <div className="ThreadListAttachments-viewport" ref={viewport}>
      <div className="ThreadListAttachments-inner">{files.map(a=><a key={a.messageId+':'+a.id} className="SmallAttachmentCard" href={new URL(a.url ?? endpoints.attachment(box.id,a.messageId,a.id),box.api.base).href} download={a.filename} title={a.filename}>
        <span className="SmallAttachmentCard-type">{a.filename.split('.').at(-1)?.slice(0,4).toUpperCase()}</span><span>{a.filename}</span>
      </a>)}</div>
    </div>
    {(['left','right'] as const).map(side=>edges[side] && <button key={side} aria-label={side==='left'?'Previous attachments':'More attachments'} className={'ThreadListAttachments-navigation-'+side+'-clickable isVisible'} onClick={()=>viewport.current?.scrollBy({left:side==='left'?-192:192,behavior:'smooth'})}><span className="ThreadListAttachments-navigation-circle"><i className={'ThreadListAttachments-'+side+'-chevron-icon'}/></span></button>)}
  </div>
}

export function ThreadActions({c,id,done,unread,unreadMode}: {c:ThreadListController;id?:string;done?:boolean;unread?:boolean;unreadMode?:boolean}) {
  function action(name:Parameters<typeof Icon>[0]['name'],label:string,run:()=>void) {
    return <button type="button" className="ThreadActions-button" title={label} aria-label={label} onClick={run}><span className={'ThreadActions-icon ThreadActions-icon-'+name}><Icon name={name}/></span></button>
  }
  return <span className="ThreadActions" onClick={e=>e.stopPropagation()}>
    {action('done',done?'Mark not Done':'Mark Done',()=>c.archiveFocusedOrSelected(id,!done))}
    {unreadMode && action('unread',unread?'Mark Read':'Mark Unread',()=>c.toggleRead(id))}
    {action('snooze','Remind Me',()=>c.snooze(id))}
    {action('command','Superhuman Command',()=>c.command(id))}
  </span>
}

let ctx: CanvasRenderingContext2D | null | undefined
function measure(s:string) {
  if (ctx === undefined) ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return s.length * 7
  ctx.font = window.matchMedia('(max-resolution: 1dppx)').matches ? 'bold 13px SuperMailSans, sans-serif' : 'bold 12px SuperMailSans, sans-serif'
  return ctx.measureText(s).width
}

function Status({t,c,now}:{t:Thread;c:ThreadListController;now:number}) {
  const unread = t.unreadCount > 0
  const reminder = (t.meta.reminder?.at ?? Infinity) <= now
  const title = 'Conversation is ' + (t.isStarred ? 'Starred' + (unread ? ' and Unread' : '') : 'Unread')
  return <span className="ThreadStatus" title={unread || t.isStarred ? title : undefined}>
    <span aria-hidden="true" className={'ThreadStatus-unread'+(reminder?' ThreadStatus-snooze-unread':'')+(unread?'':' ThreadStatus-exit')}/>
    <button type="button" className={'ThreadStatus-star'+(t.isStarred?' ThreadStatus-starred':'')+(unread?' isUnreadAndStarred':'')} aria-label={t.isStarred?'Unstar':'Star'} aria-pressed={t.isStarred} onClick={e=>{e.stopPropagation();c.toggleStar(t.id)}}></button>
  </span>
}

export interface RowProps {
  id:string;rank:number;listId:ListId;account?:Account;labels:Label[];c:ThreadListController
  selected:boolean;highlighted:boolean;departing:boolean;arriving?:boolean;multi:boolean;unreadMode:boolean;senderWidth:number;now:number
}
export const ThreadListItem = memo(function ThreadListItem({id,rank,listId,account,labels,c,selected,highlighted,departing,arriving,multi,unreadMode,senderWidth,now}:RowProps) {
  const t = useThreadRow(id)
  if (!t) return <div className="ThreadListItem ThreadListItem-empty"/>
  const search = listId.startsWith('search:'), query = search ? listId.slice(7).trim() : ''
  const withAttachments = search && t.hasAttachments
  const {names,prefix} = senderInfo(t,listId,account), date = dateInfo(t,listId,now)
  const count = search && t.messageCount > 1 ? ' ('+t.messageCount+')' : ''
  const from = names.length > 2 && !prefix && listId !== 'sent' ? fitNames(names,senderWidth - (count ? measure(count) : 0),measure,query) : names.join(', ')
  function click(e:MouseEvent, checkbox = false) {
    if (departing) return
    if (e.shiftKey) c.selectRange(id)
    else if (checkbox || multi || e.ctrlKey || e.metaKey) c.toggleSelect(id)
    else c.open(id)
    c.focus(rank,false)
  }
  const classes = ['ThreadListItem',!t.unreadCount && 'isRead',selected && 'isSelected',highlighted && 'isHighlighted',departing && 'ThreadListItem-transition-out',arriving && !departing && 'ThreadListItem-transition-in',withAttachments && 'ThreadListItem-with-attachments'].filter(Boolean).join(' ')
  return <div id={'ThreadListItem-'+id} {...{rank}} className={classes} role="option" aria-selected={selected} aria-disabled={departing} onMouseMove={()=>{if (!highlighted && !departing) c.focus(rank,false)}} onClick={click}>
    <div className="ThreadListItem-first-row">
      <button className="ThreadListItem-checkmark-clickable" aria-label={selected?'Deselect conversation':'Select conversation'} onClick={e=>{e.stopPropagation();click(e,true)}}><span className={'ThreadListItem-checkmark'+(selected?' selected':'')}><CheckBox checked={selected}/></span></button>
      <Status t={t} c={c} now={now}/>
      <div className="ThreadListItem-from"><div className="ThreadListItem-from-label ThreadListItem-from-label-font" dir="auto">
        {prefix && <><span className="ThreadListItem-draft">{prefix} </span>{names.length > 0 && 'to '}</>}<Highlight text={from} query={query}/>
      </div>{count && <div className="ThreadListItem-message-count">{count}</div>}</div>
      <div className="ThreadListItem-subject-snippet">
        {visibleLabels(t,listId,labels).map(l=>{
          const bg = l.color?.background ?? 'default', fg = l.color?.text ?? bg
          const style = {'--label-background-color':bg.startsWith('#')?bg:undefined,'--label-foreground-color':fg.startsWith('#')?fg:undefined} as CSSProperties
          return <button className="ThreadLabel-clickable" key={l.id} title={l.name} onClick={e=>{if (!multi && !e.shiftKey && !e.metaKey && !e.ctrlKey) { e.stopPropagation();c.goToList(`label:${l.id}`) }}}><span className={'ThreadLabel background-'+bg+' text-'+fg} style={style}>{l.name}</span></button>
        })}
        {t.subject && <div className="ThreadListItem-subject" dir="auto"><Highlight text={t.subject.length>60?t.subject.slice(0,59)+'…':t.subject} query={query}/></div>}
        <div dir="auto" className={'ThreadListItem-snippet'+(t.subject?'':' noSubject')}><Highlight text={t.snippet.replace(/\s+/g,' ')} query={query}/></div>
      </div>
      {highlighted && !selected && !t.hasDrafts && listId!=='spam' ? <ThreadActions c={c} id={id} done={t.meta.isDone} unread={!!t.unreadCount} unreadMode={unreadMode}/> : <span className="ThreadListItem-metadata">
        {t.hasAttachments ? <span className="ThreadListItem-attachmentIcon" aria-label="Attachment"><Icon name="clip"/></span> : <span className="ThreadListItem-adjustRight"/>}
        {t.meta.isDone && <span className="ThreadListItem-doneIcon" aria-label="Done"><Icon name="done"/></span>}
        <span title={date.title} className={'ThreadListItem-datetime'+(date.modifier?' ThreadListItem-datetime-'+date.modifier:'')}>{date.text}</span>
      </span>}
    </div>
    {withAttachments && <AttachmentCards id={id}/>}
  </div>
})
