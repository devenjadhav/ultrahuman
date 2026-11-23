import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import type Squire from 'squire-rte'
import squireScript from 'squire-rte/dist/squire.js?raw'
import type { Attachment } from '@ultrahuman/core'
import { formatKeysForDisplay } from '@ultrahuman/core/shortcuts'
import { textToHtml } from '@ultrahuman/mail-render'
import { inlineHtml, inlineTrigger } from './model'
import {
  applyFormat,
  colors,
  formats,
  formatShortcut,
  type Format,
} from './formatting'
import { attachmentPreview } from './attachments'
import { IconTrash } from './icons'

export interface BodySelection {
  start: number[]
  startOffset: number
  end: number[]
  endOffset: number
}
function bookmark(ed: Squire): BodySelection {
  const r = ed.getSelection(),
    root = ed.getRoot()
  function path(n: Node) {
    const indices: number[] = []
    while (n !== root && n.parentNode) {
      indices.unshift(Array.prototype.indexOf.call(n.parentNode.childNodes, n))
      n = n.parentNode
    }
    return indices
  }
  return {
    start: path(r.startContainer),
    startOffset: r.startOffset,
    end: path(r.endContainer),
    endOffset: r.endOffset,
  }
}
function restore(ed: Squire, s: BodySelection) {
  const root = ed.getRoot(),
    r = root.ownerDocument.createRange()
  function node(path: number[]) {
    return path.reduce<Node | undefined>((n, i) => n?.childNodes[i], root)
  }
  const start = node(s.start),
    end = node(s.end)
  if (!start || !end) return
  try {
    r.setStart(start, s.startOffset)
    r.setEnd(end, s.endOffset)
    ed.focus().setSelection(r)
  } catch {
    ed.moveCursorToStart()
  }
}
export interface BodyApi {
  selection(): BodySelection | undefined
  focus(): void
  insert(html: string, replaceTrigger?: boolean): void
  image(attachment: Attachment): void
  html(): string
}
type Props = {
  attachmentBase: string
  value: string
  attachments: Attachment[]
  onChange: (html: string) => void
  onFiles: (files: File[], inline: boolean) => void
  onKey: (e: KeyboardEvent) => void
  onTrigger: (found: ReturnType<typeof inlineTrigger>) => void
  onAI: () => void
  onHint: (keys: string, text: string) => void
  onError: (message: string) => void
  initialSelection?: BodySelection
  placeholder: string
  autoFocus?: boolean
}
const emailFonts = Object.values(
  import.meta.glob<string>('../../../../../packages/ui/src/styles/fonts.css', {
    query: '?inline',
    eager: true,
    import: 'default',
  }),
)[0]
// Squire reads window.getSelection and uses realm-specific DOM constructors. Load
// its distribution in the editing document. Only the bundled script gets a nonce.
function frameSource(base: string) {
  const parsed = new URL(base, location.href)
  const origin = /^https?:$/.test(parsed.protocol) ? parsed.origin : ''
  const nonce = crypto.randomUUID()
  return (
    '<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'nonce-' +
    nonce +
    "'; style-src 'unsafe-inline'; font-src 'self' data:; img-src data: blob: 'self' " +
    origin +
    '; base-uri \'none\'; form-action \'none\'"><style>html,body{margin:0;background:transparent}body{overflow:hidden}.Squire{outline:none;min-height:20px;font:12px/20px "SuperMailSans Email","Superhuman Adelle Email",SuperMailSans,Arial,sans-serif;overflow-wrap:anywhere;position:relative}.Squire[data-empty="true"]:focus:before{content:attr(placeholder);position:absolute;opacity:.55;pointer-events:none}blockquote{border-left:2px solid #aaa;margin:0 0 0 4px;padding-left:12px}img{max-width:100%;height:auto}a{color:#4a8fe1}@media(max-resolution:1dppx){.Squire{font-size:13px}}</style><div class="Squire" role="textbox" aria-multiline="true" aria-label="Message body"></div><script nonce="' +
    nonce +
    '">' +
    squireScript.replace(/<\/script/gi, '<\\/script') +
    '</script>'
  )
}
function serialize(ed: Squire) {
  const t = document.createElement('template')
  t.innerHTML = ed.getHTML()
  for (const img of t.content.querySelectorAll<HTMLImageElement>(
    'img[data-cid]',
  )) {
    img.setAttribute('src', 'cid:' + img.dataset.cid)
    img.removeAttribute('data-cid')
  }
  return t.innerHTML
}
function displayHtml(html: string, attachments: Attachment[], base: string) {
  const t = document.createElement('template')
  t.innerHTML = html
  // Mark only known CID images, then restore their local preview after sanitization.
  const originals = new Map<string, Attachment>()
  for (const img of t.content.querySelectorAll('img[src^="cid:"]')) {
    const attachment = attachments.find(
      (a) => a.contentId === img.getAttribute('src')!.slice(4),
    )
    if (attachment) {
      const marker = 'cid-' + crypto.randomUUID()
      img.classList.add(marker)
      originals.set(marker, attachment)
    }
  }
  t.innerHTML = inlineHtml(t.innerHTML)
  for (const [marker, a] of originals) {
    const img = t.content.querySelector<HTMLImageElement>('.' + marker)
    if (img) {
      img.classList.remove(marker)
      img.dataset.cid = a.contentId
      const preview = attachmentPreview(a, base)
      if (preview) img.src = preview
    }
  }
  return t.innerHTML
}
export const BodyEditor = forwardRef<BodyApi, Props>(
  function BodyEditor(props, ref) {
    const toolbar = useRef<HTMLDivElement>(null)
    const frame = useRef<HTMLIFrameElement>(null),
      editor = useRef<Squire>(),
      latest = useRef(props),
      last = useRef(''),
      dispose = useRef<() => void>()
    latest.current = props
    const [source] = useState(() => frameSource(props.attachmentBase)),
      [selection, showSelection] = useState<DOMRect | null>(null),
      [mode, setMode] = useState<Format | null>(null)
    const [url, setUrl] = useState(''),
      [held, setHeld] = useState(false),
      [anchor, setAnchor] = useState(''),
      [extra, setExtra] = useState(false)
    const state = useRef({ mode, selection })
    state.current = { mode, selection }
    function notify() {
      const ed = editor.current
      if (!ed) return
      const html = serialize(ed)
      if (html !== last.current) {
        last.current = html
        latest.current.onChange(html)
      }
      const range = ed.getSelection()
      latest.current.onTrigger(
        range.collapsed && range.startContainer.nodeType === 3
          ? inlineTrigger(
              (range.startContainer.textContent ?? '').slice(
                0,
                range.startOffset,
              ),
            )
          : null,
      )
      resize()
    }
    function resize() {
      const root = editor.current?.getRoot()
      if (!frame.current || !root) return
      const empty = String(
        !root.textContent?.replace(/\u200b/g, '').trim() &&
          !root.querySelector('img'),
      )
      if (root.dataset.empty !== empty) root.dataset.empty = empty
      frame.current.style.height =
        Math.max(20, Math.ceil(root.getBoundingClientRect().height / 4) * 4) +
        'px'
    }
    function position() {
      const ed = editor.current
      if (!ed || !frame.current) return
      const r = ed.getSelection(),
        inside =
          r.startContainer.nodeType === 1
            ? (r.startContainer as Element)
            : r.startContainer.parentElement
      const href = inside?.closest('a')?.getAttribute('href') ?? ''
      setAnchor(href)
      if (!r.toString().trim() && !href && !state.current.mode) {
        showSelection(null)
        return
      }
      const box = frame.current.getBoundingClientRect(),
        rect = r.getBoundingClientRect()
      showSelection(
        new DOMRect(
          box.left + rect.left,
          box.top + rect.top,
          rect.width,
          rect.height,
        ),
      )
    }
    function close(collapse = false) {
      if (collapse && editor.current) {
        const r = editor.current.getSelection()
        r.collapse(false)
        editor.current.setSelection(r)
      }
      setMode(null)
      setExtra(false)
      showSelection(null)
      editor.current?.focus()
    }
    function run(name: Format) {
      const ed = editor.current
      if (!ed) return
      if (name === 'Write with AI') {
        close()
        latest.current.onAI()
        return
      }
      if (name === 'Insert link' && ed.hasFormat('A')) {
        ed.removeLink()
        notify()
        close()
        return
      }
      if (['Insert link', 'Text color', 'Font size'].includes(name)) {
        if (!state.current.selection)
          showSelection(frame.current!.getBoundingClientRect())
        setMode(name)
        setUrl('')
        return
      }
      ed.focus()
      applyFormat(ed, name)
      notify()
      position()
    }
    function mount() {
      dispose.current?.()
      const f = frame.current!,
        doc = f.contentDocument!,
        Ctor = (f.contentWindow as unknown as { Squire: typeof Squire }).Squire
      if (!Ctor) return
      const root = doc.querySelector<HTMLElement>('.Squire')!
      const ed = new Ctor(root, {
        sanitizeToDOMFragment: (html) => {
          const t = doc.createElement('template')
          t.innerHTML = displayHtml(
            html,
            latest.current.attachments,
            latest.current.attachmentBase,
          )
          return doc.importNode(t.content, true)
        },
      })
      editor.current = ed
      ed.setHTML(latest.current.value)
      last.current = latest.current.value
      root.setAttribute('placeholder', latest.current.placeholder)
      function theme() {
        root.style.color = getComputedStyle(f).color
      }
      theme()
      resize()
      if (emailFonts) {
        const style = doc.createElement('style')
        style.textContent = emailFonts
        doc.head.append(style)
      }
      const themeWatch = new MutationObserver(theme)
      themeWatch.observe(f.closest('[data-origin-theme]') ?? document.body, {
        attributes: true,
      })
      function key(e: KeyboardEvent) {
        if (e.isComposing) return
        setHeld(e.ctrlKey || e.metaKey)
        if (e.altKey && e.key === 'F10') {
          e.preventDefault()
          e.stopImmediatePropagation()
          showSelection(f.getBoundingClientRect())
          requestAnimationFrame(() =>
            toolbar.current?.querySelector('button')?.focus(),
          )
          return
        }
        const format = formatShortcut(e)
        if (format) {
          e.preventDefault()
          e.stopImmediatePropagation()
          run(format)
          return
        }
        if (e.key === 'Escape' && state.current.selection) {
          e.preventDefault()
          const r = ed.getSelection()
          r.collapse(false)
          ed.setSelection(r)
          close()
          return
        }
        latest.current.onKey(e)
        if (e.defaultPrevented) e.stopImmediatePropagation()
      }
      doc.addEventListener('keydown', key, true)
      doc.addEventListener('keyup', (e) => setHeld(e.ctrlKey || e.metaKey))
      function transfer(e: ClipboardEvent | DragEvent) {
        const data = 'clipboardData' in e ? e.clipboardData : e.dataTransfer
        if (!data) return
        e.preventDefault()
        e.stopImmediatePropagation()
        try {
          if (data.files.length) {
            latest.current.onFiles(Array.from(data.files), true)
            return
          }
          const rich = data.getData('text/html'),
            plain = data.getData('text/plain')
          if (
            !rich &&
            !ed.getSelection().collapsed &&
            /^https?:\/\/\S+$/i.test(plain)
          )
            ed.makeLink(plain, { target: '_blank' })
          else ed.insertHTML(rich || textToHtml(plain), true)
          notify()
        } catch {
          latest.current.onError(
            'We encountered an error while pasting. Please copy your content again and try once more.',
          )
        }
      }
      doc.addEventListener('paste', transfer, true)
      doc.addEventListener('drop', transfer, true)
      doc.addEventListener('dragover', (e) => e.preventDefault())
      doc.addEventListener('click', (e) => {
        if ((e.target as Element)?.closest('a')) e.preventDefault()
      })
      doc.addEventListener('selectionchange', position)
      ed.addEventListener('input', notify)
      const size = new ResizeObserver(resize)
      size.observe(root)
      const outside = (e: PointerEvent) => {
        if (!(e.target as Element).closest('.TextFormatter-tooltip')) {
          setMode(null)
          showSelection(null)
          setExtra(false)
        }
      }
      document.addEventListener('pointerdown', outside)
      if (latest.current.initialSelection)
        restore(ed, latest.current.initialSelection)
      else if (latest.current.autoFocus) ed.focus().moveCursorToStart()
      dispose.current = () => {
        themeWatch.disconnect()
        size.disconnect()
        document.removeEventListener('pointerdown', outside)
        ed.destroy()
        editor.current = undefined
      }
    }
    useEffect(() => () => dispose.current?.(), [])
    useEffect(() => {
      if (editor.current && props.value !== last.current) {
        editor.current.setHTML(props.value)
        last.current = props.value
        resize()
      }
    }, [props.value])
    useEffect(() => {
      editor.current?.getRoot().setAttribute('placeholder', props.placeholder)
    }, [props.placeholder])
    useImperativeHandle(ref, () => ({
      selection: () => (editor.current ? bookmark(editor.current) : undefined),
      focus: () => editor.current?.focus(),
      html: () =>
        editor.current ? serialize(editor.current) : latest.current.value,
      insert: (html, replace) => {
        const ed = editor.current
        if (!ed) return
        ed.focus()
        if (replace) {
          const r = ed.getSelection(),
            before =
              r.startContainer.textContent?.slice(0, r.startOffset) ?? '',
            q = inlineTrigger(before)?.query ?? null
          if (q !== null && r.startContainer.nodeType === 3) {
            r.setStart(r.startContainer, r.startOffset - q.length - 1)
            ed.setSelection(r)
          }
        }
        ed.insertHTML(html)
        notify()
      },
      image: (a) => {
        const ed = editor.current
        if (ed && a.url && a.contentId) {
          ed.focus().insertImage(
            attachmentPreview(a, latest.current.attachmentBase),
            {
              'data-cid': a.contentId,
              alt: a.filename,
              class: 'Superhuman-inline-image',
            },
          )
          notify()
        }
      },
    }))
    const edHasLink = () => editor.current?.hasFormat('A')
    const linkOnly = anchor && editor.current?.getSelection().collapsed && !mode
    return (
      <>
        <iframe
          className="Sandbox"
          title="Message body"
          sandbox="allow-same-origin allow-scripts"
          tabIndex={6}
          ref={frame}
          srcDoc={source}
          onLoad={mount}
        />
        {selection && (
          <div
            ref={toolbar}
            className="TextFormatter-tooltip"
            style={{
              position: 'fixed',
              left: Math.max(
                5,
                Math.min(selection.x, window.innerWidth - (extra ? 500 : 330)),
              ),
              top: Math.max(4, selection.y - 45),
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                close(true)
              }
              if (
                mode === 'Text color' &&
                (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') ||
                  e.key === 'Tab')
              ) {
                e.preventDefault()
                e.stopPropagation()
                const buttons = Array.from(
                  e.currentTarget.querySelectorAll('button'),
                )
                const i = buttons.indexOf(
                  document.activeElement as HTMLButtonElement,
                )
                buttons[
                  (i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length
                ]?.focus()
              }
              if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
                const buttons = Array.from(
                  e.currentTarget.querySelectorAll('button'),
                )
                const i = buttons.indexOf(
                  document.activeElement as HTMLButtonElement,
                )
                buttons[
                  e.metaKey || e.ctrlKey
                    ? e.key === 'ArrowRight'
                      ? buttons.length - 1
                      : 0
                    : (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) %
                      buttons.length
                ]?.focus()
                e.preventDefault()
              }
            }}
          >
            {mode === 'Insert link' ? (
              <input
                autoFocus
                className="TextFormatter-input-link"
                aria-label="Insert link"
                placeholder="Paste or type a link"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault()
                    const v = url.trim()
                    const target = /^[\w+.-]+:/.test(v) ? v : 'http://' + v
                    if (v && !/^(https?:\/\/|mailto:|tel:)/i.test(target))
                      return
                    const ed = editor.current!
                    ed.focus()
                    if (v) ed.makeLink(target, { target: '_blank' })
                    else ed.removeLink()
                    notify()
                    close()
                  }
                }}
              />
            ) : mode === 'Text color' ? (
              <div className="TextFormatter color-picker">
                {colors.map(([name, value], i) => (
                  <button
                    autoFocus={i === 0}
                    className="TextFormatter-button"
                    style={{ background: value }}
                    title={name}
                    aria-label={name}
                    key={name}
                    onClick={() => {
                      const ed = editor.current!
                      ed.focus().setTextColor(i ? value : null)
                      if (i)
                        for (const el of ed
                          .getRoot()
                          .querySelectorAll<HTMLElement>('span.color'))
                          if (el.style.color)
                            el.style.setProperty(
                              'color',
                              el.style.color,
                              'important',
                            )
                      notify()
                      close()
                    }}
                  />
                ))}
              </div>
            ) : mode === 'Font size' ? (
              <div className="TextFormatter">
                {[10, 12, 14, 18, 24].map((size, i) => (
                  <button
                    autoFocus={i === 0}
                    key={size}
                    onClick={() => {
                      editor.current?.focus().setFontSize(size + 'px')
                      notify()
                      close()
                    }}
                  >
                    {size}
                  </button>
                ))}
              </div>
            ) : linkOnly ? (
              <div className="TextFormatter">
                {anchor.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                <button
                  aria-label="Remove link"
                  onClick={() => run('Insert link')}
                >
                  <IconTrash />
                </button>
              </div>
            ) : (
              <div
                className="TextFormatter"
                role="toolbar"
                aria-label="Formatting"
              >
                {formats
                  .slice(0, extra ? formats.length : 10)
                  .map(([name, key, tag, Icon]) => (
                    <button
                      type="button"
                      aria-label={name}
                      title={name + (key ? ' · ' + keyLabel(key) : '')}
                      aria-pressed={
                        tag ? editor.current?.hasFormat(tag) : undefined
                      }
                      className={
                        'TextFormatter-button TextFormatter-button-' +
                        name.toLowerCase().replaceAll(' ', '-') +
                        (tag && editor.current?.hasFormat(tag)
                          ? ' isSelected'
                          : '') +
                        (held ? ' showKey' : '')
                      }
                      key={name}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const hint: Partial<Record<Format, string>> = {
                          'Text color': 'to instantly change color!',
                          'Numbered list':
                            'to instantly toggle a numbered list!',
                          'Bulleted list': 'to instantly toggle a bullet list!',
                          'Block quote': 'to instantly toggle a quote!',
                          'Insert link': edHasLink()
                            ? 'to instantly remove a link!'
                            : 'to instantly set a link!',
                        }
                        if (key && hint[name])
                          props.onHint(keyLabel(key), hint[name]!)
                        run(name)
                      }}
                    >
                      {held && key ? (
                        key.replace('shift+', '⇧').toUpperCase()
                      ) : Icon ? (
                        <Icon size={16} />
                      ) : name === 'Text color' ? (
                        <i className="TextFormatter-color" />
                      ) : name === 'Font size' ? (
                        'Aa'
                      ) : (
                        'T×'
                      )}
                      <span className="FormatterHint" role="tooltip">
                        {name}{' '}
                        {key &&
                          keyLabel(key)
                            .split(' ')
                            .map((k, i) => (
                              <kbd className="Key" key={i}>
                                {k}
                              </kbd>
                            ))}
                      </span>
                    </button>
                  ))}
                <button
                  aria-label="More formatting"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setExtra(!extra)}
                >
                  …
                </button>
              </div>
            )}
          </div>
        )}
      </>
    )
  },
)
export function keyLabel(key: string) {
  return formatKeysForDisplay('mod+' + key)
    .map((chip) =>
      chip === '⇧' || chip === 'Shift'
        ? 'shift'
        : chip === 'Enter'
          ? 'enter'
          : chip,
    )
    .join(' ')
}
