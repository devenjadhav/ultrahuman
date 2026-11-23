import { useEffect, useState } from 'react'

export function LinkPreview({ href }: { href: string }) {
  const [url, setUrl] = useState('')
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    setExpanded(false)
    if (!href || /^(?:blob:|https:\/\/media\.superhuman\.com\/)/.test(href)) {
      setUrl('')
      return
    }
    const show = setTimeout(() => setUrl(href), 100)
    const expand = setTimeout(() => setExpanded(true), 1600)
    return () => {
      clearTimeout(show)
      clearTimeout(expand)
    }
  }, [href])
  if (!url) return null
  const display = url.replace(/^http:\/\//, '').replace(/\/$/, '')
  return (
    <div className={'LinkPreview' + (expanded ? ' expanded' : '')}>
      <span className="LinkPreview-text">{display}</span>
    </div>
  )
}
