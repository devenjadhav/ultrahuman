import type { AppCommand,CommandContext } from './catalog'
import type { Platform } from '@ultrahuman/core/shortcuts'
import { commandPreferences } from './preferences'
/** Resolve state-dependent titles before scoring so aliases and highlight ranges agree. */
export function present(c:AppCommand,ctx:CommandContext,platform:Platform,q:string):AppCommand|null {
  const {id}=c,ts=ctx.threads, contact=ts[0]?.participants[0]?.email
  if(c.scopes.includes('electron')&&id!=='ELECTRON_PRINT')return null
  if(c.scopes.includes('global')&&ctx.region==='calendar-create')return null
  if(['TELEMETRY_LOCATION','COMMAND_PALETTE','GO_MENU','SHIFT_CALENDAR_DATE','DOMAIN_DOMAIN'].includes(id))return null
  if(c.title.includes('{email}')||c.title.includes('{domain}'))return contact?{...c,title:c.title.replace('{email}',contact).replace('{domain}',contact.split('@')[1]??contact)}:null
  if(id.startsWith('SET_THEME_MATCH_') && !id.endsWith(platform==='mac'?'MACOS':platform==='windows'?'WINDOWS':'OPERATING_SYSTEM'))return null
  if(['SET_THEME_SNOW','SET_THEME_CARBON'].includes(id))return null
  if(id.startsWith('DOWNLOAD_SUPERHUMAN_MAIL_FOR_')&&!id.endsWith(platform==='mac'?'MACOS':'WINDOWS'))return null
  if(id.endsWith('_BACKTICK_AS_ESCAPE') && id.startsWith(commandPreferences().backtick?'ENABLE':'DISABLE'))return null
  if((id.startsWith('label:')||id.startsWith('GO_TO_'))&&ctx.selectionCount>0&&!q.trim())return null
  const every=(label:string)=>ts.length>0&&ts.every(t=>t.labelIds.includes(label))
  switch(id) {
    case 'STAR':return {...c,title:ctx.microsoft?(every('STARRED')?'Unflag':'Flag'):every('STARRED')?'Unstar':'Star'}
    case 'MARK_UNREAD':return {...c,title:ts.some(t=>t.unreadCount)?'Mark Read':'Mark Unread'}
    case 'MUTE':return {...c,title:every('MUTED')?'Unmute':'Mute'}
    case 'TRASH':return {...c,title:every('TRASH')?'Remove from Trash':ctx.microsoft?'Delete':'Trash'}
    case 'MARK_SPAM':return {...c,title:every('SPAM')?'Mark not Spam':ctx.microsoft?'Mark as Junk Email':'Mark Spam'}
    case 'REMOVE_REMINDER':return {...c,title:ts.length>1?'Remove Reminders':'Remove Reminder'}
    case 'SEND':return ctx.sendAndDone?null:c
    case 'SEND_AND_MARK_DONE':return ctx.sendAndDone?{...c,keys:['mod+enter','mod+shift+enter'],defaultScore:101}:c
    default:return c
  }
}
