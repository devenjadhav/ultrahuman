import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { preferences } from '../../data/preferences'

type Format = 'firstname'|'lastname'|'fullname-for-all'|'fullname-excluding-me'|'first-last-initial'
interface NameProps {
  name?: string; email: string; isMe?: boolean; likelyNonPerson?: boolean; format?: Format
  expanded?: boolean; messageSender?: boolean; isExternal?: boolean; disableTooltips?: boolean
  showHover?:boolean; tooltipDetail?:string; onShowContact?:(email:string)=>void
}
export function displayName({email,name,isMe,format,likelyNonPerson}:NameProps) {
  if (isMe && (!format || format==='fullname-excluding-me' || format==='first-last-initial')) return 'Me'
  const full = name?.trim() || email.toLowerCase() || 'Unknown'
  if (format?.startsWith('fullname')) return full
  const local = email.toLowerCase().split('@')[0]!
  if (!name) return local || 'Unknown'
  const ordered = full.replace(/^([^,\s]+), (.+)$/,'$2 $1')
  if (likelyNonPerson || /^(info|support|sales|hello|team|jobs|no[-_]?reply|do[-_]?not[-_]?reply|billing|contact|admin|news|notifications)$/.test(local)) return ordered
  const clean = ordered.replace(/^(Mr|Mrs|Miss|Ms)\.?\s+|^to:\s*/i,'')
  const special:Record<string,string> = {'Jon Jon Wesolowski':'Jon Jon','Seu Mei Fung':'Seu Mei'}
  let first = special[clean] ?? clean.match(/["']([^"']+)["']/)?.[1] ?? clean.match(/^(?:Dr|The Rev|Rev|Prof|Capt|Rabbi)\.?\s+\S+/)?.[0] ??
    (clean.split(/[,\s()]/).some(t=>['of','the','&','and','+'].includes(t.toLowerCase())) ? clean : clean.split(/[,\s()]/)[0]!)
  if (first.replace('.','').length<2) first=clean
  const rest=clean.startsWith(first) ? clean.slice(first.length).trim() : clean.split(/\s+/).pop()!
  if (format==='lastname') return rest || full
  return format==='first-last-initial' && rest ? first+' '+rest[0] : first
}
export function ContactName(p:NameProps) {
  const full = useStore(preferences,s=>(s as typeof s & {showSenderFullNames?:boolean}).showSenderFullNames)
  const timer=useRef<ReturnType<typeof setTimeout>>()
  const tooltip=useRef<ReturnType<typeof setTimeout>>()
  const [open,setOpen]=useState(false)
  const stop=()=>{clearTimeout(timer.current);clearTimeout(tooltip.current);setOpen(false)}
  useEffect(()=>()=>{clearTimeout(timer.current);clearTimeout(tooltip.current)},[p.email])
  function start(){
    if(p.showHover===false) return
    timer.current=setTimeout(()=>p.onShowContact?.(p.email),100)
    if(!p.disableTooltips && p.email.includes('@')) tooltip.current=setTimeout(()=>setOpen(true),200)
  }
  return <span className={'ContactName'+(p.isExternal?' ContactName-external':'')} tabIndex={0}
    onMouseEnter={start} onMouseLeave={stop} onFocus={start} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) stop()}}>
    <bdi>{p.expanded ? (p.name ? p.name+' <'+p.email+'>' : p.email || 'Unknown') : displayName({...p,format:p.format ?? (p.messageSender && full ? 'fullname-excluding-me':undefined)})}</bdi>
    {open && <span role="tooltip" className="PeopleTooltip">{p.name} <a href={'mailto:'+p.email}>{p.email}</a> <button aria-label="Copy" onClick={()=>void navigator.clipboard.writeText(p.name ? p.name+' <'+p.email+'>' : p.email)}>Copy</button>{p.tooltipDetail}</span>}
  </span>
}
