import type {Modifier,QueuedModifier,ServerEvent,Thread} from '@ultrahuman/core'
import {endpoints} from './api/endpoints'
import type {Mailbox} from './store'
import {apply} from './local-rules'
type Status=Extract<ServerEvent,{type:'modifier.status'}>
function inverses(m:Modifier,threads:Record<string,Thread>):Modifier[]{
 if(!('threadIds'in m))return []
 return m.threadIds.flatMap((id):Modifier[]=>{const t=threads[id];if(!t)return []
 const base={accountId:m.accountId,threadIds:[id]}
 if(m.type==='snooze')return [{...base,type:'snooze',until:t.meta.snoozedUntil??null},...(!t.isInInbox?[{...base,type:'modifyLabels' as const,add:[],remove:['INBOX']}]:[])]
 if(m.type==='remind')return [{...base,type:'remind',at:t.meta.reminder?.at??null,onlyIfNoReply:t.meta.reminder?.onlyIfNoReply??false}]
 const next=apply(t,m);if(!next)return []
 if(m.type==='markRead'&&t.messages)return t.messages.filter(x=>x.isUnread===m.read).map(x=>({type:'modifyMessageLabels',accountId:m.accountId,messageIds:[x.id],add:x.isUnread?['UNREAD']:[],remove:x.isUnread?[]:['UNREAD']}))
 return [{...base,type:'modifyLabels',add:t.labelIds.filter(x=>!next.labelIds.includes(x)),remove:next.labelIds.filter(x=>!t.labelIds.includes(x))}]
 })}
export class Modifiers{
 private pending=new Map<string,{box:Mailbox;finish:(ok:boolean)=>void}>()
 private early=new Map<string,Status>()
 constructor(private mailbox:(id:string)=>Mailbox){}
 status=(e:Status)=>{const p=this.pending.get(e.id);if(!p){if(this.early.size>=256)this.early.delete(this.early.keys().next().value!);this.early.set(e.id,e);return}
 const item=p.box.state.queue[e.id]!;p.box.store.setState({queue:{...p.box.state.queue,[e.id]:{...item,status:e.status,lastError:e.error}}})
 if(e.status==='done'||e.status==='failed'){p.finish(e.status==='done');this.pending.delete(e.id);if(e.status==='failed')p.box.error(e.error??'Modifier failed')}}
 recover(){for(const [id,{box}] of this.pending)void box.api.get<QueuedModifier>(endpoints.status(id)).then(q=>this.status({type:'modifier.status',id,status:q.status,error:q.lastError})).catch(box.error)}
 dispatchModifier=(modifier:Modifier)=>{
 const box=this.mailbox(modifier.accountId),inverse=inverses(modifier,box.state.threads),finish=box.begin(modifier),expires=Date.now()+8000
 let undone=false,failed=false
 const submitted=box.api.post<{id:string}>(endpoints.modifiers(box.id),modifier).then(({id})=>{
 box.store.setState({queue:{...box.state.queue,[id]:{id,modifier,createdAt:Date.now(),attempts:0,status:'pending'}}})
 this.pending.set(id,{box,finish:(ok)=>{failed=!ok;finish(ok)}});const early=this.early.get(id);if(early){this.early.delete(id);this.status(early)}return id
 }).catch(e=>{failed=true;finish(false);box.error(e);return undefined})
 return {submitted,expires,undo:async()=>{if(undone||Date.now()>expires||!inverse.length)return false;undone=true;if(!await submitted||failed)return false
 for(const m of inverse)await this.dispatchModifier(m).submitted
 return true}}
 }}
