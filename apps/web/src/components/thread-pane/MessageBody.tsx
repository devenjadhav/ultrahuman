import { syncEmailFonts, useTheme } from '@ultrahuman/ui/theme'
import { useEffect, useMemo, useRef } from 'react'
import { useStore } from 'zustand'
import type { Attachment, Message } from '@ultrahuman/core'
import {
  buildEmailDocument,
  observeEmailFrame,
} from './mail-render.js'
import type { BodyParts } from './bodyParts'
import { containsBlockedImages } from './blockedImages'
import { imageAllowed, preferences } from '../../data/preferences'
import {
  allowImages,
  nativeReader,
  openExternal,
} from './model'

interface Props {
  message: Message
  parts: BodyParts
  preparedMatchesFiles: boolean
  files: Attachment[]
  dark: boolean
  hasBlockedImages?: boolean
  showImages: boolean
  onShowImages(): void
  quoted: boolean
  onQuote(): void
  onFocus(): void
  onPreview(file: Attachment): void
  onLinkHover(url: string): void
}
type PreparedDocument = NonNullable<BodyParts['preparedDocument']>
// Keep the last policy/theme variant only as long as its worker-prepared source.
const renderedVariants = new WeakMap<PreparedDocument, PreparedDocument>()

export function EmailFrame({
  html,
  preparedDocument,
  files,
  blocked,
  dark,
  title,
  onFocus,
  onPreview,
  onLinkHover,
}: {
  html: string
  preparedDocument?: PreparedDocument
  files: Attachment[]
  blocked: boolean
  dark: boolean
  title: string
} & Pick<Props, 'onFocus' | 'onPreview' | 'onLinkHover'>) {
  const doc = useMemo(
    () => {
      if (preparedDocument) {
        if (preparedDocument.blocked === blocked && preparedDocument.dark === dark)
          return preparedDocument.srcDoc
        const variant = renderedVariants.get(preparedDocument)
        if (variant?.blocked === blocked && variant.dark === dark) return variant.srcDoc
      }
      const srcDoc = buildEmailDocument(html, {
        attachments: files,
        blockRemoteImages: blocked,
        darkMode: dark,
      })
      if (preparedDocument) renderedVariants.set(preparedDocument, { blocked, dark, srcDoc })
      return srcDoc
    },
    [preparedDocument, html, files, blocked, dark],
  )
  const frameRef = useRef<HTMLIFrameElement>(null)
  const { theme } = useTheme()
  // Load installs the fonts in each new srcdoc. A theme change can also
  // update an already loaded document without navigating the frame.
  const loadedTheme = useRef<typeof theme>()
  useEffect(() => {
    if (loadedTheme.current !== undefined && loadedTheme.current !== theme && frameRef.current) {
      syncEmailFonts(frameRef.current)
      loadedTheme.current = theme
    }
  }, [theme])
  const cleanup = useRef<() => void>()
  const current = useRef({ onFocus, onPreview, onLinkHover })
  current.current = { onFocus, onPreview, onLinkHover }
  useEffect(() => () => cleanup.current?.(), [])
  return (
    <iframe
      className={'SandboxedRender' + (dark ? ' isDark' : '')}
      ref={frameRef}
      title={title}
      sandbox="allow-same-origin"
      srcDoc={doc}
      onLoad={(e) => {
        cleanup.current?.()
        const frame = e.currentTarget
        const content = frame.contentDocument
        if (!content?.body) return
        const style = content.createElement('style')
        style.textContent =
          'body{font-size:14px;line-height:24px}@media(max-resolution:1dppx){body{font-size:15px}}.uh-dark{background:transparent}'
        content.head.append(style)
        syncEmailFonts(frame)
        loadedTheme.current = theme
        const wrapper = frame.parentElement!
        // Measure at the reading column before deciding whether a newsletter needs
        // a wider card. Observing the parent also catches shell resizes.
        const columnWidth = () => Math.min(640, wrapper.clientWidth)
        const fitColumn = (column: number) => {
          if (!column) return
          content.body.style.zoom = '1'
          frame.style.width = column + 'px'
          const width = content.body.scrollWidth
          const wide = width > 802
          frame.classList.toggle('hasWideEmailContent', wide)
          if (wide) frame.style.width = width + 'px'
          else if (width > column && width <= column * 1.25 + 2)
            content.body.style.zoom = String(column / width)
        }
        const measureOnLoad = (event: Event) => {
          // The initial fit already includes our inline stylesheet. Its load
          // event arrives later, even though its rules applied synchronously.
          if (event.target !== style) fitColumn(columnWidth())
        }
        // Measure height at the fitted width. The first wrapper notification can
        // then reuse both dimensions, including for paragraphs reflowed by wide mode.
        content.body.style.display = 'flow-root'
        let previousColumn = columnWidth()
        fitColumn(previousColumn)
        const stop = observeEmailFrame(frame, (url) => {
          if (url.startsWith('#'))
            content.getElementById(url.slice(1))?.scrollIntoView()
          else openExternal(url)
        })
        let previousHeight = frame.style.height
        const observer = new ResizeObserver(() => {
          const column = columnWidth()
          // Opening a quote changes the wrapper height. Only refit this message
          // if its reading column or its own measured content height changed.
          const height = frame.style.height
          if (column === previousColumn && height === previousHeight) return
          previousColumn = column
          previousHeight = height
          fitColumn(column)
        })
        observer.observe(wrapper)
        content.addEventListener('load', measureOnLoad, true)
        const focus = () => current.current.onFocus()
        const click = (event: MouseEvent) => {
          const image = (event.target as Element)?.closest?.('img')
          const file = files.find((f) => f.url === image?.src)
          if (image && file && !image.closest('a'))
            current.current.onPreview(file)
        }
        const hover = (event: MouseEvent) =>
          current.current.onLinkHover(
            (event.target as Element)?.closest?.('a')?.href ?? '',
          )
        const leave = () => current.current.onLinkHover('')
        // Key events in a srcdoc have their own window. Relay unhandled shortcuts to the host.
        const key = (event: KeyboardEvent) => {
          if (
            event.defaultPrevented ||
            event.isComposing ||
            (['Tab', 'Enter', ' '].includes(event.key) &&
              (event.target as Element)?.closest?.('a'))
          )
            return
          const relay = new KeyboardEvent('keydown', {
            key: event.key,
            code: event.code,
            shiftKey: event.shiftKey,
            ctrlKey: event.ctrlKey,
            metaKey: event.metaKey,
            altKey: event.altKey,
            bubbles: true,
            cancelable: true,
          })
          if (!frame.dispatchEvent(relay)) event.preventDefault()
        }
        content.addEventListener('keydown', key)
        content.addEventListener('pointerdown', focus)
        content.addEventListener('click', click)
        if (nativeReader()) content.addEventListener('mouseover', hover)
        content.addEventListener('mouseleave', leave)
        cleanup.current = () => {
          stop()
          observer.disconnect()
          content.removeEventListener('load', measureOnLoad, true)
          content.removeEventListener('keydown', key)
          content.removeEventListener('pointerdown', focus)
          content.removeEventListener('click', click)
          content.removeEventListener('mouseover', hover)
          content.removeEventListener('mouseleave', leave)
        }
      }}
    />
  )
}
export function MessageBody(props: Props) {
  const { message: m, files, quoted, onQuote, dark } = props
  const allowed = useStore(preferences, (s) =>
    imageAllowed(s, m.accountId, m.from.email),
  )
  const { parts, preparedMatchesFiles } = props
  const blocked = !allowed && !props.showImages
  const hasImages = useMemo(
    () => {
      if (!blocked) return false
      // The inline attachment scan already inspects image URLs in the full message.
      if (props.hasBlockedImages !== undefined) return props.hasBlockedImages
      if (preparedMatchesFiles && parts.hasBlockedImages !== undefined) return parts.hasBlockedImages
      return !!m.bodyHtml && containsBlockedImages(m.bodyHtml, parts, files)
    },
    [blocked, props.hasBlockedImages, m.bodyHtml, parts, files, preparedMatchesFiles],
  )
  const frame = {
    files,
    blocked,
    dark,
    onFocus: props.onFocus,
    onPreview: props.onPreview,
    onLinkHover: props.onLinkHover,
  }
  if (m.bodyHtml === undefined && m.bodyText === undefined)
    return (
      <div className="PlaceholderRender" role="status">
        Message body unavailable offline.
      </div>
    )
  return (
    <>
      {blocked && hasImages && (
        <div className="MessagePane-image-bar">
          Images are blocked ·{' '}
          <button onClick={props.onShowImages}>Show images</button> /{' '}
          <button onClick={() => allowImages(m.accountId, m.from.email)}>
            Always show from sender
          </button>
        </div>
      )}
      <EmailFrame
        {...frame}
        title={'Message from ' + (m.from.name || m.from.email)}
        html={parts.visible}
        preparedDocument={preparedMatchesFiles ? parts.preparedDocument : undefined}
      />
      {parts.quoted && (
        <button
          className={'Superhuman-quoting-ellipsis' + (quoted ? ' isOpen' : '')}
          aria-label="Show trimmed content"
          aria-expanded={quoted}
          onClick={onQuote}
        >
          ⋯
        </button>
      )}
      {parts.quoted && quoted && (
        <EmailFrame {...frame} title="Trimmed content" html={parts.quoted} />
      )}
    </>
  )
}
