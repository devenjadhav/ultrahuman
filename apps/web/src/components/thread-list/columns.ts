import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'

export function useColumns(scroll: RefObject<HTMLElement>) {
  const [widths, setWidths] = useState({ senderWidth: 140, centerWidth: 600 })
  useLayoutEffect(() => {
    const el = scroll.current
    if (!el) return
    const sample = document.createElement('div')
    sample.className = 'ThreadListItem ThreadList-measure'
    sample.setAttribute('aria-hidden', 'true')
    // This row never receives mailbox content. Its column geometry follows the active shell.
    sample.innerHTML =
      '<div class="ThreadListItem-first-row"><div class="ThreadListItem-from"></div><div class="ThreadListItem-subject-snippet"></div><span class="ThreadListItem-metadata"><span class="ThreadListItem-datetime"></span></span></div>'
    el.appendChild(sample)
    const from = sample.querySelector<HTMLElement>('.ThreadListItem-from')!
    const center = sample.querySelector<HTMLElement>(
      '.ThreadListItem-subject-snippet',
    )!
    function measure() {
      const senderWidth =
        from.getBoundingClientRect().width -
        parseInt(getComputedStyle(from).paddingRight || '0', 10)
      const centerWidth = center.getBoundingClientRect().width
      if (centerWidth > 0)
        setWidths((before) =>
          before.centerWidth === centerWidth &&
          before.senderWidth === senderWidth
            ? before
            : { senderWidth, centerWidth },
        )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(from)
    observer.observe(center)
    return () => {
      observer.disconnect()
      sample.remove()
    }
  }, [scroll])
  return widths
}
