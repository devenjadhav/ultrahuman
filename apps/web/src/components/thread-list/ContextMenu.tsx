import { Key, layerTarget } from '@ultrahuman/ui'
import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Thread } from '@ultrahuman/core'
import type { ThreadListController } from './controller'
export function ContextMenu({
  x,
  y,
  c,
  thread,
  close,
  onReply,
}: {
  x: number
  y: number
  c: ThreadListController
  thread: Thread
  close: () => void
  onReply?: (id: string, mode: 'reply' | 'replyAll' | 'forward') => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const menu = ref.current!
    const rect = menu.getBoundingClientRect()
    menu.style.left = Math.max(0, Math.min(x, innerWidth - rect.width)) + 'px'
    menu.style.top = Math.max(0, Math.min(y, innerHeight - rect.height)) + 'px'
    menu.querySelector('button')?.focus({ preventScroll: true })
    const outside = (e: PointerEvent) => {
      if (!menu.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [x, y, close])
  const items: [string, string, () => unknown, boolean?][] = [
    [
      thread.meta.isDone ? 'Mark not done' : 'Mark done',
      'E',
      () => c.archiveFocusedOrSelected(undefined, !thread.meta.isDone),
    ],
    ['Remind me', 'H', () => c.snooze()],
    [thread.isStarred ? 'Unstar' : 'Star', 'S', () => c.toggleStar()],
    ['Label', 'L', () => c.label()],
    [
      'Reply',
      'R',
      () => onReply?.(thread.id, 'reply'),
      !onReply || c.targetIds().length !== 1,
    ],
    [
      'Reply all',
      'A',
      () => onReply?.(thread.id, 'replyAll'),
      !onReply || c.targetIds().length !== 1,
    ],
    [
      'Forward',
      'F',
      () => onReply?.(thread.id, 'forward'),
      !onReply || c.targetIds().length !== 1,
    ],
    [
      thread.unreadCount ? 'Mark read' : 'Mark unread',
      'U',
      () => c.toggleRead(),
    ],
    [
      thread.isInTrash ? 'Remove from trash' : 'Trash',
      '#',
      () => c.trashFocusedOrSelected(),
    ],
  ]
  function run(action: () => unknown) {
    close()
    action()
  }
  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label="Thread actions"
      className="ThreadListContextMenu"
      style={{ position: 'fixed', left: x, top: y }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
          return
        }
        const row = items.find(([, key]) => key === e.key.toUpperCase())
        if (row && !row[3]) {
          e.preventDefault()
          run(row[2])
          return
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          const buttons = Array.from(
            ref.current!.querySelectorAll<HTMLButtonElement>(
              'button:not(:disabled)',
            ),
          )
          buttons[
            (buttons.indexOf(document.activeElement as HTMLButtonElement) +
              (e.key === 'ArrowUp' ? -1 : 1) +
              buttons.length) %
              buttons.length
          ]?.focus()
        }
      }}
    >
      {items.map(([name, key, action, disabled]) => (
        <button
          role="menuitem"
          disabled={disabled}
          key={key}
          onClick={() => run(action)}
        >
          {name}
          <Key>{key}</Key>
        </button>
      ))}
    </div>,
    layerTarget('tethered'),
  )
}
