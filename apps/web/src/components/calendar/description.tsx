import { useLayoutEffect, useMemo, useRef } from 'react'
const allowed = new Set(
  'p div br b strong i em u s a ul ol li blockquote'.split(' '),
)
function descriptionHtml(source: string) {
  const template = document.createElement('template')
  if (!/<(?:p|div|br|a|b|span|i|u|ol|ul|li|strong|em)\b/i.test(source)) {
    template.content.append(document.createTextNode(source))
    return template.innerHTML
  }
  template.innerHTML = source
  const out = document.createElement('div')
  function copy(node: Node, parent: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.appendChild(document.createTextNode(node.textContent ?? ''))
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const tag = (node as Element).tagName.toLowerCase()
    if (['script', 'style', 'svg', 'math', 'iframe', 'template'].includes(tag))
      return
    let next = parent
    if (allowed.has(tag)) {
      const el = document.createElement(tag)
      if (tag === 'a') {
        const href = (node as Element).getAttribute('href')
        if (href && /^(https?:\/\/|mailto:)/i.test(href)) {
          el.setAttribute('href', href)
          el.setAttribute('target', '_blank')
          el.setAttribute('rel', 'noopener noreferrer')
        }
      }
      parent.appendChild(el)
      next = el
    }
    node.childNodes.forEach((n) => copy(n, next))
  }
  template.content.childNodes.forEach((n) => copy(n, out))
  return out.innerHTML
}
export function Description({ value }: { value: string }) {
  const html = useMemo(() => descriptionHtml(value), [value])
  return (
    <div
      className="EventDetails-content"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
export function DescriptionEditor({
  initial,
  onChange,
}: {
  initial?: string
  onChange: (s: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    box.current!.innerHTML = descriptionHtml(initial ?? '')
  }, [initial])
  return (
    <div className="CalendarEventDescription">
      <div
        role="textbox"
        aria-label="Description"
        aria-multiline="true"
        contentEditable
        suppressContentEditableWarning
        ref={box}
        onInput={(e) => onChange(descriptionHtml(e.currentTarget.innerHTML))}
        onPaste={(e) => {
          e.preventDefault()
          const clipboard = e.clipboardData
          const value = clipboard.getData('text/html')
          if (value)
            document.execCommand('insertHTML', false, descriptionHtml(value))
          else
            document.execCommand(
              'insertText',
              false,
              clipboard.getData('text/plain'),
            )
        }}
        onDrop={(e) => e.preventDefault()}
      />
    </div>
  )
}
