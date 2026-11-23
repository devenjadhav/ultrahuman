import { useRef } from 'react'
import { useStore } from 'zustand'
import type { ListId, Modifier, Thread } from '@ultrahuman/core'
import { useAccounts,useMailbox,useLabels,useCatalog,useList,useSelection,useKeyboardCursor,useDispatchModifier } from '../data/hooks'
import { preferences } from '../data/preferences'
import { navigate,closeThread,useRoute,parseRoute } from '../data/router'
import { emitIntent,type CommandArgument } from './intents'
import { savePreferences,commandPreferences } from './preferences'

const destinations: Record<string,ListId> = {
  GO_TO_INBOX:'inbox',GO_TO_OTHER:'other',GO_TO_ALL:'all',GO_TO_SENT:'sent',GO_TO_DONE:'done',GO_TO_DRAFTS:'drafts',
  GO_TO_REMINDERS:'reminders',GO_TO_MUTED:'label:MUTED',GO_TO_SPAM:'spam',GO_TO_TRASH:'trash',GO_TO_STARRED:'starred',GO_TO_SCHEDULED:'scheduled',
}
export function useCommandMailbox(listOverride?:ListId) {
  const box=useMailbox(),accountId=box.id,route=useRoute(),accounts=useAccounts()
  const accountIndex=accounts.findIndex(a=>a.id===accountId)
  const background=route.kind==='thread' && history.state?.background ? parseRoute(history.state.background) : route
  const listId=listOverride ?? (background.kind==='list'?background.listId:background.kind==='search'?`search:${background.q}`:'inbox')
  const list=useList(accountId,listId), selection=useSelection(listId),cursor=useKeyboardCursor(listId)
  const entities=useStore(box.store,s=>s.threads), labels=useLabels(accountId), {splits,snippets}=useCatalog(accountId)
  const theme=useStore(preferences,s=>s.theme)
  const dispatch=useDispatchModifier(), ticket=useRef<ReturnType<typeof dispatch>>()
  const id=route.kind==='thread'?route.threadId:list.ids[cursor.focus]
  const threadIds=route.kind!=='thread'&&selection.selected.size ? [...selection.selected] : id?[id]:[]
  const threads=threadIds.map(id=>entities[id]).filter((t):t is Thread=>!!t)
  function send(m:Modifier) {const result=dispatch(m); if(result.canUndo) ticket.current=result; return result}
  function go(listId:ListId,index=accountIndex) { navigate({kind:'list',accountIndex:index,listId}) }
  function perform(command:string,arg:CommandArgument={},region='list') {
    const intent=()=>emitIntent({type:'command',id:command,accountId,threadIds,region,argument:arg})
    const common={accountId,threadIds}
    const modify=(add:string[],remove:string[])=>send({type:'modifyLabels',...common,add,remove})
    const open=(tid?:string)=>{if(tid) navigate({kind:'thread',accountIndex,threadId:tid})}
    const allHave=(label:string)=>threads.every(t=>t.labelIds.includes(label))
    const value=arg.value??''
    const currentLabel=listId.startsWith('label:')?listId.slice(6):({inbox:'INBOX',starred:'STARRED',important:'IMPORTANT',spam:'SPAM',trash:'TRASH'} as Record<string,string>)[listId]
    if(command==='GO_TO_OTHER'&&!splits.length)return go('inbox')
    if(command==='GO_TO_INBOX'&&splits.length)return go('important')
    if(destinations[command]) return go(destinations[command]!)
    if(command.startsWith('label:')||command.startsWith('split:')) return go(command as ListId)
    if(command.endsWith('_SETTINGS') || command==='SETTINGS') return navigate({kind:'settings',parts:command==='SETTINGS'?[]:[command.toLowerCase().replaceAll('_','-')]})
    if(command.startsWith('FILTER_') || command==='FILTER') {
      const filter=command==='FILTER'?value:command.slice(7).toLowerCase().replace('_','-')
      const token=`is:${filter}`
      if(filter==='no-reply') return intent()
      const q=route.kind==='search'?route.q:''
      return navigate({kind:'search',accountIndex,q:q.split(/\s+/).includes(token)?q.replace(token,'').trim():[q,token].filter(Boolean).join(' ')})
    }
    switch(command) {
      case 'MARK_DONE': modify([],['INBOX']); break
      case 'MARK_NOT_DONE': modify(['INBOX'],[]); break
      case 'TRASH': send({type:allHave('TRASH')?'untrash':'trash',...common}); break
      case 'MARK_SPAM': if(value && value!=='spam') return intent(); allHave('SPAM')?modify(['INBOX'],['SPAM']):modify(['SPAM'],['INBOX']); break
      case 'MUTE': allHave('MUTED')?modify([],['MUTED']):modify(['MUTED'],['INBOX']); break
      case 'STAR': send({type:'star',...common,starred:!allHave('STARRED')});break
      case 'MARK_UNREAD': send({type:'markRead',...common,read:threads.some(t=>t.unreadCount>0)});break
      case 'SNOOZE': send({type:'snooze',...common,until:arg.at??null});break
      case 'REMIND_WITHOUT_ARCHIVING':send({type:'remind',...common,at:arg.at??null,onlyIfNoReply:arg.onlyIfNoReply??true});break
      case 'REMOVE_REMINDER':
        if(threads.some(t=>t.meta.snoozedUntil)) send({type:'snooze',...common,until:null})
        if(threads.some(t=>t.meta.reminder)) send({type:'remind',...common,at:null,onlyIfNoReply:false})
        break
      case 'NEW_SPLIT_INBOX':if(!arg.create && value)go(`split:${value}`);else intent();break
      case 'MOVE_TO_IMPORTANT':case 'MOVE_TO_OTHER':
        if(value==='conversation'){if(command==='MOVE_TO_IMPORTANT')modify(['IMPORTANT'],[]);else modify([],['IMPORTANT'])}
        else intent()
        break
      case 'OPEN':if(arg.link && /^https?:\/\//i.test(value))window.open(value,'_blank','noopener,noreferrer');else intent();break
      case 'LABEL': case 'MOVE': {
        if(!value) return
        const apply=(label:string)=>{
          if(command==='LABEL' && allHave(label)) modify([],[label])
          else if(command==='MOVE' && label==='TRASH') send({type:'trash',...common})
          else modify(label==='__done'?[]:[label],command==='MOVE'?[...new Set(['INBOX',currentLabel].filter((x):x is string=>!!x && x!==label))]:[])
          savePreferences({labelUsage:{...commandPreferences().labelUsage,[accountId+'/'+label]:Date.now()}})
        }
        if(arg.create){
          void send({type:'createLabel',accountId,name:value}).submitted.then(async job=>{
            if(!job) return
            // A job acknowledgement may precede creation of the provider label.
            const completed=await new Promise<boolean>(resolve=>{
              const settle=()=>{
                const status=box.state.queue[job]?.status
                if(status!=='done' && status!=='failed')return
                unsubscribe()
                resolve(status==='done')
              }
              const unsubscribe=box.store.subscribe(settle)
              settle()
            })
            if(!completed)return
            await box.labels()
            const label=box.state.labels.find(l=>l.name===value&&!l.id.startsWith('pending:'))
            if(label) apply(label.id)
            else box.error(new Error('Sorry! Failed to create label.'))
          }).catch(box.error)
        } else apply(value)
        break
      }
      case 'REMOVE_ALL_LABELS': modify([],labels.filter(l=>l.type==='user').map(l=>l.id));break
      case 'REMOVE_FROM_LABEL':case 'REMOVE_LABEL_NEXT':case 'REMOVE_LABEL_PREVIOUS': {
        if(!currentLabel) return intent()
        const adjacent=list.ids[list.ids.indexOf(id??'')+(command==='REMOVE_LABEL_PREVIOUS'?-1:1)]
        modify([],[currentLabel])
        if(route.kind==='thread' && command!=='REMOVE_FROM_LABEL') adjacent?open(adjacent):closeThread()
        break
      }
      case 'UNDO': if(ticket.current && Date.now()<=ticket.current.expires){void ticket.current.undo();ticket.current=undefined}break
      case 'UNSUBSCRIBE':{
        const msg=threads[0]?.messages?.at(-1)
        if(msg && value==='unsubscribe')send({type:'unsubscribe',accountId,threadId:msg.threadId,messageId:msg.id})
        else intent()
        break
      }
      case 'BACKTICK_AS_ESCAPE':return intent()
      case 'THREAD_OPEN': case 'MOVE_RIGHT':open(id);break
      case 'BACK':case 'GO_TO_THREAD_LIST':
        if(route.kind==='thread')closeThread()
        else if(selection.selected.size)selection.clear()
        else if(route.kind==='search')intent()
        break
      case 'SELECT_THREAD': if(id)selection.toggle(id); break
      case 'DESELECT_ALL':selection.clear();break
      case 'SELECT_ALL':case 'SELECT_ALL_FROM_HERE':
        if(command==='SELECT_ALL'&&selection.selected.size&&list.ids.every(id=>selection.selected.has(id)||list.departing.has(id))){selection.clear();break}
        box.patch(listId,{selected:new Set(list.ids.slice(command==='SELECT_ALL'?0:cursor.focus).filter(id=>!list.departing.has(id)))})
        break
      case 'NEXT_CONVERSATION':case 'PREVIOUS_CONVERSATION':
        open(list.ids[list.ids.indexOf(id??'')+(command==='NEXT_CONVERSATION'?1:-1)]);break
      case 'MOVE_UP':case 'MOVE_DOWN':case 'EXTEND_SELECTION_UP':case 'EXTEND_SELECTION_DOWN':
      case 'PAGE_UP':case 'PAGE_DOWN':case 'JUMP_TOP':case 'JUMP_BOTTOM':{
        if(region==='thread')return intent()
        const dir=command.endsWith('UP')?-1:1
        const target=command==='JUMP_TOP'?0:command==='JUMP_BOTTOM'?list.ids.length-1:cursor.focus+dir*(command.startsWith('PAGE_')?10:1)
        const next=Math.max(0,Math.min(target,list.ids.length-1))
        if(command.startsWith('EXTEND_') && list.ids[next]) selection.selectRange(list.ids[next]!)
        cursor.setFocus(next)
        if(dir>0) list.onRangeEnd(next)
        break
      }
      case 'NEXT_SPLIT':case 'PREVIOUS_SPLIT':{
        const tabs:ListId[]=['inbox',...splits.map(s=>`split:${s.id}` as const)]
        go(tabs[(tabs.indexOf(listId)+(command==='NEXT_SPLIT'?1:-1)+tabs.length)%tabs.length]!);break
      }
      case 'SWITCH_ACCOUNT_N':{
        const index=arg.key?Number(arg.key.slice(-1))-1:accounts.findIndex(a=>a.id===value)
        if(accounts[index]) go(preferences.getState().lastLists[accounts[index]!.id]??'inbox',index)
        break
      }
      case 'SEE_YOUR_WEEK':navigate({kind:'calendar',accountIndex,parts:['week']});break
      case 'COMPOSE':navigate({kind:'compose',draftId:crypto.randomUUID()});break
      case 'SEARCH':navigate({kind:'search',accountIndex,q:''});break
      case 'TOGGLE_THEME':case 'DEVELOPER_TOGGLE_THEME':case 'SET_THEME_LIGHT':case 'SET_THEME_DARK':case 'SET_THEME_SNOW':case 'SET_THEME_CARBON':
        preferences.setState({theme:/_(DARK|CARBON)$/.test(command)?'carbon':/_(LIGHT|SNOW)$/.test(command)?'snow':theme==='snow'?'carbon':'snow'});break
      case 'ENABLE_BACKTICK_AS_ESCAPE':case 'DISABLE_BACKTICK_AS_ESCAPE':savePreferences({backtick:command.startsWith('ENABLE')});break
      case 'ELECTRON_PRINT': window.print();break
      default:intent()
    }
  }
  return {accountId,accountIndex,route,listId,list,threads,threadIds,accounts,labels,splits,snippets,selection,cursor,theme,perform}
}
export type CommandMailbox=ReturnType<typeof useCommandMailbox>
