import {browserZone} from './dates'
import {RangeCache} from './provider'
import type {CalendarProvider, Calendar, CalendarEvent, Attendee, EventDraft, EventRef, RSVP, TimeRange} from './types'
type Stamp={date?:string;dateTime?:string;timeZone?:string}
interface GoogleEvent {
  id:string; iCalUID?:string;summary?:string;start:Stamp;end:Stamp;status?:string
  description?:string; location?:string; htmlLink?:string; originalStartTime?:Stamp;recurringEventId?:string
  recurrence?:string[]; visibility?:CalendarEvent['visibility'];attendees?:Attendee[];colorId?:string
  organizer?:{email:string;self?:boolean}; guestsCanModify?:boolean; transparency?:string
  conferenceData?:{entryPoints?:{entryPointType:string;uri:string}[];conferenceSolution?:{name?:string}}
  reminders?:{useDefault:boolean;overrides?:{minutes:number}[]}
}
type GoogleCalendar={id:string;summary:string;summaryOverride?:string;accessRole:string;backgroundColor?:string;primary?:boolean;timeZone?:string}
const hues=['red','pink','blush','orange','cinnamon','sienna','ochre','yellow','olive','lime','field','moss','forest','green','storm','blue','navy','cobalt','violet','orchid','magenta','steel','slate','pewter','charcoal']
const swatches='e39494 ec9bb8 c27077 e09f81 cc8866 d89c5a d0a247 e4c450 ccb666 bad273 a3c86a 85bd75 7ab881 8ad6ac 395c60 73b6db 6f8cc3 8da2d8 8f70c2 b875bd d5a1d7 909ea2 8f96a3 9b9997 60686c'.split(' ')
function nearestColor(hex?:string){
  if(!hex||!/^#[a-f0-9]{6}$/i.test(hex))return 'blue'
  const distance=(s:string)=>[0,2,4].reduce((sum,i)=>sum+(parseInt(s.slice(i,i+2),16)-parseInt(hex.slice(i+1,i+3),16))**2,0)
  return hues[swatches.indexOf(swatches.reduce((a,b)=>distance(a)<distance(b)?a:b))]!
}
const eventColors=['','cobalt','green','magenta','red','yellow','orange','blue','pewter','navy','lime','pink']
const stamp=(s:Stamp)=>s.date??new Date(s.dateTime!).toISOString()
const collection=(id:string)=>'/calendars/'+encodeURIComponent(id)+'/events'
const item=(r:EventRef)=>collection(r.calendarId)+'/'+encodeURIComponent(r.id)
const writeOptions='?conferenceDataVersion=1&sendUpdates=all'
export class GoogleCalendarProvider extends RangeCache implements CalendarProvider {
  constructor(readonly account:string,readonly email:string,readonly base:string,private fetcher:typeof fetch=fetch,private zoomLink?:()=>Promise<string>){super()}
  private async request<T>(path:string,method='GET',body?:unknown):Promise<T>{
    const url=new URL('/api/'+encodeURIComponent(this.account)+'/gcal'+path,this.base)
    const res=await this.fetcher(url,{method,signal:AbortSignal.timeout(15000),...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})})
    if(!res.ok)throw Error('Calendar request failed ('+res.status+'). '+await res.text())
    return res.status===204?(undefined as T):res.json()
  }
  private async pages<T>(path:string,params:Record<string,string>={}){
    const result:T[]=[]
    let token:string|undefined
    do {
      const query=new URLSearchParams(params)
      if(token)query.set('pageToken',token)
      const page: {items?:T[],nextPageToken?:string}=await this.request(path+'?'+query)
      result.push(...page.items??[]);token=page.nextPageToken
    }while(token)
    return result
  }
  async listCalendars():Promise<Calendar[]>{
    return (await this.pages<GoogleCalendar>('/users/me/calendarList')).map(c=>({id:c.id,name:c.summaryOverride??c.summary,color:nearestColor(c.backgroundColor),writable:['writer','owner'].includes(c.accessRole),timeZone:c.timeZone??browserZone,primary:c.primary}))
  }
  private convert(e:GoogleEvent,calendarId:string,zone=browserZone):CalendarEvent{
    const url=e.conferenceData?.entryPoints?.find(p=>p.entryPointType==='video')?.uri??(e.location&&/^https:\/\/([\w.-]+\.)?zoom\.us\//i.test(e.location)?e.location:undefined)
    const kind=url?.includes('meet.google.com')?'Meet':url?.includes('zoom.')?'Zoom':'Video'
    return {id:e.id,calendarId,summary:e.summary??'',description:e.description,location:e.location,allDay:!!e.start.date,
      start:stamp(e.start),end:stamp(e.end),timeZone:e.start.timeZone??zone,attendees:e.attendees??[],recurrence:e.recurrence?.find(x=>x.startsWith('RRULE:')),originalStart:e.originalStartTime&&stamp(e.originalStartTime),recurringEventId:e.recurringEventId,
      iCalUID:e.iCalUID,htmlLink:e.htmlLink,conference:url?{kind,url}:undefined,visibility:e.visibility,reminderMinutes:e.reminders?.overrides?.[0]?.minutes,color:eventColors[Number(e.colorId)],organizer:e.organizer?.email,canEdit:e.organizer?.self||e.guestsCanModify||!e.organizer,transparent:e.transparency==='transparent'}
  }
  protected async readRange(range:TimeRange){
    const calendars=await this.listCalendars()
    return (await Promise.all(calendars.map(async c=>(await this.pages<GoogleEvent>(collection(c.id),{timeMin:range.start,timeMax:range.end,singleEvents:'true'})).filter(e=>e.status!=='cancelled').map(e=>this.convert(e,c.id,c.timeZone))))).flat()
  }
  async getEvent(ref:EventRef){return this.convert(await this.request(item(ref)),ref.calendarId)}
  async findInvite(uid:string,originalStart?:string){
    const primary=(await this.listCalendars()).find(c=>c.primary)?.id??'primary'
    const masters=await this.pages<GoogleEvent>(collection(primary),{iCalUID:uid})
    const master=masters.find(e=>e.status!=='cancelled')
    if(!master)return
    if(originalStart && master.recurrence){
      const [instance]=await this.pages<GoogleEvent>(item({calendarId:primary,id:master.id})+'/instances',{originalStart})
      return instance && this.convert(instance,primary)
    }
    return this.convert(master,primary)
  }
  private async payload(d:Partial<EventDraft>){
    const toStamp=(value:string)=>value.length===10?{date:value}:{dateTime:value,timeZone:d.timeZone}
    const body:Record<string,unknown>={}
    for(const key of ['summary','description','location','visibility','attendees'] as const)if(key in d)body[key]=d[key]
    if(d.start)body.start=toStamp(d.start)
    if(d.end)body.end=toStamp(d.end)
    if('recurrence' in d)body.recurrence=d.recurrence?[d.recurrence]:[]
    if('reminderMinutes' in d)body.reminders=d.reminderMinutes===undefined?{useDefault:true}:{useDefault:false,overrides:[{method:'popup',minutes:d.reminderMinutes}]}
    if('conference' in d){
      if(!d.conference)body.conferenceData=null
      else if(d.conference.kind==='Meet' && !d.conference.url)body.conferenceData={createRequest:{requestId:crypto.randomUUID(),conferenceSolutionKey:{type:'hangoutsMeet'}}}
      else if(d.conference.kind==='Zoom' && !d.conference.url){
        body.conferenceData=null
        if(!this.zoomLink)throw Error('Sign in to Zoom')
        body.location=await this.zoomLink()
      }
    }
    return body
  }
  async createEvent(d:EventDraft){
    const body=await this.payload(d)
    if(d.iCalUID)body.iCalUID=d.iCalUID
    const e=this.convert(await this.request(collection(d.calendarId)+writeOptions,'POST',body),d.calendarId)
    this.invalidate();return e
  }
  async updateEvent(ref:EventRef,d:Partial<EventDraft>){
    const e=this.convert(await this.request(item(ref)+writeOptions,'PATCH',await this.payload(d)),ref.calendarId)
    this.invalidate();return e
  }
  async deleteEvent(ref:EventRef){await this.request(item(ref)+'?sendUpdates=all','DELETE');this.invalidate()}
  async rsvp(ref:EventRef,responseStatus:RSVP){
    const e=this.convert(await this.request(item(ref)+writeOptions,'PATCH',{attendeesOmitted:true,attendees:[{email:this.email,responseStatus}]}),ref.calendarId)
    this.invalidate();return e
  }
  async freeBusy(range:TimeRange,ids:string[]){
    const r=await this.request<{calendars:Record<string,{busy:TimeRange[],errors?:unknown[]}>}>('/freeBusy','POST',{timeMin:range.start,timeMax:range.end,items:ids.map(id=>({id}))})
    return Object.fromEntries(ids.map(id=>{
      const cal=r.calendars[id]
      if(!cal || cal.errors?.length)throw Error('Availability unavailable for '+id)
      return [id,cal.busy]
    }))
  }
}
