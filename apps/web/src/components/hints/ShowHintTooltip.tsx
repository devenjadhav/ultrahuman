import {useEffect,useState} from 'react'
import strings from './strings.json'
import {Key} from '../command-palette/Key'
import {commandPreferences,savePreferences} from '../../commands/preferences'
export type HintId=keyof typeof strings
const target=new EventTarget()
export function showHintTooltip(id:HintId,source:'mouse'|'keyboard'='mouse') {
  const prefs=commandPreferences()
  if(source==='mouse'&&prefs.hintsEnabled&&!prefs.dismissed.includes(id))target.dispatchEvent(new CustomEvent('show',{detail:id}))
}
export function dismissHint(id:HintId){
  savePreferences({dismissed:[...new Set([...commandPreferences().dismissed,id])]})
}
export function ShowHintTooltip({demo=false}:{demo?:boolean}){
  const [hint,setHint]=useState<HintId|null>(null)
  useEffect(()=>{
    const show=(event:Event)=>setHint((event as CustomEvent<HintId>).detail)
    if(!demo)target.addEventListener('show',show)
    return ()=>target.removeEventListener('show',show)
  },[demo])
  if(!hint||demo)return null
  return <aside role="status" className="ShowHintTooltip">{strings[hint].map((part,i)=>typeof part==='string'?part:part.map((k,j)=><Key key={i+'-'+j} label={k}/>))}<button aria-label="Dismiss hint" onClick={()=>{dismissHint(hint);setHint(null)}}>×</button></aside>
}
