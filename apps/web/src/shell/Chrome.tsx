import { SettingsGear } from '../components/settings'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useStore } from 'zustand'
import { IconCalendar, IconEnvelope } from '@ultrahuman/ui/icons'
import type { ListId } from '@ultrahuman/core'
import { preferences } from '../data/preferences'
import { useSyncStatus } from '../data/hooks'
export function Rail({
  calendar,
  mail,
  week,
}: {
  calendar: boolean
  mail(): void
  week(): void
}) {
  return (
    <div className="LeftRail">
      <nav className="LeftRail-app-switcher">
        <button
          title="Mail"
          aria-label="Mail"
          className={!calendar ? 'active' : ''}
          onClick={mail}
        >
          <IconEnvelope />
        </button>
        <button
          title="Calendar"
          aria-label="Calendar"
          className={calendar ? 'active' : ''}
          onClick={week}
        >
          <IconCalendar />
        </button>
      </nav>
    </div>
  )
}

export function paneStyle(width?: number): CSSProperties {
  return width ? ({ '--pane-width': width + 'px' } as CSSProperties) : {}
}
export function Resize({ side }: { side: 'left' | 'right' }) {
  const sign = side === 'left' ? 1 : -1
  const min = side === 'left' ? 300 : 260,
    max = side === 'left' ? 416 : 423
  const handle = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(min)
  useLayoutEffect(() => {
    const pane = handle.current!.parentElement!
    const measure = () =>
      setWidth(Math.min(max, Math.max(min, pane.offsetWidth)))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(pane, { box: 'border-box' })
    return () => observer.disconnect()
  }, [min, max])
  function save(width: number) {
    preferences.setState((s) => ({
      paneWidths: {
        ...s.paneWidths,
        [side]: Math.min(max, Math.max(min, width)),
      },
    }))
  }
  const [drag, setDrag] = useState<{ x: number; width: number }>()
  return (
    <div
      ref={handle}
      className={'shell-resize ' + side}
      role="separator"
      aria-label={'Resize ' + side + ' pane'}
      aria-controls={'shell-' + side + '-pane'}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      aria-valuetext={width + ' pixels'}
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        setDrag({
          x: e.clientX,
          width: e.currentTarget.parentElement!.getBoundingClientRect().width,
        })
      }}
      onPointerMove={(e) => {
        if (drag) save(drag.width + sign * (e.clientX - drag.x))
      }}
      onLostPointerCapture={() => setDrag(undefined)}
      onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
        e.preventDefault()
        save(
          e.currentTarget.parentElement!.getBoundingClientRect().width +
            sign * (e.key === 'ArrowRight' ? 8 : -8),
        )
      }}
    />
  )
}

export function Folders({
  open,
  select,
  email,
}: {
  open: boolean
  select: (list: ListId) => void
  email: string
}) {
  const width = useStore(preferences, (s) => s.paneWidths.left)
  return (
    <aside
      id="shell-left-pane"
      className={'LeftPane' + (open ? ' LeftPane-open' : '')}
      style={paneStyle(width)}
    >
      {open && (
        <>
          <nav className="LeftPane-content" aria-label="Mail folders">
            <strong>{email}</strong>
            {(
              [
                'inbox',
                'starred',
                'snoozed',
                'drafts',
                'sent',
                'scheduled',
                'done',
                'all',
                'spam',
                'trash',
              ] as const
            ).map((list) => (
              <button key={list} onClick={() => select(list)}>
                {list}
              </button>
            ))}
          </nav>
          <Resize side="left" />
        </>
      )}
    </aside>
  )
}
export function Footer({ calendar }: { calendar(): void }) {
  const sync = useSyncStatus()
  return (
    <div className="Footer-content">
      <div className="Footer-actions-bar">
        <span className="FooterSyncStatus">
          {sync.phase === 'initial'
            ? 'Connecting…'
            : sync.phase === 'incremental'
              ? 'Updating…'
              : 'ultrahuman'}
        </span>
        <button aria-label="Calendar" title="Calendar" onClick={calendar}>
          <IconCalendar />
        </button>
        <span className="uh-settings">
          <SettingsGear />
        </span>
      </div>
    </div>
  )
}
