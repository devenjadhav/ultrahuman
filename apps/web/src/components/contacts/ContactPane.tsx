import { useState } from 'react'
import type { Contact, Thread } from '@ultrahuman/core'
import { formatRelative } from '@ultrahuman/core/dates'
import { useAccounts } from '../../data/hooks'
import { navigate,useRoute } from '../../data/router'
import { Avatar } from './Avatar'
import { Icon } from './icons'
import { useContactProfile } from './profile'

export type ContactIntent = {type:'compose-to'|'instant-intro'|'edit-profile';email:string;accountId:string}
interface PaneProps {
  email:string; accountId:string; collapsed?:boolean; onIntent?:(intent:ContactIntent)=>void
}
type ExternalProps = {href:string;children:React.ReactNode}
export function ExternalLink({href,children}:ExternalProps) {
  let url: URL
  try {url=new URL(href)} catch {return null}
  if(!['http:','https:'].includes(url.protocol)) return null
  if(['twitter.com','www.twitter.com'].includes(url.hostname)) {url.hostname='x.com';url.protocol='https:'}
  return <a href={url.href} target="_blank" rel="noreferrer" onClick={e=>{
    const native=window.NativeApi as {openExternal?:(url:string)=>void}|undefined
    if(native?.openExternal){e.preventDefault();native.openExternal(url.href)}
  }}>{children}</a>
}
export function ContactPane(props:PaneProps) {
  const data=useContactProfile(props.email,props.accountId)
  const accounts=useAccounts(), route=useRoute()
  const index=accounts.findIndex(a=>a.id===props.accountId)
  const account=accounts[index]
  return <ContactPaneView key={props.accountId+':'+props.email} {...props} {...data} isMe={[account?.email,...account?.aliases.map(a=>a.email) ?? []].some(e=>e?.toLowerCase()===props.email.toLowerCase())}
    currentThread={route.kind==='thread'?route.threadId:undefined}
    onSearch={()=>{if(index>=0) navigate({kind:'search',accountIndex:index,q:data.query})}}
    onThread={threadId=>{if(index>=0) navigate({kind:'thread',accountIndex:index,threadId})}}/>
}
export interface PaneViewProps extends PaneProps {
  contact?:Contact & {website?:string; bio?:string; aliases?:string[]; timeZone?:string}
  recentThreads:Pick<Thread,'id'|'subject'|'lastMessageAt'>[];lastInteractionAt?:number
  isMe?:boolean;currentThread?:string;loading?:boolean;mailLoading?:boolean;error?:string
  onThread:(id:string)=>void;onSearch:()=>void
}
export function ContactPaneView(p:PaneViewProps) {
  const c=p.contact,name=c?.name || p.email.toLowerCase(),domain=p.email.split('@')[1]
  const [scrolled,setScrolled]=useState(false),[expanded,setExpanded]=useState(false),[bioOpen,setBioOpen]=useState(false)
  const [notice,setNotice]=useState('')
  const recent=p.recentThreads.filter(t=>t.id!==p.currentThread).slice(0,4)
  function intent(type:ContactIntent['type']){
    const detail={type,email:p.email,accountId:p.accountId}
    if(p.onIntent) p.onIntent(detail)
    else window.dispatchEvent(new CustomEvent('ultrahuman:contact-intent',{detail}))
  }
  function copy(value:string){
    return <button className="ContactCopy" aria-label={'Copy '+value} onClick={async()=>{
      try {await navigator.clipboard.writeText(value);setNotice('"'+value+'" copied to clipboard.')} catch {setNotice('Unable to copy to clipboard.')}
    }}><Icon name="Copy"/></button>
  }
  const email=<div className="ContactEmail"><button onClick={()=>intent('compose-to')}><bdi>{p.email}</bdi></button>{copy(p.email)}</div>
  const hasHeader=!!(c?.avatarUrl || c?.location || c?.bio || c?.title || c?.company || c?.twitter || c?.linkedin || c?.timeZone)
  const aliases=c?.aliases ?? []
  const link=(href:string,label:string,icon:'AppsLinkedin'|'AppsX'|'Globe')=><ExternalLink href={href}><Icon name={icon}/>{label}</ExternalLink>
  const website=c?.website || (domain && !/^(gmail|googlemail|hotmail|live|outlook|yahoo|icloud|aol|protonmail|msn)\.com$/i.test(domain) ? 'https://'+domain : undefined)
  return <aside className="ContactPane" aria-label="Contact profile" hidden={p.collapsed}>
    <header className="ContactPane-name"><button onClick={p.onSearch}><bdi>{name}</bdi></button>{copy(name)}</header>
    <div className={'ContactPane-overlay'+(scrolled?' isScrolled':'')} onScroll={e=>setScrolled(e.currentTarget.scrollTop>0)}>
      <section className="ContactHeader">{hasHeader && <Avatar email={p.email} name={c?.name} avatarUrl={c?.avatarUrl}/>}
        <div>{email}{!!aliases.length && <ul aria-label="Aliases">{aliases.slice(0,expanded?undefined:4).map(a=><li key={a}>({a})</li>)}</ul>}
          {aliases.length>4 && <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?'Show less':'Show more'}</button>}
          {c?.location && <ExternalLink href={'https://maps.google.com/maps?q='+encodeURIComponent(c.location)}>{c.location.split(',')[0]}</ExternalLink>}
        </div>
      </section>
      {p.loading && <section role="status">Searching contacts</section>}
      {p.error && <section role="status">Contact information could not be loaded.</section>}
      {c?.bio && <section>{bioOpen ? c.bio : c.bio.slice(0,200)}{!bioOpen && c.bio.length>200 && <button aria-label="Expand bio" onClick={()=>setBioOpen(true)}>…</button>}</section>}
      {c && <section className="ContactInsights">{[c.title,c.company].filter(Boolean).join(' · ')}
        {p.lastInteractionAt!==undefined && <div>Last interaction {formatRelative(p.lastInteractionAt)}</div>}
        <div>{c.sentCount} sent · {c.receivedCount} received</div>
        {c.timeZone && <LocalTime zone={c.timeZone}/>}
      </section>}
      {!p.isMe && !!recent.length && <section><button className="ContactSectionHeading" onClick={p.onSearch}><Icon name="Envelope"/>Mail</button>
        {recent.map(t=><button className="ContactThread" key={t.id} onClick={()=>p.onThread(t.id)}><span>{t.subject || '(no subject)'}</span><time>{formatRelative(t.lastMessageAt)}</time></button>)}</section>}
      {!p.isMe && !recent.length && p.mailLoading && <section role="status">Loading mail…</section>}
      <section className="ContactNetworks">
        {c?.linkedin && link(c.linkedin,'LinkedIn','AppsLinkedin')}
        {website && link(website,c?.website || domain!,'Globe')}
        {c?.twitter && link(c.twitter.startsWith('http')?c.twitter:'https://x.com/'+encodeURIComponent(c.twitter.replace(/^@/,'')),'X','AppsX')}
      </section>
      <button onClick={()=>intent(p.isMe?'edit-profile':'instant-intro')}>{p.isMe?'Edit Profile':'Instant Intro'}</button>
      <div role="status">{notice}</div>
    </div>
  </aside>
}
function LocalTime({zone}:{zone:string}){
  try{return <div>{new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:zone,timeZoneName:'short'}).format(new Date())}</div>}catch{return null}
}
