import {civil, DAY, type Instant, type DateSettings} from './calendar.js'
function format(d:Instant,s:DateSettings,options:Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(s.locale??'en-US',{timeZone:s.timeZone,...options}).format(d)
}
function dayNumber(d:Instant,s:DateSettings) { return Math.floor(+civil(d,s.timeZone)/DAY) }
const time={hour:'numeric',minute:'2-digit'} as const
export function formatListDate(date:Instant, now:Instant=Date.now(), s:DateSettings={}) {
  const age=dayNumber(now,s)-dayNumber(date,s)
  return format(date,s,age===0?time:age>0&&age<7?{weekday:'short'}:
    civil(date,s.timeZone).getUTCFullYear()===civil(now,s.timeZone).getUTCFullYear()?{month:'short',day:'numeric'}:
    {month:'numeric',day:'numeric',year:'2-digit'})
}
export function formatMessageDate(date:Instant,s:DateSettings={}) {
  return format(date,s,{weekday:'long',year:'numeric',month:'long',day:'numeric',...time})
}
export function formatSnoozeBadge(date:Instant,now:Instant=Date.now(),s:DateSettings={}) {
  const delta=dayNumber(date,s)-dayNumber(now,s)
  const day=delta===0?'Today':delta===1?'Tomorrow':format(date,s,{month:'short',day:'numeric'})
  return day+', '+format(date,s,time)
}
export function formatDuration(ms:number) {
  const abs=Math.abs(ms)
  for(const [div,suffix] of [[DAY,'d'],[3600000,'h'],[60000,'m'],[1000,'s']] as const)
    if(abs>=div) return Math.floor(abs/div)+suffix
  return '0s'
}
export function formatRelative(date:Instant,now:Instant=Date.now(),withSuffix=true) {
  const elapsed=+now-+date, duration=formatDuration(elapsed)
  return !withSuffix?duration:elapsed>=0?duration+' ago':'in '+duration
}
