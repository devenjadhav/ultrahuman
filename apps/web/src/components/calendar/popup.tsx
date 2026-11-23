import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
export function Popup({
  title,
  anchor,
  onClose,
  children,
}: {
  title: string
  anchor?: HTMLElement | null
  onClose: () => void
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null),
    close = useRef(onClose)
  close.current = onClose
  const [pos, setPos] = useState({ left: 0, top: 0 })
  useLayoutEffect(() => {
    const place = () => {
      const rect = anchor?.getBoundingClientRect(),
        el = box.current
      if (!el) return
      const w = el.offsetWidth,
        h = el.offsetHeight,
        W = innerWidth,
        H = innerHeight
      let x = (W - w) / 2,
        y = (H - h) / 2
      if (rect) {
        y = rect.top - 21
        if (
          rect.right + 16 + w <= W - 18 &&
          rect.right + 16 < ((W - 288) * 3) / 7 + 120
        )
          x = rect.right + 16
        else if (rect.left - w - 16 >= 18) x = rect.left - w - 16
        else if (rect.right + w + 16 <= W - 18) x = rect.right + 16
        else {
          x = rect.left + (rect.width - w) / 2
          y = rect.top - h - 8 >= 18 ? rect.top - h - 8 : rect.bottom + 8
        }
      }
      setPos({
        left: Math.max(18, Math.min(W - w - 18, x)),
        top: Math.max(18, Math.min(H - h - 18, y)),
      })
    }
    place()
    const resize =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(place)
    resize?.observe(box.current!)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      resize?.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchor])
  useEffect(() => {
    const previous = document.activeElement as HTMLElement
    const el = box.current!
    if (!el.contains(document.activeElement)) el.focus()
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        document
          .querySelectorAll('.SYWPopup')
          .item(document.querySelectorAll('.SYWPopup').length - 1) !== el
      )
        return
      if (e.key === 'Escape') {
        e.preventDefault()
        close.current()
      }
      if (e.key === 'Tab') {
        const focusable = [
          ...el.querySelectorAll<HTMLElement>(
            'input,button,select,textarea,a[href],[tabindex="0"]',
          ),
        ].filter((x) => !x.hasAttribute('disabled') && x.offsetParent !== null)
        if (!focusable.length) return
        if (
          e.shiftKey &&
          (document.activeElement === focusable[0] ||
            document.activeElement === el)
        ) {
          e.preventDefault()
          focusable.at(-1)!.focus()
        } else if (!e.shiftKey && document.activeElement === focusable.at(-1)) {
          e.preventDefault()
          focusable[0]!.focus()
        }
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      if (previous?.isConnected) previous.focus()
    }
  }, [])
  return (
    <div
      className="CalendarPopup-mask"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="SYWPopup SYWPopup-positioned CalendarSurface"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={box}
        tabIndex={-1}
        style={pos}
      >
        {children}
      </div>
    </div>
  )
}
