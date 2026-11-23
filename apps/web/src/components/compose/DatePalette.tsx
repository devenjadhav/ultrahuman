import { useState } from 'react'
import { getSendLaterPresets, getSnoozePresets, parseNaturalDate, formatSnoozeBadge } from '@ultrahuman/core/dates'
export type DateMode='schedule'|'reminder'
export function DatePalette({mode,current,onPick,onClose}:{
  mode:DateMode;current?:number|null;onPick:(date:number|null)=>void;onClose:()=>void
}){
  const [query,setQuery]=useState(''),[index,setIndex]=useState(0),[now]=useState(Date.now)
  const schedule=mode==='schedule', options=schedule?getSendLaterPresets(now):getSnoozePresets(now,{mode:'remind'})
  const rows=options.filter(p=>p.label.toLowerCase().includes(query.toLowerCase())).map(p=>({label:p.label,time:+p.date}))
  const parsed=query.trim()?parseNaturalDate(query,{now}):null
  if(parsed && !rows.some(r=>r.time===+parsed.date))rows.unshift({label:query,time:+parsed.date})
  const title=schedule?'Send later':'Remind me'
  return <div className="ComposeDialogBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div role="dialog" aria-label={title} aria-modal="true" className="Command ComposeDatePalette" onKeyDown={e=>{
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setIndex(i=>rows.length?(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length:0)}
      if(e.key==='Enter' && e.target instanceof HTMLInputElement && rows[index]){e.preventDefault();onPick(rows[index]!.time)}
      if(e.key==='Escape'){e.stopPropagation();onClose()}
    }}>
      <label className="Command-title">{title}<input autoFocus placeholder="Try: 8 am, 3 days, aug 7" value={query} onChange={e=>{setQuery(e.target.value);setIndex(0)}}/></label>
      {rows.map((r,i)=><button className={'Command-item'+(i===index?' isSelected':'')} key={r.label} onMouseEnter={()=>setIndex(i)} onClick={()=>onPick(r.time)}>{r.label}<small>{formatSnoozeBadge(r.time,now).toUpperCase()}</small></button>)}
      {!rows.length&&<div className="Command-item">¯\_(ツ)_/¯</div>}
      {!!current&&<button className="Command-item" onClick={()=>onPick(null)}>{schedule?'Unschedule':'Remove Reminder'}</button>}
    </div></div>
}

