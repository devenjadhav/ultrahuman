import {useState,useEffect,useLayoutEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {useStore} from 'zustand'
import type {ListId} from '@ultrahuman/core'
import {AccountContext,DataContext,useAccounts,useThread} from '../../../data/hooks'
import {preferences} from '../../../data/preferences'
import {fakeServer} from '../../../data/dev/fakeServer'
import {ListView,ListDialog} from '../ListView'
import {listTitle} from '../model'
import {Avatar} from '../Avatar'
import '../_tokens.dev.css'
import './preview.css'
const runtime = fakeServer()
function Detail({id,accountId,back}:{id:string;accountId:string;back:()=>void}) {
  const t=useThread(accountId,id)
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')back()};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)},[back])
  return <article className="Preview-detail"><button onClick={back}>Back to list</button><h2>{t?.subject}</h2>{t?.messages?.map(m=><section key={m.id}><strong>{m.from.name??m.from.email}</strong><p>{m.bodyText??m.snippet}</p></section>)}</article>
}
function Preview() {
  const account=useAccounts()[0], theme=useStore(preferences,s=>s.theme)
  const [list,setList]=useState<ListId>('inbox'),[thread,setThread]=useState(''),[dialog,setDialog]=useState<'folders'|'search'|'compose'|null>(null),[query,setQuery]=useState('')
  useEffect(()=>runtime.start(false),[])
  useLayoutEffect(()=>{
    const mode=theme==='carbon'?'dark':'light'
    document.body.className='Theme-'+theme+' Theme-'+mode+' Theme-legacy-origin Provider-google'
    document.body.dataset.originTheme='superhuman'
    document.body.dataset.originMode=mode
  },[theme])
  function go(id:ListId) {setList(id);setThread('');setDialog(null)}
  if(!account)return <p>Loading conversations</p>
  return <AccountContext.Provider value={account.id}>
    {thread?<Detail id={thread} accountId={account.id} back={()=>setThread('')}/>:
    <ListView accountId={account.id} listId={list} backdropUrl={new URL('./inbox-zero.jpg',import.meta.url).href} localKeys={!dialog} onOpenThread={setThread} onListChange={go} onFolders={()=>setDialog('folders')} onCompose={()=>setDialog('compose')} onSearch={()=>setDialog('search')}/>}
    {dialog && <ListDialog title={dialog==='folders'?'Folders':dialog==='compose'?'Compose':'Search'} close={()=>setDialog(null)}>
      {dialog==='folders' && <><div className="Preview-account"><Avatar name={account.displayName} email={account.email}/>{account.email}</div>
        {(['inbox','starred','snoozed','done','drafts','sent','scheduled','reminders','spam','trash','all','search:planning','split:Empty'] as const).map(id=><button key={id} onClick={()=>go(id)}>{listTitle(id)}</button>)}
        <button onClick={()=>preferences.setState({theme:theme==='snow'?'carbon':'snow'})}>{theme==='snow'?'Dark':'Light'} theme</button>
      </>}
      {dialog==='search' && <form onSubmit={e=>{e.preventDefault();go(`search:${query}`)}}><input autoFocus aria-label="Search mail" value={query} onChange={e=>setQuery(e.target.value)}/><button>Search</button></form>}
      {dialog==='compose' && <p>The compose editor opens here in the integrated app.</p>}
    </ListDialog>}
  </AccountContext.Provider>
}
createRoot(document.getElementById('preview')!).render(<DataContext.Provider value={runtime}><Preview/></DataContext.Provider>)
