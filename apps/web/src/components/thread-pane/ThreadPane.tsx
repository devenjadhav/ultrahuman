import {forwardRef,useEffect,useImperativeHandle,useMemo,useRef,useState,type ForwardedRef} from 'react'
import {useStore} from 'zustand'
import {findUnsubscribe} from '@ultrahuman/mail-render'
import type {Message,Modifier,Thread} from '@ultrahuman/core'
import {AccountContext,useAccounts,useDispatchModifier,useLabels,useRuntime,useThread} from '../../data/hooks'
import {closeThread} from '../../data/router'
import {preferences} from '../../data/preferences'
import {endpoints} from '../../data/api/endpoints'
import {ApiError} from '../../data/api/client'
import {bodyParts,nativeReader,resolveFiles} from './model'
import {MessagePane} from './MessagePane'
import {ThreadBanners,ThreadSummary} from './Cards'
import {Tool,Modal} from './primitives'
import {AttachmentPreview} from './Attachments'
import {useReaderKeys} from './shortcuts'
import type {ComposeIntent,ComposeKind,ThreadPaneController,ThreadPaneProps,ThreadAction,Ticket,PreviewState} from './contracts'
import './thread-pane.css'

export const ThreadPane = forwardRef<ThreadPaneController,ThreadPaneProps>((p,ref) =>
  p.isVisible === false ? null : <AccountContext.Provider value={p.accountId}><Connected key={JSON.stringify([p.accountId,p.threadId])} {...p} controllerRef={ref}/></AccountContext.Provider>)
type ConnectedProps = ThreadPaneProps & {controllerRef:ForwardedRef<ThreadPaneController>}
function Connected(p:ConnectedProps) {
  const t = useThread(p.accountId,p.threadId,p.markRead)
  const api = useRuntime().api
  const [failure,setFailure] = useState('')
  const seen = useRef(false)
  useEffect(()=>{
    // Coalesced with useThread. This observer retains the per-request error status.
    const ac = new AbortController()
    api.get(endpoints.thread(p.accountId,p.threadId),ac.signal).catch(e=>{
      if (!ac.signal.aborted) setFailure(e instanceof ApiError && e.status===404?'Conversation not found.':'Unable to load conversation.')
    })
    return ()=>ac.abort()
  },[api,p.accountId,p.threadId])
  if (t?.messages?.length) {
    seen.current=true
    return <Reader {...p} thread={t} messages={t.messages}/>
  }
  return <div className="ThreadPaneView isVisible"><button className="ActionPane-floating-back-button" onClick={p.onBack ?? closeThread}>Back</button>
    <div className="ThreadPane-container layout-ThreadPane"><div className="ThreadPane"><div className="ThreadPane-header">{t?.subject}</div>
    {failure || seen.current || t?.messages ? <p role="status">{failure || 'Conversation not found.'}</p> : <div className="MessagePaneSkeleton" role="status" aria-label="Loading conversation"><i/><i/><i/></div>}</div></div></div>
}
type Panel = 'menu'|'unsubscribe'|'label'|'move'|'snooze'|'remind'|null
function Reader(p:ConnectedProps & {thread:Thread;messages:Message[]}) {
  const {thread:t,messages} = p
  const runtime = useRuntime()
  const dispatch = useDispatchModifier()
  const labels = useLabels(p.accountId)
  const account = useAccounts().find(a=>a.id===p.accountId)
  const own = [account?.email,...(account?.aliases.map(a=>a.email) ?? [])].flatMap(s=>s?[s.toLowerCase()]:[])
  const dark = useStore(preferences,s=>s.theme==='carbon')
  const last = messages[messages.length-1]!
  const [focus,setFocus] = useState(()=>messages.find(m=>m.isUnread)?.id ?? last.id)
  const active = messages.find(m=>m.id===focus) ?? last
  const [opened,setOpened] = useState<Record<string,boolean>>(()=>Object.fromEntries(messages.map(m=>[m.id,m.isUnread || m.isDraft])))
  const [details,setDetails] = useState<Record<string,boolean>>({})
  const [quotes,setQuotes] = useState<Record<string,boolean>>({})
  const [compose,setCompose] = useState<ComposeIntent|null>(null)
  const [panel,setPanel] = useState<Panel>(null)
  const [preview,setPreview] = useState<PreviewState|null>(null)
  const [summaryOpen,setSummaryOpen] = useState(false)
  const [hover,setHover] = useState('')
  const [notice,setNotice] = useState<{text:string;ticket?:Ticket}|null>(null)
  const [noticeTime,setNoticeTime] = useState(0)
  const [when,setWhen] = useState('')
  const [ifNoReply,setIfNoReply] = useState(true)
  const scroll = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLElement>(null)
  const mounted = useRef(true)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])
  useEffect(()=>nativeReader()?.onHideLinkPreview?.(()=>setHover('')),[])
  useEffect(()=>{
    if (!notice) return
    const timer=setTimeout(()=>setNotice(null),Math.max(0,(notice.ticket?.expires ?? Date.now()+5000)-Date.now()))
    return ()=>clearTimeout(timer)
  },[notice,noticeTime])
  const source = useMemo(()=>[...messages].reverse().find(m=>Object.keys(findUnsubscribe(m)).length),[messages])
  const expanded = (m:Message) => m.id===last.id || m.isDraft || compose?.messageId===m.id || (opened[m.id] ?? m.isUnread)
  function position(m:Message) {
    setFocus(m.id)
    const item = Array.from(scroll.current?.querySelectorAll<HTMLElement>('[data-message-id]') ?? []).find(el=>el.dataset.messageId===m.id)
    item?.scrollIntoView?.({block:'nearest'})
  }
  function open(m:Message,value:boolean) {
    if (!value && (m.id===last.id || m.isDraft || compose?.messageId===m.id)) return
    setOpened(old=>({...old,[m.id]:value}))
    if (!value) setQuotes(old=>({...old,[m.id]:false}))
  }
  function toggleQuote(m:Message) {
    if (!bodyParts(m).quoted) return
    open(m,true)
    setQuotes(old=>({...old,[m.id]:!old[m.id]}))
  }
  function respond(kind:ComposeKind,id=active.id) {
    const m = messages.find(m=>m.id===id)
    if (!m) return
    position(m)
    const intent = {kind,threadId:t.id,messageId:id}
    open(m,true);setCompose(intent);p.onComposeIntent?.(intent)
  }
  const target = {accountId:t.accountId,threadIds:[t.id]}
  function submit(action:ThreadAction,modifier:Modifier,text:string) {
    setPanel(null)
    const ticket = dispatch(modifier)
    void ticket.submitted.then(id=>{
      if (mounted.current) {
        setNotice({text:id?text:'Unable to complete action.',ticket:id?ticket:undefined})
        setNoticeTime(Date.now())
        if (id) p.onThreadActionCompleted?.(action,ticket)
      }
    })
  }
  function modify(action:ThreadAction,add:string[],remove:string[],text:string) {
    submit(action,{...target,type:'modifyLabels',add,remove},text)
  }
  function datePicker(kind:'remind'|'snooze') {setWhen('');setPanel(kind)}
  const c:ThreadPaneController = {
    messageId:active.id,
    nextMessage:()=>position(messages[Math.min(messages.indexOf(active)+1,messages.length-1)]!),
    prevMessage:()=>position(messages[Math.max(messages.indexOf(active)-1,0)]!),
    firstMessage:()=>position(messages[0]!),lastMessage:()=>position(last),
    expand:()=>open(active,true),collapse:()=>open(active,false),
    toggleExpansion:()=>{
      if (!expanded(active)) open(active,true)
      else if (bodyParts(active).quoted && (!quotes[active.id] || active===last || active.isDraft)) toggleQuote(active)
      else open(active,false)
    },
    toggleAll:()=>{
      const value = messages.some(m=>!expanded(m))
      setOpened(Object.fromEntries(messages.map(m=>[m.id,value])))
      if (!value) setQuotes({})
    },
    toggleDetails:()=>{open(active,true);setDetails(s=>({...s,[active.id]:!s[active.id]}))},
    toggleQuoted:()=>toggleQuote(active),
    back:()=>{if (expanded(active) && active!==last && !active.isDraft && !compose) open(active,false);else (p.onBack ?? closeThread)()},
    enter:()=>{if (expanded(active)) respond('replyAll');else open(active,true)},
    reply:id=>respond('reply',id),replyAll:id=>respond('replyAll',id),forward:id=>respond('forward',id),dismissCompose:()=>setCompose(null),
    openAttachment:(index=0)=>{
      const files=resolveFiles(active,runtime.api.base)
      if (files[index]) setPreview({files,index})
    },
    archive:()=>modify('archive',[],['INBOX'],'Marked Done.'),
    unarchive:()=>modify('unarchive',['INBOX'],[],'Marked not Done.'),
    trash:()=>submit('trash',{...target,type:'trash'},'Moved to Trash.'),
    read:()=>submit('read',{...target,type:'markRead',read:!!t.unreadCount},t.unreadCount?'Marked read.':'Marked unread.'),
    star:()=>submit('star',{...target,type:'star',starred:!t.isStarred},t.isStarred?'Star removed.':'Starred.'),
    mute:()=>modify('mute',['MUTED'],['INBOX'],'Muted.'),
    spam:()=>modify('spam',['SPAM'],['INBOX'],'Moved to Spam.'),
    unsubscribe:()=>setPanel('unsubscribe'), snooze:()=>datePicker('snooze'),remind:()=>datePicker('remind'),labels:()=>setPanel('label'),move:()=>setPanel('move'),
    print:()=>{const api=nativeReader();if (api?.print) api.print();else if(api?.onPrint) api.onPrint();else window.print()},
    summarize:()=>{if (p.summary?.headline) setSummaryOpen(!summaryOpen);else p.onSummarize?.()},
  }
  useImperativeHandle(p.controllerRef,()=>c)
  useReaderKeys(!!p.standaloneKeys && !panel && !preview,c,p.onNavigateThread)
  const menuActions = [
    [t.isInInbox?'Mark Done':'Mark not Done',t.isInInbox?c.archive:c.unarchive],
    ['Trash',c.trash],['Snooze',c.snooze],['Remind Me',c.remind],[t.isStarred?'Unstar':'Star',c.star],
    [t.unreadCount?'Mark Read':'Mark Unread',c.read],['Labels',c.labels],['Move',c.move],['Spam',c.spam],['Mute',c.mute],['Print',c.print],['Unsubscribe',c.unsubscribe],
  ] as const
  return <div className="ThreadPaneView isVisible">
    <aside className="ActionPane-floating"><button className="ActionPane-floating-back-button" aria-label="Back to list" title="Back to list (Esc)" onClick={p.onBack ?? closeThread}><span>‹</span></button></aside>
    <section className="ThreadPane-container layout-ThreadPane"><div className="ThreadPane">
    <div className="ThreadPane-header-container"><header ref={header} className="ThreadPane-header">
      <div className="ThreadPane-subject-label"><div className="ThreadActions">
        <Tool label={t.isInInbox?'Mark Done':'Mark not Done'} keys={t.isInInbox?'E':'⇧ E'} icon="Check" onClick={t.isInInbox?c.archive:c.unarchive}/>
        <Tool label="Remind Me" keys="H" icon="ClockSnooze" onClick={c.remind}/>
        <Tool label="Thread actions" icon="DotsThreeHorizontal" onClick={()=>setPanel('menu')}/>
        {p.onNavigateThread && <><Tool label="Previous thread" keys="K" icon="CaretSmallUp" onClick={()=>p.onNavigateThread?.(-1)}/><Tool label="Next thread" keys="J" icon="CaretSmallDown" onClick={()=>p.onNavigateThread?.(1)}/></>}
      </div><span className="ThreadStatus">{t.isStarred?'★':''}{t.unreadCount?'•':''}</span>
      <span className="ThreadPane-subject" title={t.participants.map(a=>a.name||a.email).join(', ')}>{t.subject || '-'}</span>
      <span className="ThreadPane-header-labels">{labels.filter(l=>l.type==='user' && t.labelIds.includes(l.id) && l.labelListVisibility!=='labelHide').map(l=><button className="ThreadLabel" key={l.id} style={{background:l.color?.background,color:l.color?.text}} onClick={c.labels}>{l.name}</button>)}</span></div>
      {source ? <button className="ThreadPane-header-status" onClick={c.unsubscribe}>Unsubscribe</button>:
      (p.summary || p.onSummarize) && <ThreadSummary summary={p.summary} expanded={summaryOpen} toggle={c.summarize}/>}
    </header></div>
    <div className="ThreadPane-messages" ref={scroll} onScroll={e=>{
      const el=e.currentTarget
      header.current?.classList.toggle('isScrolled',el.scrollTop>0)
      el.classList.toggle('isScrolled',el.scrollTop>0);el.classList.toggle('isScrolledFromLeft',el.scrollLeft>0);el.classList.toggle('isScrolledFromRight',el.scrollLeft+el.clientWidth<el.scrollWidth)
    }}><div className={'ThreadPane-messages-content'+(summaryOpen?' isSummaryExpanded':'')}><div className="ThreadPane-table">
      <ThreadBanners thread={t}/>
      {messages.map(m=><MessagePane key={m.id} thread={t} message={m} own={own} expanded={expanded(m)} focused={active.id===m.id} dark={dark}
        focus={()=>setFocus(m.id)} toggle={()=>{setFocus(m.id);open(m,!expanded(m))}} details={!!details[m.id]} toggleDetails={()=>setDetails(s=>({...s,[m.id]:!s[m.id]}))}
        quoted={!!quotes[m.id]} toggleQuoted={()=>toggleQuote(m)} compose={kind=>respond(kind,m.id)} status={p.messageStatus?.(m)}
        star={()=>submit('star',{accountId:t.accountId,type:'modifyMessageLabels',messageIds:[m.id],add:m.isStarred?[]:['STARRED'],remove:m.isStarred?['STARRED']:[]},m.isStarred?'Star removed.':'Starred.')}
        invite={p.invites?.[m.id]} onRespond={p.onRsvp?r=>p.onRsvp?.(m.id,r):undefined} onPreview={setPreview} onLinkHover={setHover}
        inline={compose?.messageId===m.id && p.renderInlineCompose?.(compose)}/>)}
      {p.renderNudge}
    </div></div></div></div></section>
    {hover && <div className="LinkPreview">{hover}</div>}
    {notice && <div className="MessageBar" role="status">{notice.text} {notice.ticket?.canUndo && <button onClick={()=>{void notice.ticket!.undo();setNotice(null)}}>Undo</button>}</div>}
    {preview && <AttachmentPreview {...preview} setIndex={index=>setPreview({...preview,index})} close={()=>setPreview(null)}/>}
    {panel && <Modal title={panel==='menu'?'Thread actions':panel} close={()=>setPanel(null)}><section>
      {panel==='menu' && <div className="ThreadPane-action-menu">{menuActions.map(([label,run])=><button key={label} onClick={()=>{setPanel(null);run()}}>{label}</button>)}</div>}
      {panel==='unsubscribe' && <><h2>Unsubscribe</h2><p>{source?'Would you like to unsubscribe from '+(source.from.name||source.from.email)+'?':"There isn't an unsubscribe link here."}</p>
        {source && <button onClick={()=>submit('unsubscribe',{type:'unsubscribe',accountId:t.accountId,threadId:t.id,messageId:source.id},'Unsubscribe requested.')}>Confirm</button>}</>}
      {(panel==='label' || panel==='move') && <><h2>{panel==='label'?'Labels':'Move to'}</h2><div className="ThreadPane-action-menu">{labels.filter(l=>l.type==='user'||panel==='move' && l.id==='INBOX').map(l=>{
        const has=t.labelIds.includes(l.id)
        return <button key={l.id} onClick={()=>panel==='label'?modify('label',has?[]:[l.id],has?[l.id]:[],'Labels updated.'):modify('move',[l.id],l.id==='INBOX'?['TRASH','SPAM']:['INBOX'],'Conversation moved.')}>{panel==='label' && has?'✓ ':''}{l.name}</button>
      })}</div></>}
      {(panel==='snooze' || panel==='remind') && <form onSubmit={e=>{
        e.preventDefault();const at=new Date(when).getTime();if (!(at>Date.now())) return
        if (panel==='remind') submit('remind',{...target,type:'remind',at,onlyIfNoReply:ifNoReply},'Reminder set.')
        else submit('snooze',{...target,type:'snooze',until:at},'Snoozed.')
      }}><h2>{panel==='remind'?'Remind Me':'Snooze'}</h2><label>When <input type="datetime-local" value={when} required onChange={e=>setWhen(e.target.value)}/></label>
      {panel==='remind' && <label><input type="checkbox" checked={ifNoReply} onChange={e=>setIfNoReply(e.target.checked)}/> Only if no reply</label>}
      <button disabled={!(new Date(when).getTime()>Date.now())}>Confirm</button></form>}
      <button onClick={()=>setPanel(null)}>Cancel</button>
    </section></Modal>}
  </div>
}
