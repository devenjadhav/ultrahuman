import { Overlay } from './Overlay'
import { useState } from 'react'
import {
  getSendLaterPresets,
  getSnoozePresets,
  parseNaturalDate,
  formatSnoozeBadge,
} from '@ultrahuman/core/dates'
export type DateMode = 'schedule' | 'reminder'
export function DatePalette({
  mode,
  current,
  showCondition = false,
  initialOnlyIfNoReply = true,
  themeRoot,
  previous,
  onPick,
  onClose,
}: {
  mode: DateMode
  themeRoot?: Element | null
  previous?: { label: string; date: number }
  current?: number | null
  showCondition?: boolean
  initialOnlyIfNoReply?: boolean
  onPick: (date: number | null, onlyIfNoReply: boolean) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState(''),
    [index, setIndex] = useState(0),
    [now] = useState(Date.now)
  const [conditional, setConditional] = useState(
    mode === 'schedule' && showCondition ? false : initialOnlyIfNoReply,
  )
  const schedule = mode === 'schedule',
    options = schedule
      ? getSendLaterPresets(now, {
          lastUsed: previous,
          scheduledFor: current ?? undefined,
        })
      : getSnoozePresets(now, { mode: 'remind' })
  const rows: { label: string; time: number | null }[] = options
    .filter((p) => p.label.toLowerCase().includes(query.toLowerCase()))
    .map((p) => ({ label: p.label, time: +p.date }))
  const term = query.trim().toLowerCase()
  if (schedule && term) {
    const later = parseNaturalDate('a few hours', { now })!.date
    const hidden = [
      'a few hours',
      later.toDateString() === new Date(now).toDateString()
        ? 'later today'
        : 'later',
    ]
    for (const label of hidden)
      if (label.includes(term) && !rows.some((r) => r.time === +later))
        rows.push({ label, time: +later })
    if (current) {
      const label = ['now', 'immediately'].find((l) => l.includes(term))
      if (label) rows.push({ label, time: null })
    }
  }
  const parsed = query.trim() ? parseNaturalDate(query, { now }) : null
  if (parsed && !rows.some((r) => r.time === +parsed.date))
    rows.unshift({ label: query, time: +parsed.date })
  const title = schedule ? 'Send later' : 'Remind me'
  return (
    <Overlay themeRoot={themeRoot} onClose={onClose}>
      <div
        role="dialog"
        aria-label={title}
        aria-modal="true"
        className="Command ComposeDatePalette"
        onKeyDown={(e) => {
          if (
            (e.ctrlKey || e.metaKey) &&
            e.shiftKey &&
            showCondition &&
            !schedule &&
            e.key.toLowerCase() === (schedule ? 'l' : 'h')
          ) {
            e.preventDefault()
            setConditional(!conditional)
            return
          }
          if (e.target instanceof HTMLSelectElement) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setIndex((i) =>
              rows.length
                ? (i + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) %
                  rows.length
                : 0,
            )
          }
          if (
            e.key === 'Enter' &&
            e.target instanceof HTMLInputElement &&
            rows[index]
          ) {
            e.preventDefault()
            onPick(rows[index]!.time, conditional)
          }
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
          }
        }}
      >
        <div className="Command-header">
          <span className="Command-header-text">{title}</span>
        </div>
        <div className="Command-input-container">
          {showCondition && (
            <select
              className="Dropdown"
              disabled={schedule}
              title={
                schedule
                  ? 'Scheduled replies are sent regardless of later replies.'
                  : undefined
              }
              aria-label="Condition"
              value={conditional ? 'if no reply' : 'regardless'}
              onChange={(e) => setConditional(e.target.value === 'if no reply')}
            >
              <option disabled={schedule}>if no reply</option>
              <option>regardless</option>
            </select>
          )}
          <input
            className="Command-input"
            aria-label={title}
            autoFocus
            placeholder="Try: 8 am, 3 days, aug 7"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setIndex(0)
            }}
          />
        </div>
        {rows.map((r, i) => (
          <button
            className={'Command-item' + (i === index ? ' isSelected' : '')}
            key={r.label}
            onMouseEnter={() => setIndex(i)}
            onClick={() => onPick(r.time, conditional)}
          >
            {r.label}
            <small>{formatSnoozeBadge(r.time ?? now, now).toUpperCase()}</small>
          </button>
        ))}
        {!rows.length && <div className="Command-item">¯\_(ツ)_/¯</div>}
        {!!current && (
          <button
            className="Command-item"
            onClick={() => onPick(null, conditional)}
          >
            {schedule ? 'Unschedule' : 'Remove Reminder'}
          </button>
        )}
      </div>
    </Overlay>
  )
}
