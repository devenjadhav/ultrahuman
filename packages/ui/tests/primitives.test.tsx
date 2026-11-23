import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import {
  OriginAvatar,
  originAvatarColor,
  originAvatarInitials,
  Keys,
} from '../src/controls'
import { GenericList, Dropdown } from '../src/list'
import { Dialog, Tooltip } from '../src/layers'
import { MessageBar, MessageBarProvider, useMessageBar } from '../src/feedback'

it.each([
  ['mac', '⌘'],
  ['windows', 'Ctrl'],
] as const)(
  'renders platform keys and sequence separators on %s',
  (platform, mod) => {
    const { container } = render(
      <Keys shortcut="mod+k g" platform={platform} />,
    )
    expect(
      [...container.querySelectorAll('.Key-inner')].map((n) => n.textContent),
    ).toEqual([mod, 'K', 'then', 'G'])
    expect(container.querySelector('.Key-sequence-divider')?.textContent).toBe(
      'then',
    )
  },
)
const options = [
  { value: 'a', label: 'Alpha', section: 'Inbox' },
  { value: 'b', label: 'Beta', disabled: true },
  { value: 'c', label: 'Charlie' },
  { value: 'd', label: 'Delta' },
]
it('wraps list navigation, skips disabled options and matches a typed prefix', () => {
  const onSelect = vi.fn(),
    onClose = vi.fn()
  render(<GenericList {...{ options, onSelect, onClose }} />)
  const box = screen.getByRole('listbox')
  for (const key of [
    'ArrowDown',
    'Enter',
    'ArrowUp',
    'ArrowUp',
    'Enter',
    'c',
    'h',
    'Enter',
    'Escape',
  ])
    fireEvent.keyDown(box, { key })
  expect(onSelect.mock.calls).toEqual([['c'], ['d'], ['c']])
  expect(onClose).toHaveBeenCalledOnce()
})
it('opens a dropdown from its trigger and restores focus after choosing', () => {
  const onSelect = vi.fn()
  render(<Dropdown options={options} value="a" onSelect={onSelect} />)
  const trigger = screen.getByRole('button')
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  const box = screen.getByRole('listbox')
  expect(document.activeElement).toBe(box)
  fireEvent.keyDown(box, { key: 'ArrowDown' })
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(onSelect).toHaveBeenCalledWith('c')
  expect(document.activeElement).toBe(trigger)
  expect(screen.queryByRole('listbox')).toBeNull()
})
it('traps focus in the top dialog, closes one level per Escape, and returns focus', () => {
  function Stack() {
    const [depth, setDepth] = useState(0)
    return (
      <>
        <button onClick={() => setDepth(1)}>Open</button>
        <Dialog open={depth > 0} title="First" onClose={() => setDepth(0)}>
          <button onClick={() => setDepth(2)}>Next</button>
        </Dialog>
        <Dialog open={depth > 1} title="Second" onClose={() => setDepth(1)}>
          <button>Save</button>
        </Dialog>
      </>
    )
  }
  render(<Stack />)
  const open = screen.getByText('Open')
  open.focus()
  fireEvent.click(open)
  const next = screen.getByText('Next')
  next.focus()
  fireEvent.keyDown(next, { key: 'Tab' })
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Close' }),
  )
  fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true })
  expect(document.activeElement).toBe(next)
  fireEvent.click(next)
  expect(screen.getAllByRole('dialog')).toHaveLength(2)
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  expect(document.activeElement).toBe(next)
  fireEvent.keyDown(next, { key: 'Escape' })
  expect(document.activeElement).toBe(open)
})
it('delays shortcut tooltips, uses dark scope and dismisses on blur', () => {
  vi.useFakeTimers()
  render(
    <Tooltip delay={200} content="Archive" shortcut="e">
      <button>Done</button>
    </Tooltip>,
  )
  fireEvent.focus(screen.getByText('Done'))
  act(() => vi.advanceTimersByTime(199))
  expect(screen.queryByRole('tooltip')).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByRole('tooltip').dataset.originMode).toBe('dark')
  expect(within(screen.getByRole('tooltip')).getByText('E')).toBeTruthy()
  fireEvent.blur(screen.getByText('Done'))
  expect(screen.queryByRole('tooltip')).toBeNull()
})
it('pauses toast countdown on hover and resumes for the remaining time', () => {
  vi.useFakeTimers()
  const onClose = vi.fn()
  render(
    <MessageBar duration={3000} onClose={onClose}>
      Archived
    </MessageBar>,
  )
  const bar = screen.getByRole('status')
  act(() => vi.advanceTimersByTime(1000))
  expect(bar.textContent).toContain('2s')
  fireEvent.mouseEnter(bar)
  act(() => vi.advanceTimersByTime(6000))
  expect(onClose).not.toHaveBeenCalled()
  fireEvent.mouseLeave(bar)
  act(() => vi.advanceTimersByTime(1999))
  expect(onClose).not.toHaveBeenCalled()
  act(() => vi.advanceTimersByTime(1))
  expect(onClose).toHaveBeenCalledOnce()
})
it('undoes a message once and starts the next queued timer after promotion', () => {
  vi.useFakeTimers()
  const undo = vi.fn()
  function Trigger() {
    const enqueue = useMessageBar()
    return (
      <button
        onClick={() => {
          enqueue({ children: 'First', onUndo: undo, duration: 2000 })
          enqueue({ children: 'Second', duration: 500 })
        }}
      >
        Show
      </button>
    )
  }
  render(
    <MessageBarProvider maxVisible={1}>
      <Trigger />
    </MessageBarProvider>,
  )
  fireEvent.click(screen.getByText('Show'))
  act(() => vi.advanceTimersByTime(1000))
  expect(screen.queryByText('Second')).toBeNull()
  fireEvent.click(screen.getByText('Undo'))
  expect(undo).toHaveBeenCalledOnce()
  expect(screen.getByText('Second')).toBeTruthy()
  act(() => vi.advanceTimersByTime(500))
  expect(screen.queryByRole('status')).toBeNull()
})
it('derives Unicode initials and a stable Origin hue, and handles photo failure', () => {
  expect(originAvatarInitials('  Alice van Lee ')).toBe('AL')
  expect(originAvatarInitials('𐐀 Jones')).toBe('𐐀J')
  expect(originAvatarInitials(' ')).toBe('')
  expect(originAvatarColor('Alice Lee')).toBe('red')
  expect(originAvatarColor(' alice LEE ')).toBe('red')
  const { container } = render(
    <OriginAvatar name="Alice Lee" src="/missing.png" />,
  )
  fireEvent.error(container.querySelector('img')!)
  expect(container.querySelector('.origin-avatar-hue-red')?.textContent).toBe(
    'AL',
  )
})
