import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

// Popped-out drafts are transformed and clipped. Keep modal coordinates in the
// viewport and preserve the same theme when the host uses nested theme regions.
export function Overlay({
  children,
  onClose,
  themeRoot,
}: {
  children: ReactNode
  onClose: () => void
  themeRoot?: Element | null
}) {
  const container = useRef<HTMLDivElement>(null)
  const latest = useRef(onClose)
  latest.current = onClose
  useEffect(() => {
    const el = container.current!
    const previous = document.activeElement as HTMLElement | null
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        latest.current()
        return
      }
      if (e.key !== 'Tab') return
      const focusable = Array.from(
        el.querySelectorAll<HTMLElement>(
          'button:not(:disabled),select,input,textarea,[tabindex="0"]',
        ),
      )
      if (!focusable.length) return
      const i = focusable.indexOf(document.activeElement as HTMLElement)
      if (
        i < 0 ||
        (e.shiftKey && i === 0) ||
        (!e.shiftKey && i === focusable.length - 1)
      ) {
        e.preventDefault()
        focusable[e.shiftKey ? focusable.length - 1 : 0]?.focus()
      }
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      if (previous?.isConnected && !el.contains(previous)) previous.focus()
    }
  }, [])
  return createPortal(
    <div
      className="ComposeOverlayHost ComposeDialogBackdrop"
      ref={container}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {children}
    </div>,
    themeRoot ?? document.body,
  )
}
