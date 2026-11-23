import { getSnoozePresets,getSendLaterPresets,parseNaturalDate } from '@ultrahuman/core/dates'
import type { Contact } from '@ultrahuman/core'
import type { AppCommand } from '../../commands/catalog'
import type { CommandArgument } from '../../commands/intents'
import { commandPreferences } from '../../commands/preferences'
import type { CommandMailbox } from '../../commands/mailbox'
import { commandScore } from './suggestions'

export interface PickerRow {
  id:string;title:string;side?:string;keys?:string;inUse?:boolean;footer?:boolean;inert?:boolean;
  argument?:CommandArgument; link?:string; ranges?:[number,number][]
}
const reserved=new Set('chat chatter chats done draft drafts important inbox other reminders sent snoozed star starred todo unread'.split(' '))
const row=(title:string,value=title):PickerRow=>({id:value,title,argument:{value}})
function filtered(rows:PickerRow[],q:string) {
  if(!q)return rows
  return rows.map(row=>({row,score:commandScore(row.title,q)})).filter(r=>r.score>0).sort((a,b)=>b.score-a.score).map(r=>r.row)
}
export function pickerRows(c:AppCommand,mail:CommandMailbox,query:string,contacts:Contact[],now:Date):PickerRow[] {
  const q=query.trim(), {threads,labels,accounts,accountId}=mail
  switch(c.picker) {
    case 'time':{
      const schedule=c.id==='SEND_LATER', jump=c.id==='JUMP_TO_DATE'
      const lastUsed=commandPreferences().lastTime[accountId+'/'+(schedule?'schedule':'reminder')]
      const presets=jump?['next week','next month','in 3 months'].flatMap(label=>{const time=parseNaturalDate(label,{now});return time?[{label,date:time.date}]:[]}):
        schedule?getSendLaterPresets(now,{lastUsed}):getSnoozePresets(now,{lastUsed,mode:c.id==='SNOOZE'?'snooze':'remind'})
      const parsed=q && parseNaturalDate(q,{now})
      const dates=presets.filter(p=>!q||commandScore(p.label,q)>0)
      if(parsed) dates.unshift({label:q,date:parsed.date})
      const seen=new Set<number>()
      const rows:PickerRow[]=dates.flatMap(({label,date})=>{
        const at=+date
        if(seen.has(at))return []
        seen.add(at)
        const side=at>=4e12?'¯\\_(ツ)_/¯':date.toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).toUpperCase()
        return [{id:String(at),title:label,side,argument:{at}}]
      })
      if(!q && threads.some(t=>t.meta.snoozedUntil||t.meta.reminder) && c.id==='SNOOZE')rows.push({...row('Remove Reminder & Move to Inbox','remove'),footer:true})
      if(!rows.length)rows.push({id:'empty',title:'No matching date found',footer:true,inert:true})
      return rows
    }
    case 'label':{
      const move=c.id==='MOVE', usage=commandPreferences().labelUsage
      const options=labels.filter(l=>!l.id.startsWith('pending:')&&(l.type==='user'||move&&['INBOX','TRASH','SPAM','IMPORTANT'].includes(l.id)))
      if(move)options.push({id:'__done',name:'Done',type:'system',accountId})
      const used=(id:string)=>threads.length>0&&threads.every(t=>t.labelIds.includes(id))
      const rows=options.map(l=>({...row(l.name,l.id),inUse:used(l.id)}))
      rows.sort((a,b)=>Number(!move && b.inUse)-Number(!move && a.inUse)||(usage[accountId+'/'+b.id]??0)-(usage[accountId+'/'+a.id]??0)||a.title.localeCompare(b.title,undefined,{numeric:true}))
      const result=filtered(rows,q)
      if(q&&!reserved.has(q.toLowerCase())&&!labels.some(l=>l.name.toLowerCase()===q.toLowerCase()))result.push({id:'new',title:`Create label “${q}”`,footer:true,argument:{value:q,create:true}})
      return result
    }
    case 'split':return filtered(mail.splits.map(s=>row(s.name,s.id)),q)
    case 'contact':return contacts.map(s=>({...row(s.name??s.email,s.email),side:s.email}))
    case 'account':return [...filtered(accounts.map((a,i)=>({...row(a.email,a.id),inUse:a.id===accountId,keys:i<9?'ctralt+'+(i+1):undefined,link:'/'+i+'/inbox'})),q),{...row('Add Account','add'),footer:true}]
    case 'snippet':{const result=filtered(mail.snippets.map(s=>({...row(s.name,s.id),side:'Me'})),q)
      if(q&&!result.length)result.push({...row(`Create Snippet “${q}”`,q),argument:{create:true,value:q},footer:true})
      return result}
    case 'filter':return ['Unread','Starred','Important','No reply'].map((s,i)=>({...row(s,s.toLowerCase().replace(' ','-')),keys:['shift+u','shift+s','shift+i','shift+r'][i]}))
    case 'spam':case 'unsubscribe':{
      const spam=c.picker==='spam', sender=threads[0]?.participants[0]?.email
      const rows=[row(spam?'Mark Spam':'Unsubscribe',spam?'spam':'unsubscribe')]
      if(sender)rows.push(...(spam?[row('Mark Spam, and block '+sender,'block-sender'),row('Mark Spam, and block '+sender.split('@')[1],'block-domain')]:[row('Unsubscribe, and Mark Done all from '+sender,'archive'),row('Unsubscribe, and Trash all from '+sender,'trash')]))
      return rows
    }
    case 'links':{
      const rows:PickerRow[]=[]
      for(const m of threads[0]?.messages??[]) {
        for(const a of m.attachments)rows.push(row(a.filename,a.id))
        const doc=new DOMParser().parseFromString(m.bodyHtml??'','text/html')
        for(const a of doc.querySelectorAll('a[href]')){
          const url=a.getAttribute('href')??''
          if(/^https?:\/\//i.test(url)&&!rows.some(r=>r.id===url))rows.push({...row(a.textContent?.trim()||url,url),link:url})
        }
      }
      const result=filtered(rows,q)
      return result.length?result:[{id:'none',title:q?'No matching links or attachments':'No links or attachments',inert:true,footer:true}]
    }
    default:return []
  }
}
