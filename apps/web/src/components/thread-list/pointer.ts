import { useEffect, useRef } from 'react'
import type { MouseEvent } from 'react'
import type { ThreadListController } from './controller'

/** Match the source's short movement grace periods when crossing into a side pane. */
export function useRowHover(
  c: ThreadListController,
  onPreview?: (id: string) => void,
) {
  const sample = useRef<{
    x: number
    y: number
    time: number
    angle: number
  } | null>(null)
  const shownAt = useRef(performance.now())
  const returning = useRef(false)
  const pending = useRef<ReturnType<typeof setTimeout>>()
  const settled = useRef<ReturnType<typeof setTimeout>>()
  function cancel() {
    clearTimeout(pending.current)
    clearTimeout(settled.current)
  }
  useEffect(() => {
    const visibility = () => {
      shownAt.current = performance.now()
      sample.current = null
      cancel()
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      cancel()
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  return {
    onMouseMove(e: MouseEvent<HTMLDivElement>) {
      const row = (e.target as Element).closest<HTMLElement>(
        '.ThreadListItem[rank]',
      )
      if (!row || row.classList.contains('ThreadListItem-transition-out'))
        return
      const rank = Number(row.getAttribute('rank')),
        id = row.id.slice('ThreadListItem-'.length)
      const prev = sample.current,
        { clientX: x, clientY: y, timeStamp: time } = e
      if (prev && x === prev.x && y === prev.y) return
      const dx = x - (prev?.x ?? x),
        dy = y - (prev?.y ?? y),
        elapsed = time - (prev?.time ?? 0)
      const angle = dx ? Math.atan(dy / dx) : Math.PI / 2
      const smooth = prev && elapsed < 35 ? (angle + 2 * prev.angle) / 3 : angle
      sample.current = { x, y, time, angle: smooth }
      cancel()
      if (
        time - shownAt.current < 20 ||
        (prev && (Math.hypot(dx, dy) * 1000) / Math.max(1, elapsed) < 1)
      )
        return
      const pane = document.querySelector('.RightPane')
      let delay = returning.current ? 250 : 0
      if (!delay && pane && prev && dx > 0) {
        const rect = e.currentTarget.getBoundingClientRect(),
          distance = rect.right - prev.x
        if (
          smooth > Math.atan((rect.top - prev.y) / distance) &&
          smooth < Math.atan((rect.bottom - prev.y) / distance)
        )
          delay = 100
      }
      const accept = () => {
        returning.current = false
        c.focus(rank, false)
        if (onPreview) settled.current = setTimeout(() => onPreview(id), 100)
      }
      if (delay) pending.current = setTimeout(accept, delay)
      else accept()
    },
    onMouseLeave(e: MouseEvent) {
      cancel()
      returning.current =
        e.relatedTarget instanceof Element &&
        !!e.relatedTarget.closest('.RightPane')
    },
  }
}
