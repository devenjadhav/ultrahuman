import {useEffect,useId,useRef,type ReactNode} from 'react'
export function Dialog({title,children,close,className=''}:{title:string;children:ReactNode;close:()=>void;className?:string}){
 const box=useRef<HTMLDivElement>(null),label=useId()
 useEffect(()=>{const previous=document.activeElement as HTMLElement;box.current?.focus();return ()=>previous?.focus()},[])
 return <div className="Settings-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
 <div ref={box} role="dialog" aria-modal="true" aria-labelledby={label} tabIndex={-1} className={'Dialog '+className} onKeyDown={e=>{
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
 if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();box.current?.querySelector<HTMLButtonElement>('.isPrimary:not(:disabled)')?.click()}
 if(e.key==='Tab'){const controls=Array.from(box.current!.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[contenteditable=true],[tabindex="0"]')).filter(el=>el.tabIndex>=0 && !el.closest('[hidden]'))
 const first=controls[0],last=controls.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===box.current)){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}
 }}>
 <div className="Dialog-content"><h1 id={label} className="Dialog-header">{title}</h1><button type="button" aria-label="Close" className="Dialog-close" onClick={close}>×</button>{children}</div></div></div>
}
export function Toggle({label,checked,onChange,title}:{label:string;checked:boolean;onChange:(value:boolean)=>void;title?:string}){
 return <button type="button" className="Footer-row" role="switch" aria-checked={checked} title={title} onClick={()=>onChange(!checked)}><span className="Footer-label">{label}</span><span aria-hidden="true" className={'SliderContainer switch'+(checked?' checked':'')}><span className="slider"/></span></button>
}
export function Actions({children}:{children:ReactNode}){return <div className="Dialog-action-container">{children}</div>}
