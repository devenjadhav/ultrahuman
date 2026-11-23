import { useState } from 'react'

const palette = {
  thistle:'#C4BBD3', orchid:'#E4CDE0', bubblegum:'#EFCBE9', sea:'#B2CAE5',
  water:'#AED8EA', shell:'#CFDFE1', woods:'#AEC8CB', grass:'#B4E3CC',
  leaf:'#D1D6B7', wine:'#D8BABA', blush:'#EDBCB5', honey:'#F5D2AA',
}
export function avatarColor(key: string) {
  let sum = 0
  for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i)
  const names = Object.keys(palette) as (keyof typeof palette)[]
  let name = names[sum % names.length]!
  try {
    const override = localStorage.getItem(key + ':accountColor') as keyof typeof palette
    if (names.includes(override)) name = override
  } catch {}
  return palette[name]
}
export const avatarInitial = (name: string, email: string) => (name || email).charAt(0).toUpperCase()
export interface AvatarProps {
  email: string; name?: string; avatarUrl?: string; small?: boolean; isSquare?: boolean; isComment?: boolean
  showStatusBadge?: boolean; memberSince?: string; crmBadgeType?: 'salesforce'|'hubspot'|'pipedrive'
  crmProfileLink?: string; responseStatus?: string
  fallback?: { alwaysRender?: boolean; customSvgStyling?: React.CSSProperties; initial?: {backgroundColor?:string; width:number; fontSize:number; fontOffsetY:string; textColor?:string} }
}
export function Avatar(p: AvatarProps) {
  const [loaded,setLoaded] = useState('')
  const initial = p.fallback?.initial
  const size = initial?.width ?? (p.small ? 20 : 56)
  const badge = p.crmBadgeType || (p.memberSince || p.showStatusBadge ? '✉' : '')
  const status: Record<string,string> = {accepted:'✓',confirmed:'✓', tentative:'?', declined:'×',canceled:'×'}
  return <span className="PeopleAvatar" style={{width:size,height:size}}>
    <svg aria-hidden="true" viewBox={initial ? `0 0 ${size} ${size}` : '0 0 56 56'} style={{borderRadius:p.isSquare ? (p.isComment ? 2 : 4) : '50%',...p.fallback?.customSvgStyling}}>
      <rect width="100%" height="100%" fill={initial ? initial.backgroundColor ?? avatarColor(p.name || p.email) : 'var(--origin-color-background-base-default)'}/>
      {initial ? <text x="50%" y="50%" textAnchor="middle" dy={initial.fontOffsetY} fontSize={initial.fontSize} fill={initial.textColor ?? '#000'}>{avatarInitial(p.name || '',p.email)}</text>
        : <g fill="var(--origin-color-icon-base-subdued)"><circle cx="28" cy="16.5" r="8.5"/><ellipse cx="28" cy="48.5" rx="21.5" ry="18.5"/></g>}
    </svg>
    {p.avatarUrl && !p.fallback?.alwaysRender && <img key={p.avatarUrl} alt="" src={p.avatarUrl} style={{opacity:Number(loaded===p.avatarUrl),borderRadius:p.isSquare ? 4 : '50%'}} onLoad={()=>setLoaded(p.avatarUrl!)} onError={()=>setLoaded('')}/>}
    {badge && <small title={p.memberSince ? 'Superhuman Mail member since '+new Date(p.memberSince).toLocaleDateString('en',{month:'long',year:'numeric'})+' 🎉' : badge}>{badge}</small>}
    {status[p.responseStatus?.toLowerCase() ?? ''] && <sup>{status[p.responseStatus!.toLowerCase()]}</sup>}
  </span>
}
