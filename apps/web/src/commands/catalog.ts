import shortcuts from './shortcut-map.json'
import defaults from './defaults.json'
import type { Thread } from '@ultrahuman/core'
import type { Platform } from '@ultrahuman/core/shortcuts'
import type { CommandArgument } from './intents'
import type { HelpFlags } from '../components/shortcuts-help/groups'

export interface CommandContext extends HelpFlags {
  region: string
  threads: Thread[]
  selectionCount: number
  theme: string
  perform(id: string, argument?: CommandArgument): void
}
export interface AppCommand {
  id: string
  title: string
  section: string
  scopes: string[]
  keys: string[]
  aliases?: string[]
  defaultScore?: number
  operativeWord?: string
  scale?: number
  follow?: string[]
  multiple?: boolean
  picker?: string
  when?(context: CommandContext): boolean
  run(context: CommandContext, argument?: CommandArgument): void
}
const shared = new Set(('COMPOSE POP_OUT_COMPOSE ASK_AI SHORTCUTS_HELP SEARCH CALENDAR_DAY SEE_YOUR_WEEK INSTANT_EVENT VIEW_RAW_EMAIL_DATA BACK PAGE_UP PAGE_DOWN REPLY_ALL REPLY FORWARD MARK_DONE MARK_NOT_DONE REMOVE_FROM_LABEL REMOVE_LABEL_NEXT REMOVE_LABEL_PREVIOUS REMOVE_ALL_LABELS MARK_SPAM TRASH STAR MARK_UNREAD MUTE TOGGLE_SUMMARY UNSUBSCRIBE SNOOZE LABEL MOVE OPEN COPY_MESSAGE_OR_CONVERSATION INSTANT_INTRO').split(' '))
const multiple = new Set('MARK_DONE MARK_NOT_DONE REMOVE_FROM_LABEL REMOVE_ALL_LABELS MARK_SPAM TRASH STAR MARK_UNREAD MUTE SNOOZE LABEL MOVE REMOVE_REMINDER DESELECT_ALL'.split(' '))
const needsThread = new Set([...multiple, ...'THREAD_OPEN OPEN FORWARD REPLY REPLY_ALL UNSUBSCRIBE SHARE_CONVERSATION TOGGLE_SUMMARY'.split(' ')])
needsThread.delete('DESELECT_ALL')
const pickers: Record<string,string> = {
  SNOOZE:'time', REMIND_ME_DRAFT:'time', REMINDER:'time', SEND_LATER:'time', LABEL:'label', MOVE:'label',
  JUMP_TO_DATE:'time', SWITCH_ACCOUNT_N:'account', MEET_WITH:'contact', ADD_TO_SPLIT_INBOX:'split',
  USE_SNIPPETS:'snippet', FILTER:'filter', OPEN:'links', UNSUBSCRIBE:'unsubscribe', MARK_SPAM:'spam',
}
const aliases: Record<string,string[]> = {
  SNOOZE:['Snooze','Boomerang','Add Reminder'], REMIND_ME_DRAFT:['Add Reminder','Snooze','Boomerang'],
  SEND:['Ship It'], SEND_AND_MARK_DONE:['Send and Mark Done','Send + Mark Done'], SEND_LATER:['Schedule','Delayed Send','Delay Send','Smart Send'],
  MARK_DONE:['Archive'], ATTACH:['Add Attachment'], INSERT_IMAGE:['Attach Image'], USE_SNIPPETS:['Insert Snippet','Use Template','Insert Template','Insert Canned Response'],
  WRITE_WITH_AI:['Superhuman AI'], INSTANT_INTRO:['To BCC','Instant Introduction','Move sender to BCC'], POP_OUT_DRAFT:['Pop-out','Popout','Pop In Draft'],
  CHANGE_CC:['Add CC'],CHANGE_BCC:['Add BCC'],CHANGE_FROM:['Change Aliases'],CHANGE_SUBJECT:['Edit Subject'], COMPOSE_COMMENT:['Team Comment'],
}
const sections: Record<string,string> = {list:'Navigation',thread:'Conversations',compose:'Compose',electron:'Windows',global:'Actions'}
function applicable(id:string, c:CommandContext) {
  if (needsThread.has(id) && !c.threads.length) return false
  if (['SNOOZE','LABEL','MOVE','OPEN'].includes(id) && c.threads.length && c.threads.every(t=>t.hasDrafts && t.messageCount === 1)) return false
  if (id.startsWith('DEVELOPER_') || id.startsWith('DEBUG_')) return !!c.developer
  if (id === 'ASK_AI' || id === 'INSTANT_EVENT' || id === 'TOGGLE_SUMMARY') return !!c.ai
  if (id === 'SHORTCUTS_HELP') return true
  if (['COMPOSE_COMMENT','SHARE_CONVERSATION','DELETE_COMMENT','ADD_REACTION','TOGGLE_SHARE_DRAFT'].includes(id)) return !!c.team
  if (id === 'OPEN_OUTLOOK') return !!c.microsoft
  if (c.microsoft && ['MUTE','FILTER_STARRED','FILTER_IMPORTANT','FILTER_NO_REPLY','GO_TO_MUTED','GO_TO_STARRED'].includes(id)) return false
  if (id === 'REMOVE_REMINDER') return c.threads.some(t=>t.meta.reminder || t.meta.snoozedUntil)
  if (id === 'SET_THEME_LIGHT') return c.theme !== 'snow'
  if (id === 'SET_THEME_DARK') return c.theme !== 'carbon'
  return true
}
export const commandId = (s:string) => s.toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,'')
function entry(id:string,title:string,scope:string,keys:string[]):AppCommand {
  const scopes = shared.has(id) || id.startsWith('GO_TO_') && id !== 'GO_TO_THREAD_LIST' ? ['list','thread'] : [scope]
  if (['SHARE_AVAILABILITY','INSTANT_INTRO','COMPOSE_COMMENT'].includes(id) || id.startsWith('CHANGE_')) scopes.push('compose')
  return {id,title,section:sections[scope] ?? scope,scopes,keys,aliases:aliases[id],picker:pickers[id],
    multiple:multiple.has(id),when:c=>applicable(id,c),run:(c,arg)=>c.perform(id,arg)}
}
const base = shortcuts.map(({id,title,scope,keys})=>entry(id,title,scope,keys))
function lookup(id:string) { return base.find(c=>c.id===id)! }
for (const [id,title] of Object.entries({SNOOZE:'Remind Me',REMIND_ME_DRAFT:'Remind Me',FILTER:'Filter Conversations'})) lookup(id).title=title
lookup('UNDO').scopes=['list','thread']
lookup('SHORTCUTS_HELP').follow=['HELP_CENTER']
lookup('SNOOZE').defaultScore=10
lookup('REMIND_ME_DRAFT').defaultScore=98
lookup('SEND_LATER').defaultScore=99
lookup('SEND').defaultScore=100
lookup('SEND_AND_MARK_DONE').defaultScore=92
lookup('DESELECT_ALL').keys=['mod+alt+a']
lookup('THREAD_JUMP_TOP').keys.push('g g')
lookup('THREAD_JUMP_BOTTOM').keys.push('shift+g')
lookup('SHARE_AVAILABILITY').scopes.push('calendar')
lookup('CALENDAR_PREV_DAY').scopes=['list','thread','calendar']
lookup('CALENDAR_NEXT_DAY').scopes=['list','thread','calendar']
lookup('GO_MENU').scopes=['list','thread']
for (const row of defaults) {
  if(row.title === 'Set Theme: Match …') continue
  let c = base.find(c=>c.title.toLowerCase()===row.title.toLowerCase())
  if (!c) { c=entry(commandId(row.title),row.title,'global',[]); base.push(c) }
  Object.assign(c,{aliases:[...new Set([...(c.aliases??[]),...row.aliases])],defaultScore:row.defaultScore,scale:row.scale})
}
function extra(scope:string,rows:Record<string,string[]>) {
  for(const [title,keys] of Object.entries(rows)) base.push(entry(commandId(title),title,scope,keys))
}
extra('thread',{'Next Conversation':['j'],'Previous Conversation':['k'],'Focus Left':['left'],'Focus Right':['right']})
extra('compose',{'Include Original Attachments':[],'Give Feedback on Auto Draft':[],'Set Sensitivity Label':[],'Remove External Recipients':[],'Remove Internal Recipients':[]})
extra('search',{'Accept Search Suggestion':['tab','right'],'Submit Search':['enter'],'Semantic Search':['shift+enter'],'Previous Search Suggestion':['up'],'Next Search Suggestion':['down'],'Close Search':['esc']})
extra('global',{'Remind Without Archiving':[], 'Remove Reminder':[], 'Add to Split Inbox':[],'Split Inbox Settings':[],'New Split Inbox':[],'Go to Scheduled':[],'New Split: Google Docs':[],'VIP Split Senders':[], 'News Split Senders':[], 'Open Gmail':[],'Open Google Docs':[],'Open Google Drive':[],'Open Google Sheets':[],'Open Google Calendar':[],'Open Google Contacts':[],'Open Google Slides':[],'Open Google Meet':[],'Toggle Theme':[],'Telemetry Location':['mod+l']})
lookup('REMIND_WITHOUT_ARCHIVING').picker='time'
lookup('REMOVE_REMINDER').defaultScore=6.5
lookup('ADD_TO_SPLIT_INBOX').picker='split'
for(const title of ['Copy Recipients','Copy Attachments','Copy Subject','Copy Message to new Draft','Report Phishing','Show Images','Move to Important','Move to Other','Save as PDF','RSVP: Yes','RSVP: Maybe','RSVP: No']) {
  if(!base.some(c=>c.title===title)) extra('thread',{[title]:[]})
}
export const catalog: readonly AppCommand[] = base

export function keysFor(c:AppCommand, platform:Platform,region:string, ai=false,backtick=false):string[] {
  const mac=platform==='mac'
  let keys=c.keys
  if(c.id==='SHORTCUTS_HELP' && ai || c.id==='GO_MENU' || c.id==='ADD_REACTION') return []
  if(c.id==='ASK_AI' && region==='compose') keys=['mod+shift+/']
  if(c.id==='REPLY_ALL' && region==='list') keys=['a']
  if(c.id==='COMPOSE_COMMENT' && region==='compose') keys=keys.filter(k=>k!=='m')
  if(c.id==='ADD_ACCOUNT'||c.id==='COPY_PRIVATE_CURRENT_LOCATION_LINK'||c.id==='CYCLE_RIGHT_PANE_GLOBAL') keys=[keys[mac?0:1]!]
  if(['CALENDAR_PREV_DAY','CALENDAR_NEXT_DAY','COMPOSE_SHIFT_DATE'].includes(c.id)) keys=keys.filter(k=>mac?!k.startsWith('alt+'):!k.startsWith('mod+'))
  if(c.id==='BACKTICK_AS_ESCAPE'&&!backtick) keys=keys.filter(k=>k!=='`')
  if(c.id==='CALENDAR_TODAY'&&region==='calendar') keys=['mod+shift+0']
  if(keys.some(k=>k==='escape'||k==='esc')) keys=[...keys,...(mac?['ctrl+[']:[]),...(backtick?['`']:[])]
  return [...new Set(keys.map(k=>k.replace('ctralt',mac || c.id==='SWITCH_ACCOUNT_N' && /CrOS/.test(navigator.userAgent)?'ctrl':'alt').replace('plus','+')))]
}
