import { useEffect, useRef, useState } from 'react'
import { loadRemaining } from './paging'
import { useMailbox } from '../../data/hooks'
import type { ThreadListController } from './controller'

export function GetMeToZero({
  c,
  close,
}: {
  c: ThreadListController
  close: () => void
}) {
  const box = useMailbox()
  const [range, setRange] = useState('7'),
    [keepUnread, setKeepUnread] = useState(false),
    [keepStarred, setKeepStarred] = useState(true)
  const [options, setOptions] = useState(false),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState('')
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])
  async function cleanUp() {
    setBusy(true)
    try {
      await box.load('inbox', 'first')
      await loadRemaining(box, 'inbox', () => live.current)
      if (!live.current) return
      if (box.list('inbox').error) throw Error(box.list('inbox').error)
      const cutoff = new Date()
      cutoff.setHours(0, 0, 0, 0)
      if (range === 'month') cutoff.setMonth(cutoff.getMonth() - 1)
      else cutoff.setDate(cutoff.getDate() - Number(range))
      const ids = box.list('inbox').ids.filter((id) => {
        const t = box.state.threads[id]
        return (
          t?.isInInbox &&
          t.lastMessageAt < +cutoff &&
          (!keepUnread || !t.unreadCount) &&
          (!keepStarred || !t.isStarred)
        )
      })
      if (!ids.length) {
        setResult('No conversations found.')
        return
      }
      c.modifyLabels([], ['INBOX'], ids, 'Marking as Done.')
      close()
    } catch {
      if (live.current) setResult('Sorry! Something went wrong.')
    } finally {
      if (live.current) setBusy(false)
    }
  }
  return (
    <div className="GetMeToZero">
      <h3>Move older emails to Done</h3>
      <p className="GetMeToZero-Dialog-text">
        We'll move old emails from your Inbox to the Done folder.
        <br />
        You can always find them again with search.
      </p>
      <label className="GetMeToZero-row timerange-row">
        Clean up emails older than:{' '}
        <select value={range} onChange={(e) => setRange(e.target.value)}>
          {Object.entries({
            '1': '1 day',
            '3': '3 days',
            '7': '1 week',
            '14': '2 weeks',
            month: '1 month',
          }).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <button onClick={() => setOptions(!options)} aria-expanded={options}>
        More options…
      </button>
      {options && (
        <>
          <label className="GetMeToZero-row">
            <input
              type="checkbox"
              checked={keepUnread}
              onChange={(e) => setKeepUnread(e.target.checked)}
            />
            Keep unread emails
          </label>
          <label className="GetMeToZero-row">
            <input
              type="checkbox"
              checked={keepStarred}
              onChange={(e) => setKeepStarred(e.target.checked)}
            />
            Keep starred emails
          </label>
        </>
      )}
      <p role="status">{result}</p>
      <footer>
        <button onClick={close}>Do this later</button>
        <button disabled={busy} onClick={() => void cleanUp()}>
          {busy ? 'Loading conversations' : 'Move older emails to Done'}
        </button>
      </footer>
    </div>
  )
}
