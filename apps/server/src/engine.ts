import {access,rename,rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import type {Account,Draft,MailProvider,Modifier,ProviderFactory,QueuedModifier,ServerEvent,SyncStatus,ThreadMeta} from './types.js';
import {Fault} from './types.js';
import {Store,type Job} from './store.js';
import {cachePath,transient} from './gmail.js';

interface Checkpoint {
  start:string; initial:boolean; page?:string; done:number; labelsAt:number; lastSyncedAt?:number;
}
function publicJob(job:Job):QueuedModifier{
  const {targets,next,...value}=job;return value;
}
export class Engine {
  private providers=new Map<string,MailProvider>();
  private lanes=new Map<string,Promise<unknown>>();
  private syncing=new Set<string>();
  private imports=new Map<string,Promise<void>>();
  private downloads=new Map<string,Promise<string>>();
  private due=new Map<string,number>();
  private failures=new Map<string,number>();
  private running=false;
  private timer?:NodeJS.Timeout;
  readonly status=new Map<string,SyncStatus>();
  constructor(readonly store:Store,readonly factory:ProviderFactory,readonly emit:(e:ServerEvent)=>void,readonly cache:string,readonly poll=30000){
    store.db.exec('CREATE TABLE IF NOT EXISTS rescan_stale(account TEXT,id TEXT,PRIMARY KEY(account,id))');
  }
  provider(id:string){
    let p=this.providers.get(id);
    if(!p){
      const account=this.store.get<Account>('accounts','',id);
      if(!account)throw new Fault(404,'Account not found');
      p=this.factory(account);this.providers.set(id,p);
    }
    return p;
  }
  private lane<T>(id:string,fn:()=>Promise<T>){
    const prev=this.lanes.get(id)??Promise.resolve();
    const next=prev.catch(()=>{}).then(fn).finally(()=>{if(this.lanes.get(id)===next)this.lanes.delete(id);});
    this.lanes.set(id,next);return next;
  }
  private report(a:string,status:SyncStatus){this.status.set(a,status);this.emit({type:'sync.status',accountId:a,status});}
  private changed(a:string,ids:string[]){if(ids.length)this.emit({type:'threads.changed',accountId:a,threadIds:ids});}
  private event(j:Job){this.changed(j.modifier.accountId,j.targets);this.emit({type:'modifier.status',id:j.id,status:j.status,error:j.lastError});}
  enqueue(m:Modifier){
    const previous=this.store.jobs(m.accountId).at(-1);
    const j=this.store.enqueue(m);
    if(previous&&this.store.job(previous.id)?.status==='done')this.emit({type:'modifier.status',id:previous.id,status:'done'});
    this.event(j);return {id:j.id};
  }
  cancel(id:string){
    const j=this.store.job(id);if(!j)throw new Fault(404,'Modifier not found');
    if(j.status!=='pending'||j.attempts)throw new Fault(409,'Modifier replay already started');
    this.store.finish(j,'Cancelled');this.event(j);return publicJob(j);
  }
  getJob(id:string){const j=this.store.job(id);if(!j)throw new Fault(404,'Modifier not found');return publicJob(j);}
  async replayOne(a:string){return this.lane(a,()=>this.replay(a));}
  private async replay(a:string){
    const j=this.store.jobs(a)[0];if(!j||j.next>Date.now())return false;
    const m=j.modifier;
    j.status='inflight';j.attempts++;this.store.write(j);this.emit({type:'modifier.status',id:j.id,status:j.status});
    try{
      const did=m.type==='saveDraft'?m.draft.id:'draftId'in m?m.draftId:undefined;
      const draft=did?this.store.get<Draft>('base_drafts',a,did):undefined;
      const source=m.type==='saveDraft'?m.draft:draft;
      const parentId=m.type==='unsubscribe'?m.messageId:source?.inReplyToMessageId;
      const parent=parentId?this.store.message(a,parentId):source?.threadId?this.store.messages(a,source.threadId).filter(m=>!m.isDraft).at(-1):undefined;
      const context={key:j.id,draft,parent,attachment:(mid:string,id:string)=>this.attachment(a,mid,id)};
      const p=this.provider(a);
      // Checkpoint each acknowledged target. A rejected later target can then roll back independently.
      if('threadIds'in m||'messageIds'in m){
        const ids='threadIds'in m?m.threadIds:m.messageIds;
        while(ids.length>1){
          const id=ids[0]!,one='threadIds'in m?{...m,threadIds:[id]}:{...m,messageIds:[id]};
          await p.replay(one,context);
          const tid='threadIds'in m?id:this.store.message(a,id)!.threadId;
          this.store.db.transaction(()=>{
            const accepted={...j,targets:[tid],modifier:one};
            this.store.finish(accepted);
            ids.shift();j.targets='threadIds'in m?[...ids]:[...new Set(ids.map(i=>this.store.message(a,i)!.threadId))];
            this.store.write(j);this.store.project(a,tid);
          })();
          this.changed(a,[tid]);
        }
      }
      const result=await p.replay(m,context);
      this.store.finish(j,undefined,result);
      if(result.label)this.emit({type:'labels.changed',accountId:a});
      if(m.type==='sendDraft'&&!m.sendAt)this.due.set(a,0);
    }catch(e){
      const status=e instanceof Fault?e.statusCode:503;
      if(transient(status)||status===401){
        j.status='pending';j.lastError='Provider unavailable ('+status+')';j.next=Date.now()+Math.min(300000,1000*2**Math.min(j.attempts,8))+Math.random()*500;this.store.write(j);
      }else this.store.db.transaction(()=>{
        this.store.finish(j,e instanceof Fault?e.message:'Provider rejected modifier');
        if(m.type==='sendDraft'&&!m.sendAt)this.store.put('kv',a,'sendFailed:'+m.draftId,true);
      })();
    }
    this.event(j);return true;
  }
  async syncPage(a:string){return this.lane(a,()=>this.sync(a));}
  private async sync(a:string){
    const p=this.provider(a),s=this.store;
    let cp=s.get<Checkpoint>('sync',a,'checkpoint');
    if(!cp){
      cp={start:await p.profile(),initial:true,done:0,labelsAt:0};
      s.db.transaction(()=>{
        s.db.prepare('INSERT OR IGNORE INTO rescan_stale SELECT DISTINCT account,thread_id FROM messages WHERE account=?').run(a);
        s.put('sync',a,'checkpoint',cp);
      })();
    }
    const phase=cp.initial?'initial':'incremental';
    this.report(a,{phase,progress:{done:cp.done},lastSyncedAt:cp.lastSyncedAt});
    if(Date.now()-cp.labelsAt>=300000||!cp.labelsAt){
      const labels=await p.labels();s.db.transaction(()=>{
        s.db.prepare('DELETE FROM labels WHERE account=?').run(a);
        for(const l of labels)s.put('labels',a,l.id,l);
        cp.labelsAt=Date.now();s.put('sync',a,'checkpoint',cp);
      })();this.emit({type:'labels.changed',accountId:a});
    }
    let page;
    try{page=cp.initial?await p.list(cp.page):await p.history(cp.start,cp.page);}
    catch(e){
      if(e instanceof Fault&&((e.statusCode===404&&!cp.initial)||(e.statusCode===400&&cp.page))){
        s.del('sync',a,'checkpoint');return true;
      }
      throw e;
    }
    const data=await p.threads(page.ids);
    const changed=[...page.ids];
    s.db.transaction(()=>{
      for(const id of page.ids){
        s.update(a,id,data.get(id)??[]);
        s.db.prepare('DELETE FROM rescan_stale WHERE account=? AND id=?').run(a,id);
      }
      cp.done+=page.ids.length;cp.page=page.next;
      if(!page.next){
        if(cp.initial){
          for(const id of s.db.prepare('SELECT id FROM rescan_stale WHERE account=?').pluck().all(a) as string[]){s.update(a,id,[]);changed.push(id);}
          s.db.prepare('DELETE FROM rescan_stale WHERE account=?').run(a);
          cp.initial=false;
        }else if('historyId' in page && typeof page.historyId==='string'){cp.start=page.historyId;cp.lastSyncedAt=Date.now();}
        cp.done=0;
      }
      s.put('sync',a,'checkpoint',cp);
    })();this.changed(a,changed);
    if(phase==='incremental'&&!page.next)this.report(a,{phase:'idle',lastSyncedAt:cp.lastSyncedAt});
    return !!page.next||phase==='initial';
  }
  open(a:string,id:string){
    return this.lane(a,async()=>{
      if(!this.store.full(a,id)&&!id.startsWith('draft:')){
        try{
          const remote=await this.provider(a).threads([id],true);
          this.store.update(a,id,remote.get(id)??[],true);
        }catch(e){if(!this.store.messages(a,id).length)throw e;}
      }
      const thread=this.store.db.transaction(()=>this.store.project(a,id,true))();
      if(!thread)throw new Fault(404,'Thread not found');return thread;
    });
  }
  mergeSearch(a:string,q:string){
    return this.lane(a,async()=>{
      const p=this.provider(a),page=await p.list(undefined,q);
      const data=await p.threads(page.ids);for(const [id,ms] of data)this.store.update(a,id,ms);
      return page.ids;
    });
  }
  attachment(a:string,mid:string,id:string){
    const path=cachePath(this.cache,a,mid,id);
    const active=this.downloads.get(path);if(active)return active;
    const task=(async()=>{
      try{await access(path);return path;}catch{}
      if(!this.store.message(a,mid)?.attachments.some(x=>x.id===id))throw new Fault(404,'Attachment not found');
      const tmp=path+'.'+randomUUID();
      try{await this.provider(a).download(mid,id,tmp);await rename(tmp,path);}finally{await rm(tmp,{force:true});}
      return path;
    })().finally(()=>this.downloads.delete(path));
    this.downloads.set(path,task);return task;
  }
  schedule(a:string,now=Date.now()){
    const s=this.store;
    // Materialized lists index the small working set of sleeping/scheduled threads.
    const snoozes=s.db.prepare("SELECT t.json FROM list_ids l JOIN threads t ON t.account=l.account AND t.id=l.thread_id WHERE l.account=? AND l.list='snoozed' AND json_extract(t.json,'$.meta.snoozedUntil')<=?").all(a,now) as {json:string}[];
    for(const row of snoozes){
      const id=JSON.parse(row.json).id as string;
      const jobs=s.db.transaction(()=>[s.enqueue({type:'snooze',accountId:a,threadIds:[id],until:null}),s.enqueue({type:'markRead',accountId:a,threadIds:[id],read:false})])();
      for(const j of jobs)this.event(j);
    }
    const reminders=s.db.prepare("SELECT id,json FROM thread_meta WHERE account=? AND json_extract(json,'$.reminder.at')<=? AND NOT EXISTS(SELECT 1 FROM kv WHERE account=thread_meta.account AND id='notified:'||thread_meta.id)").all(a,now) as {id:string;json:string}[];
    for(const {id} of reminders){
      const t=s.db.transaction(()=>s.project(a,id,true))(),last=t?.messages?.at(-1);
      if(!t||!last||!t.meta.reminder||t.meta.reminder.at>now)continue;
      s.put('kv',a,'notified:'+id,true);
      this.changed(a,[id]);this.emit({type:'notification',accountId:a,threadId:id,messageId:last.id,title:t.subject,body:t.snippet});
    }
    for(const d of s.all<Draft>('drafts',a))if(d.scheduledSendAt&&d.scheduledSendAt<=now){
      if(!s.get('kv',a,'sendFailed:'+d.id))this.enqueue({type:'sendDraft',accountId:a,draftId:d.id});
    }
  }
  importContacts(a:string){
    const active=this.imports.get(a);if(active)return active;
    const task=(async()=>{
      for await(const c of this.provider(a).contacts())this.store.contact(a,c.email,c);
      this.store.put('kv',a,'peopleAt',Date.now());
    })().finally(()=>this.imports.delete(a));
    this.imports.set(a,task);return task;
  }
  wake(a:string){this.due.set(a,0);if(this.running)this.tick();}
  private tick(){
    for(const {id:a} of this.store.all<Account>('accounts','')){
      if(this.syncing.has(a))continue;
      this.syncing.add(a);
      void (async()=>{
        this.schedule(a);
        await this.replayOne(a);
        if(Date.now()>=(this.due.get(a)??0)){
          const more=await this.syncPage(a);this.failures.delete(a);this.due.set(a,Date.now()+(more?0:this.poll));
          if(!more&&Date.now()-(this.store.get<number>('kv',a,'peopleAt')??0)>86400000){
            this.store.put('kv',a,'peopleAt',Date.now()-86400000+300000);
            void this.importContacts(a).catch(()=>{});
          }
        }
      })().catch(()=>{
        const failures=(this.failures.get(a)??0)+1;this.failures.set(a,failures);
        this.due.set(a,Date.now()+Math.min(300000,1000*2**Math.min(failures,8)));
        this.report(a,{phase:'error',error:'Sync failed. Retrying automatically.'});
      }).finally(()=>this.syncing.delete(a));
    }
  }
  start(){if(this.running)return;this.running=true;this.timer=setInterval(()=>this.tick(),1000);this.tick();}
  async stop(){this.running=false;clearInterval(this.timer);while(this.syncing.size)await new Promise(r=>setTimeout(r,20));await Promise.allSettled([...this.lanes.values(),...this.downloads.values(),...this.imports.values()]);}
}
