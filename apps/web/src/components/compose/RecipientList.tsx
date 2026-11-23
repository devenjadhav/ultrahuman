import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { EmailAddress } from '@ultrahuman/core'
import { useContactsAutocomplete } from '../../data/hooks'
import { parseRecipients, validAddress, type Field } from './model'

function label(a:EmailAddress) { return a.name ? a.name+' <'+a.email+'>' : a.email }
type Props = {field:Field; values:EmailAddress[]; tabIndex:number; onChange:(items:EmailAddress[])=>void}
export function RecipientList({field,values,tabIndex,onChange}:Props) {
  const input=useRef<HTMLInputElement>(null)
  const [text,setText]=useState(''),[open,setOpen]=useState(false),[rank,setRank]=useState(0)
  const [selected,select]=useState<number[]>([]),[editing,edit]=useState<number|null>(null)
  const title={to:'To',cc:'Cc',bcc:'Bcc'}[field]
  const contacts=useContactsAutocomplete(text).filter(a=>[a.name,a.email].some(s=>s?.toLowerCase().includes(text.trim().toLowerCase())) && !values.some(existing=>existing.email===a.email)).slice(0,5)
  const showing=open && !!text.trim() && contacts.length>0
  const active=Math.min(rank,contacts.length-1)
  function commit(items=parseRecipients(text)) {
    if(!text.trim() && editing===null && !items.length) return
    const next=[...values]
    next.splice(editing ?? next.length,editing===null?0:1,...items)
    onChange(next); setText(''); setOpen(false); select([]); edit(null)
  }
  function start(i:number) {
    edit(i); setText(label(values[i]!)); select([]); input.current?.focus()
  }
  function remove(indices:number[]) {onChange(values.filter((_,i)=>!indices.includes(i))); select([])}
  const rect=input.current?.getBoundingClientRect()
  return <div className={'RecipientList'+(values.length?'':' List-empty')} onClick={()=>input.current?.focus()}>
    <label className="RecipientList-label" onMouseDown={e=>{e.preventDefault();input.current?.focus()}}>{title}</label>
    {values.map((a,i)=>editing!==i && <span key={i} title={label(a)} className={'Recipient'+(validAddress(a)?'':' isInvalid')+(selected.includes(i)?' isSelected':'')+(i===values.length-1?' hideSeparator':'')}
      onMouseDown={e=>e.preventDefault()} onClick={e=>select(e.shiftKey ? [...new Set([...selected,i])] : [i])} onDoubleClick={()=>start(i)}>
      {a.name || a.email}<button tabIndex={-1} aria-label={'Remove '+a.email} className="tail" onClick={e=>{e.stopPropagation();remove([i])}}><span className="cross">×</span><span className="separator">•</span></button></span>)}
    <span className={'RecipientList-input RecipientList-input-'+field}><input ref={input} aria-label={title} role="combobox" aria-expanded={!!showing} aria-autocomplete="list" tabIndex={tabIndex} data-field={field}
      style={{width:Math.max(26,Math.min(400,text.length*8+26))}} value={text} onChange={e=>{setText(e.target.value);setOpen(true);setRank(0);select([])}}
      onBlur={()=>{commit();setOpen(false);select([])}} onFocus={()=>setOpen(true)}
      onPaste={e=>{const content=e.clipboardData.getData('text/plain');if(!content) return
        e.preventDefault()
        const pieces=parseRecipients(text.slice(0,e.currentTarget.selectionStart ?? 0)+content+text.slice(e.currentTarget.selectionEnd ?? text.length))
        const tail=pieces.at(-1)
        const remainder=tail && !validAddress(tail) && !/[,;\n]\s*$/.test(content) ? label(pieces.pop()!) : ''
        commit(pieces);setText(remainder);setOpen(!!remainder)}}
      onCopy={e=>{if(selected.length){e.preventDefault();e.clipboardData.setData('text/plain',selected.map(i=>label(values[i]!)).join(', '))}}}
      onCut={e=>{if(selected.length){e.preventDefault();e.clipboardData.setData('text/plain',selected.map(i=>label(values[i]!)).join(', '));remove(selected)}}}
      onKeyDown={e=>{
        if(e.nativeEvent.isComposing) return
        if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){commit();return}
        if((e.metaKey||e.ctrlKey)&&e.key==='a'&&!text){e.preventDefault();select(values.map((_,i)=>i));return}
        if(e.metaKey||e.ctrlKey)return
        if(showing && ['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setRank((active+(e.key==='ArrowDown'?1:-1)+contacts.length)%contacts.length);return}
        if(e.key==='Escape'&&(showing || text)){e.stopPropagation();e.preventDefault();if(showing)setOpen(false);else commit();return}
        if(!text && ['ArrowLeft','ArrowRight'].includes(e.key) && values.length){e.preventDefault();const i=Math.min(values.length-1,Math.max(0,(selected.at(-1) ?? values.length)+(e.key==='ArrowLeft'?-1:1)));select(e.shiftKey?[...new Set([...selected,i])]:[i]);return}
        if(!text && ['Backspace','Delete'].includes(e.key)){e.preventDefault();remove(selected.length?selected:[values.length-1]);return}
        if(!text && selected.length===1 && e.key==='Enter'){e.preventDefault();start(selected[0]!);return}
        if(e.key==='Enter' || (e.key==='Tab' && showing) || (',;'.includes(e.key) && text.includes('@'))){e.preventDefault();commit(showing?[contacts[active]!]:undefined)}
      }}/></span>
    {showing && rect && createPortal(<div className="ContactSelectorList" role="listbox" style={{position:'fixed',left:Math.max(4,Math.min(rect.left-10,window.innerWidth-392)),top:rect.bottom+2}}>
      <div className="ContactSelectorScrollBar-content">{contacts.map((c,i)=><div className={'ContactSelectorItem'+(active===i?' isSelected':'')} role="option" aria-selected={i===active} key={c.id}
        onMouseDown={e=>e.preventDefault()} onMouseEnter={()=>setRank(i)} onClick={e=>{e.stopPropagation();commit([c]);input.current?.focus()}}>
        <span className="ContactSelectorItem-avatar"><span className="Avatar">{(c.name||c.email)[0]}</span></span><span className="ContactSelectorItem-name">{c.name}</span><span className="ContactSelectorItem-email">{c.email}</span></div>)}</div></div>,input.current!.closest('[data-origin-theme]') ?? document.body)}
  </div>
}

