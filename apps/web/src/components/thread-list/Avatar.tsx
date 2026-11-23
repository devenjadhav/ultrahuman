import { useState } from 'react'
const colors: Record<string, string> = {
  thistle: '#C4BBD3',
  orchid: '#E4CDE0',
  bubblegum: '#EFCBE9',
  sea: '#B2CAE5',
  water: '#AED8EA',
  shell: '#CFDFE1',
  woods: '#AEC8CB',
  grass: '#B4E3CC',
  leaf: '#D1D6B7',
  wine: '#D8BABA',
  blush: '#EDBCB5',
  honey: '#F5D2AA',
}
export function Avatar({
  name,
  email,
  photo,
  size = 20,
}: {
  name?: string
  email: string
  photo?: string
  size?: number
}) {
  const key = name || email,
    [failed, setFailed] = useState<string>()
  const hash = key.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0)
  const preset = localStorage.getItem(key + ':accountColor') ?? ''
  const background = colors[preset] ?? Object.values(colors)[hash % 12]
  return (
    <span
      className={'Avatar' + (size <= 20 ? ' Avatar-small' : '')}
      aria-label={key}
      style={{
        display: 'inline-grid',
        position: 'relative',
        placeItems: 'center',
        width: size,
        height: size,
        maxWidth: 56,
        maxHeight: 56,
        borderRadius: '50%',
        overflow: 'hidden',
        background,
        color: '#333',
        fontSize: size * 0.6,
      }}
    >
      {key.charAt(0).toUpperCase()}
      {photo && photo !== failed && (
        <img
          alt=""
          className="Avatar-image"
          onError={() => setFailed(photo)}
          src={photo}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      )}
    </span>
  )
}
