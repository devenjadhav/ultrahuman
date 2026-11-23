import { useEffect, useRef, useState } from 'react'
import strings from './strings.json'
import { Key } from '../command-palette/Key'
import { commandPreferences, savePreferences } from '../../commands/preferences'
import './hints.css'

export type HintId = keyof typeof strings
interface Hint {
  id: HintId
  duration: number
}
const target = new EventTarget()
export function showHintTooltip(
  id: HintId,
  source: 'mouse' | 'keyboard' = 'mouse',
  duration = 10000,
) {
  const prefs = commandPreferences()
  if (source === 'mouse' && prefs.hintsEnabled && !prefs.dismissed.includes(id))
    target.dispatchEvent(
      new CustomEvent<Hint>('show', { detail: { id, duration } }),
    )
}
export function dismissHint(id: HintId) {
  savePreferences({
    dismissed: [...new Set([...commandPreferences().dismissed, id])],
  })
}
export function ShowHintTooltip({
  demo = false,
  statusBar = false,
  poppedOut = false,
  selectAll = false,
}: {
  demo?: boolean
  statusBar?: boolean
  poppedOut?: boolean
  selectAll?: boolean
}) {
  const [hint, setHint] = useState<Hint | null>(null),
    [leaving, setLeaving] = useState(false)
  const exit = useRef<ReturnType<typeof setTimeout>>()
  function hide() {
    clearTimeout(exit.current)
    setLeaving(true)
    exit.current = setTimeout(() => setHint(null), 514)
  }
  useEffect(() => {
    const show = (event: Event) => {
      clearTimeout(exit.current)
      setLeaving(false)
      setHint((event as CustomEvent<Hint>).detail)
    }
    if (!demo) target.addEventListener('show', show)
    return () => {
      clearTimeout(exit.current)
      target.removeEventListener('show', show)
    }
  }, [demo])
  useEffect(() => {
    if (!hint || leaving) return
    const timer = setTimeout(hide, hint.duration)
    return () => clearTimeout(timer)
  }, [hint, leaving])
  if (!hint || demo) return null
  return (
    <aside
      role={leaving ? undefined : 'status'}
      aria-hidden={leaving || undefined}
      className={[
        'Tooltip HintTooltip placement-bottom',
        statusBar && 'hasStatusBar',
        poppedOut && 'hasPoppedOutDraft',
        selectAll && 'selectAllHintShown',
        leaving &&
          'HintTooltip-transition-exit HintTooltip-transition-exit-active',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="Tooltip-inner">
        {strings[hint.id].map((part, i) =>
          typeof part === 'string' ? (
            <span className="HintTooltip-text" key={i}>
              {part}
            </span>
          ) : (
            <span className="KeyCode-keys" key={i}>
              {part.map((k, j) => (
                <Key key={j} label={k} />
              ))}
            </span>
          ),
        )}
        <button
          className="HintTooltip-close"
          aria-label="Dismiss hint"
          onClick={() => {
            dismissHint(hint.id)
            hide()
          }}
        >
          <span className="HintTooltip-close-icon" />
        </button>
      </div>
    </aside>
  )
}
