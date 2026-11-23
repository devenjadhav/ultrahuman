import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Account, Attachment, Draft, Message, Modifier, Snippet } from '@ultrahuman/core'
import { formatSnoozeBadge } from '@ultrahuman/core/dates'
import { htmlToText } from '@ultrahuman/mail-render'
import { AccountContext,useAccounts,useCatalog,useDispatchModifier,useDraft,useMailbox } from '../../data/hooks'
import { endpoints } from '../../data/api/endpoints'
import { BodyEditor, type BodyApi, keyLabel } from './BodyEditor'
import { DatePalette,type DateMode } from './DatePalette'
import { RecipientList } from './RecipientList'
import { createDraft,expandHeader,expandVariables,fields,matchingSnippets,replaceSignature,snippetQuery,splitQuote,type Signatures } from './model'
import { IconAI,IconAttach,IconChevron,IconClose,IconPopIn,IconPopOut,IconSnippets,IconTrash } from './icons'
import { senderFor } from './send'
import { validate,type AlertInfo } from './validation'
import './compose.css'

export interface ComposeFormProps {
  draftId:string; kind:Draft['kind']; message?:Message; poppedOut?:boolean
  initiallyPoppedOut?:boolean; onPopChange?:(popped:boolean)=>void; onClose?:(reason:'saved'|'discarded'|'sent')=>void
  signatures?:Signatures; includeSignatureOnReplies?:boolean; autoFocus?:boolean
  snippets?:Snippet[]
}
type LocalDraft=Draft & { reminderAt?:number|null; reminderIfNoReply?:boolean; abortOnReply?:boolean }
type Dialog=AlertInfo & {action?:string;confirm?:()=>void}
let popouts=0
function HintButton({label,shortcut,description,children,className='',tabIndex,onClick}:{
  label:string;shortcut?:string;description?:string;children:ReactNode;className?:string;tabIndex:number;onClick:()=>void
}){
  return <button type="button" aria-label={label} className={'ComposeHint '+className} tabIndex={tabIndex} onClick={onClick}>{children}
    <span className="ComposeHint-tooltip" role="tooltip">{label} {shortcut && shortcut.split(' ').map((k,i)=><kbd className="Key" key={i}>{k}</kbd>)}{description&&<small>{description}</small>}</span></button>
}
export function ComposeForm(props:ComposeFormProps) {
  const accountId=useContext(AccountContext),account=useAccounts().find(a=>a.id===accountId)
  return account?<DraftController {...props} key={accountId+'/'+props.draftId} account={account}/>:null
}
function DraftController(p:ComposeFormProps & {account:Account}){
  const {account,draftId,message}=p, box=useMailbox(), dispatch=useDispatchModifier()
  const {draft:stored,save,flush}=useDraft(draftId),catalog=useCatalog(account.id)
  const seed=useMemo(()=>createDraft(draftId,p.kind,account,message,p.includeSignatureOnReplies===false&&p.kind!=='new'?{[account.aliases.find(a=>a.isDefault)?.email ?? account.email]:''}:p.signatures),[draftId,p.kind,account,message,p.signatures,p.includeSignatureOnReplies])
  const current=useRef<LocalDraft>(stored ?? seed)
  const [ready,setReady]=useState(!!stored),[loadError,setLoadError]=useState(''),[attempt,retry]=useState(0)
  useEffect(()=>{
    if(ready)return
    const c=new AbortController()
    // Join useDraft's GET. An existing remote draft must win over the seed
    // before the first keystroke can create a local draft with the same ID.
    void box.api.get<Draft[]>(endpoints.drafts(box.id),c.signal).then(()=>setReady(true)).catch(e=>{if(!c.signal.aborted)setLoadError(String(e))})
    return ()=>c.abort()
  },[box,ready,attempt])
  const send=useMemo(()=>senderFor(box,draftId),[box,draftId])
  const phase=useSyncExternalStore(send.subscribe,send.snapshot)
  const busy=['saving','waiting','sending','undoing'].includes(phase)
  if(stored)current.current=stored
  else if(!busy && phase==='editing')current.current=seed
  const draft=current.current
  const [header,setHeader]=useState({expanded:p.kind==='new',details:false}),[localPop,setPop]=useState(p.poppedOut ?? !!p.initiallyPoppedOut)
  const popped=p.poppedOut ?? localPop
  const [closed,setClosed]=useState(false),[closing,setClosing]=useState(false),[dialog,setDialog]=useState<Dialog|null>(null),[date,setDate]=useState<DateMode|null>(null)
  const [toast,setToast]=useState(''),[ai,setAI]=useState(false),[showQuote,setShowQuote]=useState(false)
  const [query,setQuery]=useState<string|null>(null),[snippetField,setSnippetField]=useState<'body'|'subject'>('body'),[snippetIndex,setSnippetIndex]=useState(0)
  const [drag,setDrag]=useState(false),[reading,setReading]=useState<Record<string,{name:string;percent:number}>>({})
  const readers=useRef(new Set<FileReader>())
  useEffect(()=>()=>{for(const r of readers.current)r.abort()},[])
  const root=useRef<HTMLDivElement>(null),body=useRef<BodyApi>(null),picker=useRef<HTMLInputElement>(null),subjectInput=useRef<HTMLInputElement>(null)
  const split=useMemo(()=>splitQuote(draft.bodyHtml),[draft.bodyHtml])
  const quoteHidden=!showQuote && !!split.quote
  const aliases=[{email:account.email,name:account.displayName},...account.aliases.filter(a=>a.email!==account.email)]
  const snippets=matchingSnippets(p.snippets ?? catalog.snippets,query ?? '')
  function patch(changes:Partial<LocalDraft>){
    const next={...current.current,...changes}
    current.current=next;save(next)
  }
  function finish(reason:'saved'|'discarded'|'sent'){setClosed(true);p.onClose?.(reason)}
  useEffect(()=>{if(phase==='sent'&&!closed)finish('sent')
    if(phase==='failed')setDialog({title:'Sorry!',text:send.error})
    if(phase==='undone')setToast(draft.scheduledSendAt?'Scheduling undone.':'Sending undone.')
  },[phase])
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),4500);return()=>clearTimeout(t)},[toast])
  useEffect(()=>{if(!popped||closed)return
    popouts++;document.documentElement.classList.add('hasPoppedOutDraft')
    return()=>{if(--popouts===0)document.documentElement.classList.remove('hasPoppedOutDraft')}
  },[popped,closed])
  useEffect(()=>{
    const at=draft.scheduledSendAt;if(!at||busy||closed)return
    let timer:ReturnType<typeof setTimeout>
    function tick(){const delay=at!-Date.now();if(delay>0)timer=setTimeout(tick,Math.min(delay,2147483647));else{patch({scheduledSendAt:null});setToast('Selected time has passed. Please pick a new time to send.')}}
    tick();return()=>clearTimeout(timer)
  },[draft.scheduledSendAt,busy,closed])
  useEffect(()=>{if(ready&&p.autoFocus!==false&&p.kind==='new')root.current?.querySelector<HTMLInputElement>('[data-field="to"]')?.focus()},[ready])
  function focusField(field:string){
    setHeader({expanded:true,details:true})
    if(field==='subject'&&draft.kind!=='new'){
      patch({kind:'new',threadId:undefined,inReplyToMessageId:undefined})
      setPop(true);p.onPopChange?.(true)
    }
    requestAnimationFrame(()=>root.current?.querySelector<HTMLElement>('[data-field="'+field+'"]')?.focus())
  }
  async function togglePop(){await flush();setPop(!popped);p.onPopChange?.(!popped);requestAnimationFrame(()=>body.current?.focus())}
  async function discard(){
    setClosing(true);await flush()
    const id=await dispatch({type:'discardDraft',accountId:account.id,draftId}).submitted
    if(id)finish('discarded');else {setClosing(false);setToast('Sorry! Failed to discard draft.')}
  }
  function confirmDiscard(){setDialog({title:'Discard changes?',text:'Your changes will not be saved.',action:'Discard',confirm:()=>void discard()})}
  async function escape(){
    if(dialog){setDialog(null);return}
    if(date||ai||query!==null){setDate(null);setAI(false);setQuery(null);body.current?.focus();return}
    if(Object.keys(reading).length)return
    const changed=stored && (draft.subject!==seed.subject||fields.some(k=>JSON.stringify(draft[k])!==JSON.stringify(seed[k]))||draft.from.email!==seed.from.email||draft.attachments.length||draft.scheduledSendAt||draft.reminderAt||draft.bodyHtml!==seed.bodyHtml)
    if(!changed){void discard();return}
    await flush();finish('saved')
  }
  function submit(markDone=false,skip:string[]=[]){
    if(busy||closing||readers.current.size)return
    // Recipient key handlers commit their input synchronously before bubbling.
    const d={...current.current}
    const issue=validate(d,account,d.reminderAt ?? null,skip)
    if(issue){setDialog({...issue,action:issue.bypass?(d.scheduledSendAt?'Schedule anyway':'Send anyway'):undefined,confirm:issue.bypass?()=>submit(markDone,[...skip,issue.bypass!]):undefined});return}
    if(d.reminderAt&&!d.threadId){setDialog({title:'Remind me',text:'A reminder requires a thread. Remove the reminder to send this new message.'});return}
    const after:Modifier[]=[]
    if(d.threadId && d.reminderAt)after.push({type:'remind',accountId:account.id,threadIds:[d.threadId],at:d.reminderAt,onlyIfNoReply:d.reminderIfNoReply!==false})
    if(d.threadId && markDone)after.push({type:'modifyLabels',accountId:account.id,threadIds:[d.threadId],add:[],remove:['INBOX']})
    void send.start(d,box,dispatch,save,flush,after)
  }
  function insertSnippet(s:Snippet){
    const d=current.current, html=expandVariables(s.bodyHtml,d)
    if(snippetField==='subject'){
      const input=subjectInput.current!, end=input.selectionStart ?? d.subject.length
      const before=d.subject.slice(0,end),q=snippetQuery(before)
      patch({subject:before.slice(0,q===null?before.length:before.length-q.length-1)+(s.subject ?? htmlToText(html))+d.subject.slice(end)})
    }else{body.current?.insert(html,true)
      patch({...(!d.subject && s.subject?{subject:s.subject}:{}),...Object.fromEntries(fields.filter(k=>s[k]?.length).map(k=>[k,[...d[k],...s[k]!]])),attachments:[...current.current.attachments,...s.attachments ?? []]})}
    setQuery(null)
  }
  function openSnippets(){setSnippetField('body');setSnippetIndex(0);setQuery('');body.current?.focus()}
  function key(e:KeyboardEvent){
    if(e.defaultPrevented||e.isComposing||busy||closing)return
    if(dialog){if(e.key==='Escape'){e.preventDefault();setDialog(null)}return}
    if(date)return
    const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase()
    if(query!==null && !mod){
      if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setSnippetIndex(i=>snippets.length?(i+(e.key==='ArrowDown'?1:-1)+snippets.length)%snippets.length:0);return}
      if(['Tab','Enter'].includes(e.key)&&snippets[snippetIndex]){e.preventDefault();insertSnippet(snippets[snippetIndex]!);return}
    }
    if(e.key==='Escape'){e.preventDefault();void escape();return}
    if(!mod)return
    if(k==='enter')submit(e.shiftKey)
    else if(e.shiftKey && k==='p')void togglePop()
    else if(e.shiftKey && k==='u')picker.current?.click()
    else if(e.shiftKey && k==='l')setDate('schedule')
    else if(e.shiftKey && k==='h')setDate('reminder')
    else if(e.shiftKey && ['Comma','Period'].includes(e.code))confirmDiscard()
    else if(e.shiftKey && 'ocbfs'.includes(k))focusField(({o:'to',c:'cc',b:'bcc',f:'from',s:'subject'} as Record<string,string>)[k]!)
    else if(k===';')openSnippets()
    else if(k==='j')setAI(true)
    else return
    e.preventDefault()
  }
  function files(input:File[],allowInline:boolean){
    const inline=allowInline && input.length===1 && /^image\/(?:png|jpeg|gif|webp|avif)$/i.test(input[0]!.type)
    for(const file of input){
      if(!file.size){setDialog({title:'File is empty…',text:'"'+file.name+'" has no content.'});continue}
      if(file.size>25*1024*1024){setDialog({title:'Almost there…',text:'This message is too large for Gmail. Shorten the message or remove attachments.'});continue}
      const id=crypto.randomUUID(),r=new FileReader()
      readers.current.add(r);setReading(prev=>({...prev,[id]:{name:file.name,percent:0}}))
      r.onprogress=e=>{if(e.lengthComputable)setReading(prev=>({...prev,[id]:{name:file.name,percent:100*e.loaded/e.total}}))}
      r.onload=()=>{const a:Attachment={id,messageId:draftId,filename:file.name,mimeType:file.type||'application/octet-stream',size:file.size,isInline:inline,contentId:inline?id:undefined,url:String(r.result)}
        patch({attachments:[...current.current.attachments,a]})
        if(inline)body.current?.image(a)
        void flush()}
      r.onerror=()=>setDialog({title:'File could not be opened…',text:'"'+file.name+'" could not be opened.\n\nThis can happen if you attach a file while it is being saved. Please try again.'})
      r.onloadend=()=>{readers.current.delete(r);setReading(prev=>{const next={...prev};delete next[id];return next})}
      r.readAsDataURL(file)
    }
  }
  if(closed||phase==='sent')return null
  if(!ready)return loadError?<button onClick={()=>{setLoadError('');retry(attempt+1)}}>{loadError} · Retry</button>:null
  const reply=draft.kind!=='new', showHeader=header.expanded||!reply
  const dates={schedule:draft.scheduledSendAt,reminder:draft.reminderAt}
  const classNames=['ComposeForm',reply&&!popped?'isReply':'',popped?'isPoppedOutCompose':'',popped&&reply?'isPopoutReply':'',popped&&!message?'standAlone':'',header.details?'ccBccFromShown':''].join(' ')
  const names=[...draft.to,...draft.cc,...draft.bcc].map(a=>a.name||a.email)
  const form=<div className="ComposeFormController"><div ref={root} id={'compose-form-'+draftId} className={classNames}
    onKeyDown={e=>key(e.nativeEvent)}
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();setDrag(true)}}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDrag(false)}}
    onDrop={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();setDrag(false)
      if(Array.from(e.dataTransfer.items).some(i=>i.webkitGetAsEntry?.()?.isDirectory)){setDialog({title:'',text:"We can't yet attach folders. You can try attaching a compressed archive of the folder."});return}
      files(Array.from(e.dataTransfer.files),!(e.target as Element).closest('.ComposeForm-Sticky-Footer,.AttachmentList'))}}}>
    <div className={'FileDropZone'+(drag?' FileDropZone-isDragging':'')} aria-hidden="true"/>
    <div className={'ComposeForm-header'+(showHeader?' headerExpanded':'')}><div className="ComposeForm-Sticky-Header">
      <div className={'ComposeFormButtons'+(showHeader?' headerExpanded':'')}>
        {showHeader&&<HintButton label="Expand recipients" tabIndex={16} className="ComposeFormButtons-icon expandRecipients" onClick={()=>setHeader(expandHeader(header))}><IconChevron size={12}/></HintButton>}
        <HintButton label={popped?'Pop in draft':'Pop out draft'} tabIndex={15} shortcut={keyLabel('shift+p')} className="ComposeFormButtons-icon popAction" onClick={()=>void togglePop()}>{popped?<IconPopIn size={16}/>:<IconPopOut size={16}/>}</HintButton>
        {popped&&<HintButton label="Close" shortcut="esc" tabIndex={14} className="ComposeFormButtons-icon close" onClick={()=>void escape()}><IconClose size={16}/></HintButton>}
      </div>
      {showHeader?<>{fields.filter(k=>header.details||k==='to').map((k,i)=><RecipientList field={k} key={k} values={draft[k]} tabIndex={i+1} onChange={v=>patch({[k]:v})}/>)}
        {header.details&&aliases.length>1&&<label className="From"><span className="From-label">From</span><select data-field="from" className="DropdownSelector-button" tabIndex={4} value={draft.from.email} onChange={e=>{const from=aliases.find(a=>a.email===e.target.value)!
          patch({from,bodyHtml:replaceSignature(split.body,reply&&p.includeSignatureOnReplies===false?'':p.signatures?.[from.email] ?? account.signatureHtml)+split.quote})}}>{aliases.map(a=><option key={a.email} value={a.email}>{a.name?a.name+' <'+a.email+'>':a.email}</option>)}</select></label>}
      </>:<button tabIndex={1} className={'ComposeForm-collapsed-header '+(popped?'popped-out':'non-popped-out')+'-draft-header'} onClick={()=>focusField('to')}><span className="ComposeForm-collapsed-header-text"><span className="ComposeForm-draft">Draft</span>{names.length?' to '+names.slice(0,15).join(', ')+(names.length>15?'…':''):''}</span></button>}
    </div></div>
    {!reply?<input ref={subjectInput} className="ComposeForm-subject" data-field="subject" tabIndex={5} aria-label="Subject" placeholder="Subject" value={draft.subject} onChange={e=>{const value=e.target.value;patch({subject:value});setSnippetField('subject');setQuery(snippetQuery(value.slice(0,e.target.selectionStart ?? value.length)));setSnippetIndex(0)}} onKeyDown={e=>{if(e.key==='Enter'&&!e.ctrlKey&&!e.metaKey&&!e.nativeEvent.isComposing&&query===null){e.preventDefault();body.current?.focus()}}}/> :
    header.details&&<button className="ComposeForm-subject ComposeForm-subject-in-reply" tabIndex={5} onClick={()=>focusField('subject')}>{draft.subject}</button>}
    <div className="ComposeForm-Scroll"><div className="ComposeForm-Scrolling-Center"><div className="ComposeForm-footerPushDown" onClick={e=>{if(e.target===e.currentTarget)body.current?.focus()}}>
      <div className="ComposeForm-contentEditableWrapper"><BodyEditor ref={body} value={quoteHidden?split.body:draft.bodyHtml} attachments={draft.attachments} onChange={html=>patch({bodyHtml:html+(quoteHidden?splitQuote(current.current.bodyHtml).quote:'')})} onKey={key} onFiles={files} onSnippet={q=>{setSnippetField('body');setSnippetIndex(0);setQuery(q)}} onAI={()=>setAI(true)} onError={setToast} placeholder={draft.subject==='Note to self'?'Write a note':'Say hello'} autoFocus={p.autoFocus!==false&&reply}/></div>
      {quoteHidden&&<button tabIndex={-1} aria-label="Show quoted content" title="Show quoted content" className="Superhuman-quoting-start short-width" onClick={()=>{setShowQuote(true);body.current?.focus()}} onKeyDown={e=>{if(e.key==='o'){e.preventDefault();setShowQuote(true)}if(e.key==='Backspace'){e.preventDefault();patch({bodyHtml:split.body})}if(e.key==='Escape'){e.stopPropagation();body.current?.focus()}}}><span><i className="Superhuman-quoting-focussable"/></span></button>}
    </div><div className="AttachmentList">{draft.attachments.filter(a=>!a.isInline).map(a=><div className="Attachment" key={a.id}>{a.mimeType.startsWith('image/')&&<div className="Attachment-image"><img src={a.url} alt=""/></div>}<div className="Attachment-container"><div className="Attachment-name">{a.filename.replace(/\.[^.]+$/,'')}</div><div className="Attachment-bottom-container"><span className="Attachment-fileType">{a.filename.split('.').at(-1)}</span></div><button className="Attachment-remove" aria-label={'Remove '+a.filename} onClick={()=>{patch({attachments:current.current.attachments.filter(item=>item.id!==a.id)});void flush()}}>×</button></div></div>)}
    {Object.entries(reading).map(([id,v])=><div className="Attachment" key={id}>{v.name}<progress value={v.percent} max={100}/></div>)}</div></div></div>
    <div className="ComposeForm-Sticky-Footer">{(!reply||popped)&&<hr className="ComposeForm-line"/>}
      <div className="ComposeForm-actionPane">
        <HintButton label={draft.scheduledSendAt?'Schedule':'Send'} shortcut={keyLabel('enter')} tabIndex={7} className="ComposeForm-submit-text ComposeForm-submit-clickable" onClick={()=>submit()}>{draft.scheduledSendAt?'Schedule':'Send'}</HintButton>
        {(['schedule','reminder'] as const).map((mode,i)=>{const time=dates[mode],title=i?'Remind me':'Send later'
          return <HintButton key={mode} label={title} shortcut={keyLabel(i?'shift+h':'shift+l')} description={i?'Follow up on time, every time':'Send at the perfect moment'} tabIndex={8+i} className={'ComposeForm-submit-clickable ComposeForm-submit-text '+mode+(time?'':' secondary')} onClick={()=>setDate(mode)}>{time?(i?'Remind: ':'Send: ')+formatSnoozeBadge(time)+(i&&draft.reminderIfNoReply!==false?' if no reply':''):title}</HintButton>})}
        <div className="ComposeForm-actionPane-spacer"/><div className="ComposeForm-icons">
          <HintButton label="Write with AI" shortcut={keyLabel('j')} tabIndex={10} className="ComposeForm-icon InvokeAI" onClick={()=>setAI(true)}><IconAI size={16}/></HintButton>
          <HintButton label="Insert snippet" shortcut=";" tabIndex={11} className="ComposeForm-icon Snippet" onClick={openSnippets}><IconSnippets size={16}/></HintButton>
          <HintButton label="Attach" shortcut={keyLabel('shift+u')} description="(or drag 'n' drop files)" tabIndex={12} className="ComposeForm-icon Attach" onClick={()=>picker.current?.click()}><IconAttach size={16}/></HintButton>
          <input className="Attach-file-input" type="file" multiple ref={picker} onChange={e=>{files(Array.from(e.target.files ?? []),false);e.target.value=''}}/>
          <HintButton label="Discard draft" shortcut={keyLabel('shift+,')} tabIndex={13} className="ComposeForm-icon Discard" onClick={confirmDiscard}><IconTrash size={16}/></HintButton>
        </div>
      </div>
    </div>
    {query!==null&&<div className="SnippetSelector-tooltip" role="listbox" aria-label="Use Snippet Inline">{snippets.length?snippets.map((s,i)=><button role="option" aria-selected={i===snippetIndex} className={'SnippetSelectorItem ComposeAssistant'+(i===snippetIndex?' isSelected':'')} key={s.id} onMouseDown={e=>e.preventDefault()} onMouseEnter={()=>setSnippetIndex(i)} onClick={()=>insertSnippet(s)}><span className="SnippetSelectorItem-name">{s.name}</span><span className="SnippetSelectorItem-preview">{htmlToText(s.bodyHtml)}</span><span>Me</span></button>):<span className="SnippetSelectorItem-hint">To create a Snippet, hit ⌘ K → "Snippets"</span>}</div>}
    {ai&&<div className="AIPrompt"><div className="AIPrompt-border-wrapper AIPrompt-write-mode"><div className="AIPrompt-form"><textarea autoFocus aria-label="Write with AI" placeholder="Write with AI"/><button aria-label="Close" onClick={()=>{setAI(false);body.current?.focus()}}>×</button></div></div></div>}
    {date&&<DatePalette mode={date} current={dates[date]} showCondition={date==='reminder'||reply} initialOnlyIfNoReply={date==='reminder'?draft.reminderIfNoReply:draft.abortOnReply} onClose={()=>{setDate(null);body.current?.focus()}} onPick={(time,conditional)=>{patch(date==='schedule'?{scheduledSendAt:time,abortOnReply:reply&&conditional}:{reminderAt:time,reminderIfNoReply:conditional});void flush();setDate(null);body.current?.focus()}}/>}
    {dialog&&<div className="ComposeDialogBackdrop"><div className="ComposeAlert" role="alertdialog" aria-modal="true"><strong>{dialog.title}</strong><p>{dialog.text}</p><div>{dialog.action&&<button onClick={()=>{setDialog(null);dialog.confirm?.()}}>{dialog.action}</button>}<button autoFocus onClick={()=>{setDialog(null);body.current?.focus()}}>{dialog.action?'Cancel':'OK'}</button></div></div></div>}
  </div></div>
  const pendingText=phase==='undoing'?'Undoing…':phase==='sending'?'Still sending…':draft.scheduledSendAt?'Scheduling…':'Sending…'
  return <><div hidden={busy||closing} className={popped?'ComposePaneView':reply?'MessagePane-expanded hasComposeForm':'ComposeDraftView'}>
    <div className={popped?'ThreadPane-messages ComposePane-messages':undefined}><div className={popped?'ComposePaneView-compose-form-container':undefined}>{form}</div></div></div>
    {(busy||toast)&&<div className="NotificationsStack" role="status"><div className="Notification"><div className="Notification-transition-layer"><span className="Notification-text">{busy?pendingText:toast}</span>
    {busy&&send.canUndo&&<button className="Notification-action" autoFocus onClick={()=>void send.undo()} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();void send.undo()}}}>Undo</button>}
    {phase==='waiting'&&<button className="Notification-action" title="Send message right now" onClick={send.sendNow}>Instant Send</button>}</div></div></div>}</>
}

