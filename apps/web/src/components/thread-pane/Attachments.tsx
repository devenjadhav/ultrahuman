import { useEffect, useRef, useState } from 'react'
import type { Attachment } from '@ultrahuman/core'
import { Icon } from './ThreadGlyph'
import { Modal, Tool } from './primitives'
import { nativeReader } from './model'

export function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  const unit = bytes < 1024 ** 2 ? 'KB' : 'MB'
  return (
    Number((bytes / (unit === 'KB' ? 1024 : 1024 ** 2)).toFixed(1)) + ' ' + unit
  )
}
function extension(f: Attachment) {
  return (
    (f.filename.includes('.') && f.filename.split('.').pop()) ||
    f.mimeType.split('/')[1] ||
    'file'
  ).toUpperCase()
}
function FileType({ file }: { file: Attachment }) {
  const ext = extension(file)
  const types = {
    isPdf: 'PDF',
    isSpreadsheet: 'CSV DBF ODS XLS XLSB XLSM XLSX',
    isDocument: 'DOC DOCX RTF ODT',
    isCalendarInvite: 'ICS',
    isDesignDoc: 'PSD AI EPS INDD SKETCH',
    isPresentation: 'KEY PPT PPTX ODP',
  }
  const type =
    Object.entries(types).find(([, items]) =>
      items.split(' ').includes(ext),
    )?.[0] ?? ''
  return <span className={'Attachment-fileType ' + type}>{ext}</span>
}
export function AttachmentCard({
  file,
  small,
  onPreview,
}: {
  file: Attachment
  small?: boolean
  onPreview(file: Attachment): void
}) {
  return (
    <div
      className={small ? 'SmallAttachmentCard' : 'Attachment'}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(
          'DownloadURL',
          file.mimeType + ':' + file.filename + ':' + file.url,
        )
      }}
    >
      <a
        className="Attachment-container"
        href={file.url}
        target="_blank"
        rel="noreferrer"
        title={file.filename + ' · ' + formatSize(file.size)}
        onKeyDown={(event) => {
          // Let the focused preview link activate before the reader's Enter shortcut.
          if (event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey)
            event.stopPropagation()
        }}
        onClick={(e) => {
          if (!e.ctrlKey && !e.metaKey) {
            e.preventDefault()
            onPreview(file)
          }
        }}
      >
        {!small && file.mimeType.startsWith('image/') && (
          <img className="Attachment-image" src={file.url} alt="" />
        )}
        <span className="Attachment-name">{file.filename}</span>
        <span className="Attachment-bottom-container">
          <FileType file={file} />
          <span className="Attachment-size">{formatSize(file.size)}</span>
        </span>
      </a>
      <a
        className="Attachment-download"
        download={file.filename}
        href={file.url}
        aria-label={'Download ' + file.filename}
      >
        <Icon name="ArrowDownLine" />
      </a>
    </div>
  )
}
function ImagePreview({ file, next }: { file: Attachment; next(): void }) {
  const image = useRef<HTMLImageElement>(null)
  const [failure, setFailure] = useState<'offline' | 'error'>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    function reconnect() {
      if (image.current?.naturalWidth) return
      setFailure(undefined)
      setAttempt((n) => n + 1)
    }
    window.addEventListener('online', reconnect)
    return () => window.removeEventListener('online', reconnect)
  }, [])
  if (failure === 'offline')
    return (
      <div className="AttachmentPreview-image-alt-text" role="status">
        {'This image is not available offline.\nPlease check your connection and try again.'}
      </div>
    )
  if (failure) return <span>This file is unavailable.</span>
  return (
    <img
      key={attempt}
      ref={image}
      className="AttachmentPreview-image"
      src={file.url}
      alt={file.filename}
      onError={() => setFailure(navigator.onLine ? 'error' : 'offline')}
      onClick={next}
    />
  )
}

function TextPreview({ file }: { file: Attachment }) {
  const [value, set] = useState('Loading…')
  useEffect(() => {
    const abort = new AbortController()
    fetch(file.url!, { signal: abort.signal })
      .then(async (r) => {
        if (!r.ok) throw Error()
        const reader = r.body?.getReader()
        if (!reader) throw Error()
        const decoder = new TextDecoder()
        let text = '',
          remaining = 65536
        while (remaining > 0) {
          const { value, done } = await reader.read()
          if (done) break
          text += decoder.decode(value.subarray(0, remaining), { stream: true })
          remaining -= value.length
        }
        void reader.cancel()
        if (!abort.signal.aborted)
          set(text + decoder.decode() + (remaining <= 0 ? '…' : ''))
      })
      .catch(() => {
        if (!abort.signal.aborted) set('This file is unavailable.')
      })
    return () => abort.abort()
  }, [file.url])
  return <pre>{value}</pre>
}
// The service deliberately sends Content-Disposition: attachment. Give the browser
// PDF viewer a typed blob URL only after checking the actual file signature.
function PdfPreview({ file }: { file: Attachment }) {
  const [url, setUrl] = useState('')
  const [status, setStatus] = useState<'loading' | 'offline' | 'error'>('loading')
  useEffect(() => {
    const abort = new AbortController()
    let objectUrl = ''
    async function load() {
      setStatus('loading')
      const startedOffline = !navigator.onLine
      try {
        const response = await fetch(file.url!, { signal: abort.signal })
        if (!response.ok) throw Error()
        const blob = await response.blob()
        if ((await blob.slice(0, 5).text()) !== '%PDF-') {
          if (!abort.signal.aborted) setStatus('error')
          return
        }
        if (abort.signal.aborted) return
        objectUrl = URL.createObjectURL(
          blob.slice(0, blob.size, 'application/pdf'),
        )
        setUrl(objectUrl)
      } catch {
        if (abort.signal.aborted) return
        if (!navigator.onLine) {
          setStatus('offline')
          window.addEventListener('online', load, { once: true })
        } else if (startedOffline) {
          // The connection returned before the offline request rejected.
          void load()
        } else setStatus('error')
      }
    }
    void load()
    return () => {
      abort.abort()
      window.removeEventListener('online', load)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [file.url])
  if (url) return <iframe title={file.filename} src={url} />
  if (status === 'offline')
    return (
      <div className="AttachmentPreview-image-alt-text" role="status">
        {'This PDF is not available offline.\nPlease check your connection and try again.'}
      </div>
    )
  return <span>{status === 'error' ? 'This PDF is unavailable.' : 'Loading…'}</span>
}
export function AttachmentPreview({
  files,
  index,
  setIndex,
  close,
}: {
  files: Attachment[]
  index: number
  setIndex(i: number): void
  close(): void
}) {
  const file = files[index]!
  const download = useRef<HTMLAnchorElement>(null)
  const [path, setPath] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setPath('')
    setFailed(false)
    return nativeReader()?.onDownload?.((d) => {
      if (d.filename === file.filename && d.path && d.state === 'completed')
        setPath(d.path)
    })
  }, [file.id, file.url, file.filename])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setIndex(Math.max(index - 1, 0))
      else if (e.key === 'ArrowRight')
        setIndex(Math.min(index + 1, files.length - 1))
      else if (e.key === 'Escape') close()
      else if (
        e.key === 'Enter' &&
        !(e.target as Element)?.closest?.('a,button')
      )
        download.current?.click()
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [index, files.length, setIndex, close])
  const type = file.mimeType
  return (
    <Modal
      title="Attachment preview"
      close={close}
      className="AttachmentPreview"
    >
      <div className="AttachmentPreview-header">
        <a
          ref={download}
          className="AttachmentPreview-download"
          href={file.url}
          download={file.filename}
        >
          <Icon name="ArrowDownLine" /> Download
        </a>
        {path && nativeReader()?.showItemInFolder && (
          <button onClick={() => void nativeReader()?.showItemInFolder?.(path)}>
            Show in Finder
          </button>
        )}
        <strong className="AttachmentPreview-info">
          <FileType file={file} />
          {file.filename}
        </strong>
        <Tool label="Close preview" keys="Esc" icon="X" onClick={close} />
      </div>
      <div
        className="AttachmentPreview-carousel"
        onClick={(e) => {
          if (e.target === e.currentTarget) close()
        }}
      >
        {failed ? (
          <span>This file is unavailable.</span>
        ) : type.startsWith('image/') ? (
          <ImagePreview
            key={file.url}
            file={file}
            next={() => setIndex(Math.min(files.length - 1, index + 1))}
          />
        ) : type === 'application/pdf' ? (
          <PdfPreview key={file.url} file={file} />
        ) : type.startsWith('video/') ? (
          <video controls src={file.url} onError={() => setFailed(true)} />
        ) : type.startsWith('audio/') ? (
          <audio controls src={file.url} onError={() => setFailed(true)} />
        ) : type.startsWith('text/') || type === 'message/rfc822' ? (
          <TextPreview key={file.id} file={file} />
        ) : (
          <span>Preview unavailable · {formatSize(file.size)}</span>
        )}
      </div>
      <div className="AttachmentPreview-controls">
        <button
          aria-label="Previous attachment"
          disabled={!index}
          onClick={() => setIndex(index - 1)}
        >
          <Icon name="CaretLargeLeft" size={32} />
        </button>
        <button
          aria-label="Next attachment"
          disabled={index === files.length - 1}
          onClick={() => setIndex(index + 1)}
        >
          <Icon name="CaretLargeRight" size={32} />
        </button>
      </div>
      <div className="AttachmentPreview-counter">
        {index + 1} of {files.length}
      </div>
    </Modal>
  )
}
