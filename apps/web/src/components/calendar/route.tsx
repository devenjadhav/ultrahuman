import {useContext,useEffect,useMemo} from 'react'
import {AccountContext,useAccounts,useRuntime} from '../../data/hooks'
import {href,navigate,useRoute} from '../../data/router'
import {CalendarController} from './controller'
import {browserZone,dayOf} from './dates'
import {FakeCalendarProvider} from './fake'
import {GoogleCalendarProvider} from './google'
import {SeeYourWeekPage} from './Page'
import type { CalendarProvider } from './types'
export function useCalendarRefresh(provider:CalendarProvider,account:string){
  const runtime=useRuntime()
  useEffect(()=>runtime.bus.subscribe(frame=>{
    const e=frame as {type:string;accountId?:string}
    if(e.type==='calendar.changed'&&e.accountId===account)provider.invalidate()
  }),[runtime,provider,account])
}
export function CalendarRoute({provider:provided}:{provider?:CalendarProvider}){
  const route=useRoute(),accounts=useAccounts(),active=useContext(AccountContext)
  const runtime=useRuntime()
  const index='accountIndex' in route?route.accountIndex:0
  const account=accounts.find(a=>a.id===active)??accounts[index]
  const provider=useMemo(()=>provided??(import.meta.env.VITE_ULTRAHUMAN_FAKE==='1'?new FakeCalendarProvider(dayOf(new Date(),browserZone),browserZone,account?.email):new GoogleCalendarProvider(account?.id??'',account?.email??'',runtime.api.base)),[provided,account?.id,account?.email,runtime])
  const controller=useMemo(()=>{
    const c=new CalendarController(browserZone,()=>new Date(),s=>{
      history.pushState({},'',href({kind:'calendar',accountIndex:index,parts:[s.view]})+'?date='+s.date)
      window.dispatchEvent(new Event('popstate'))
    })
    c.syncRoute(location.href)
    return c
  },[index])
  useEffect(()=>{
    const sync=()=>controller.syncRoute(location.href)
    window.addEventListener('popstate',sync)
    return ()=>window.removeEventListener('popstate',sync)
  },[controller])
  useCalendarRefresh(provider,account?.id??'')
  if(route.kind!=='calendar'||!account)return null
  return <SeeYourWeekPage key={account.id} controller={controller} provider={provider} onClose={()=>navigate({kind:'list',accountIndex:index,listId:'inbox'})}/>
}
