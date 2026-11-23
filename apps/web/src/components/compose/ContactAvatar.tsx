import { useState } from 'react'
import type { Contact } from '@ultrahuman/core'
const colors = [
  '#C4BBD3',
  '#E4CDE0',
  '#EFCBE9',
  '#B2CAE5',
  '#AED8EA',
  '#CFDFE1',
  '#AEC8CB',
  '#B4E3CC',
  '#D1D6B7',
  '#D8BABA',
  '#EDBCB5',
  '#F5D2AA',
]
export function ContactAvatar({ contact }: { contact: Contact }) {
  const [failed, setFailed] = useState('')
  const name = contact.name || contact.email
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  return (
    <span
      className="Avatar Avatar-small"
      style={{
        background: colors[Math.abs(hash) % colors.length],
        color: '#242428',
      }}
    >
      {contact.avatarUrl && failed !== contact.avatarUrl ? (
        <img
          width={20}
          height={20}
          alt=""
          src={contact.avatarUrl}
          onError={() => setFailed(contact.avatarUrl!)}
        />
      ) : (
        name[0]?.toUpperCase()
      )}
    </span>
  )
}
export function Highlight({ value, query }: { value: string; query: string }) {
  const at = value.toLowerCase().indexOf(query.trim().toLowerCase())
  if (at < 0) return <>{value}</>
  const end = at + query.trim().length
  return (
    <>
      {value.slice(0, at)}
      <span className="ContactSelectorItem-highlighted">
        {value.slice(at, end)}
      </span>
      {value.slice(end)}
    </>
  )
}
