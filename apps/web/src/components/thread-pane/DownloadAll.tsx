import { useEffect, useRef, useState } from 'react'
import { zipSync } from 'fflate'
import { Alert } from '@ultrahuman/ui'
import type { Attachment } from '@ultrahuman/core'

function safeName(name: string) {
  const safe = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/^\.+|[. ]+$/g, '')
    .trim()
  return safe && !(safe in Object.prototype) ? safe : 'Attachment'
}
export function DownloadAll({
  files,
  subject,
}: {
  files: Attachment[]
  subject: string
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'error' | 'offline'>('idle')
  const button = useRef<HTMLButtonElement>(null)
  const current = useRef<AbortController>()
  useEffect(() => () => current.current?.abort(), [])
  async function download() {
    if (current.current) return
    const ac = new AbortController()
    current.current = ac
    setState('busy')
    try {
      const archive: Record<string, Uint8Array> = Object.create(null)
      for (const file of files) {
        const response = await fetch(file.url!, { signal: ac.signal })
        if (!response.ok) throw Error()
        const name = safeName(file.filename)
        let key = name
        for (let copy = 2; Object.hasOwn(archive, key); copy++)
          key = copy + ' - ' + name
        archive[key] = new Uint8Array(await response.arrayBuffer())
      }
      if (ac.signal.aborted) return
      const bytes = zipSync(archive, { level: 0 })
      const href = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: 'application/zip' }),
      )
      const a = document.createElement('a')
      a.download = safeName(subject) + '.zip'
      a.href = href
      a.click()
      setTimeout(() => URL.revokeObjectURL(href), 60000)
      setState('idle')
    } catch {
      if (!ac.signal.aborted) setState(navigator.onLine ? 'error' : 'offline')
    } finally {
      current.current = undefined
    }
  }
  return (
    <div className="downloadLine">
      <button
        ref={button}
        className="downloadAll"
        disabled={state === 'busy'}
        onKeyDown={(event) => {
          if ((event.key === ' ' || event.key === 'Enter') &&
              !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey)
            event.stopPropagation()
        }}
        onClick={() => void download()}
      >
        {state === 'busy' ? 'Preparing to download…' : 'Download all'}
      </button>
      {state === 'offline' && (
        <Alert
          title="Sorry!"
          text={'These attachments are not available offline.\nPlease check your connection and try again.'}
          onClose={() => {
            setState('idle')
            requestAnimationFrame(() => button.current?.focus({ preventScroll: true }))
          }}
        />
      )}
      {state === 'error' && (
        <span role="alert">An error occurred. Please try again later.</span>
      )}
    </div>
  )
}
