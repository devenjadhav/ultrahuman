// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import type { Draft, Message } from '@ultrahuman/core'
import type Squire from 'squire-rte'
import { AccountContext, DataContext, detachReplySubject } from '../../data/hooks'
import { fakeServer } from '../../data/dev/fakeServer'
import { createRef } from 'react'
import { ComposeForm, type ComposeCommands } from './ComposeForm'
import {
  createDraft,
  parseRecipients,
  validAddress,
  expandHeader,
  splitQuote,
  subjectFor,
  snippetQuery,
  expandVariables,
  replaceSignature,
} from './model'
import { applyFormat, formatShortcut } from './formatting'
import { validate } from './validation'
import { DatePalette } from './DatePalette'
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
async function fixture() {
  const runtime = fakeServer()
  await runtime.loadAccounts()
  const account = runtime.accounts.getState().items[0]!,
    box = runtime.mailbox(account.id)
  await box.detail('t1')
  const message: Message = {
    ...box.state.messages.m1!,
    to: [{ email: account.email }, { email: 'team@example.org' }],
    cc: [{ email: 'team@example.org' }, { email: 'copy@example.org' }],
  }
  return { runtime, account, box, message }
}
it('parses quoted names, pasted lists, mailto addresses and incomplete chips', () => {
  const parsed = parseRecipients(
    '"Last, First" <first@example.org>; mailto:b@example.org\nincomplete',
  )
  expect(parsed).toEqual([
    { name: 'Last, First', email: 'first@example.org' },
    { email: 'b@example.org' },
    { email: 'incomplete' },
  ])
  expect(parsed.map(validAddress)).toEqual([true, true, false])
})
it('uses thread recipients, prefixes once, and preserves attribution separately from the editable reply', async () => {
  const { account, message } = await fixture()
  const reply = createDraft('a', 'reply', account, message),
    all = createDraft('b', 'replyAll', account, message)
  expect(reply.to).toEqual([message.from])
  expect(reply.cc).toEqual([])
  expect(all.to).toEqual([message.from, { email: 'team@example.org' }])
  expect(all.cc).toEqual([{ email: 'copy@example.org' }])
  expect(splitQuote(reply.bodyHtml).quote).toContain('wrote:')
  expect(createDraft('c', 'forward', account, message).to).toEqual([])
  expect(subjectFor('reply', 'RE: Lunch')).toBe('RE: Lunch')
  expect(subjectFor('forward', 'Lunch')).toBe('Fwd: Lunch')
  expect(expandHeader({ expanded: false, details: false })).toEqual({
    expanded: true,
    details: true,
  })
})
it('maps formatting shortcuts to Squire and toggles active formatting', () => {
  const ed = {
    hasFormat: vi.fn().mockReturnValue(false),
    makeOrderedList: vi.fn(),
    removeBold: vi.fn(),
  }
  const key = new KeyboardEvent('keydown', {
    ctrlKey: true,
    shiftKey: true,
    key: '&',
    code: 'Digit7',
  })
  applyFormat(ed as unknown as Squire, formatShortcut(key)!)
  expect(ed.makeOrderedList).toHaveBeenCalledOnce()
  ed.hasFormat.mockReturnValue(true)
  applyFormat(ed as unknown as Squire, 'Bold')
  expect(ed.removeBold).toHaveBeenCalledOnce()
})
it('expands snippet variables as text and replaces the signature without altering authored paragraphs', async () => {
  const { account } = await fixture()
  const d = createDraft('a', 'new', account)
  d.to = [{ name: 'Jon <Bell>', email: 'jon@example.org' }]
  expect(snippetQuery('hello ;thanks')).toBe('thanks')
  expect(snippetQuery('hello;thanks')).toBeNull()
  expect(expandVariables('<p>{first_name} {last_name}</p>', d)).toContain(
    'Jon &lt;Bell&gt;',
  )
  expect(
    replaceSignature('<p>Mine</p><div class="sh-signature">Old</div>', 'New'),
  ).toBe('<p>Mine</p><div class="sh-signature">New</div>')
})
it('orders send alerts and lets the user choose a parsed send time', async () => {
  const { account } = await fixture(),
    d = createDraft('a', 'new', account)
  expect(validate(d, account, null, [])?.bypass).toBe('subject')
  expect(validate(d, account, null, ['subject'])?.text).toBe(
    'Please add at least one recipient.',
  )
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 23, 12))
  const onPick = vi.fn()
  render(<DatePalette mode="schedule" onClose={() => {}} onPick={onPick} />)
  expect(screen.getByRole('button', { name: /tomorrow morning/i })).toBeTruthy()
  fireEvent.change(screen.getByPlaceholderText('Try: 8 am, 3 days, aug 7'), {
    target: { value: '3 days' },
  })
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' })
  expect(onPick).toHaveBeenCalledWith(new Date(2026, 10, 26, 12).getTime(), true)
})
async function mount() {
  const { account, box, runtime } = await fixture(),
    stop = runtime.start(false),
    id = 'compose-test',
    commands = createRef<ComposeCommands>(),
    onClose = vi.fn()
  render(
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value={account.id}>
        <ComposeForm draftId={id} kind="new" onClose={onClose} commands={commands} />
      </AccountContext.Provider>
    </DataContext.Provider>,
  )
  const subject = await screen.findByPlaceholderText('Subject')
  return { account, box, runtime, stop, id, onClose, subject, commands }
}
it('closes pristine drafts with Escape and confirms discard for an edited draft', async () => {
  const first = await mount()
  fireEvent.keyDown(first.subject, { key: 'Escape' })
  await waitFor(() => expect(first.onClose).toHaveBeenCalledWith('discarded'))
  cleanup()
  first.stop()
  const next = await mount()
  fireEvent.change(next.subject, { target: { value: 'Keep this' } })
  fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }))
  expect(screen.getByRole('alertdialog').textContent).toContain(
    'Your changes will not be saved.',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(next.subject).toHaveProperty('value', 'Keep this')
  fireEvent.keyDown(next.subject, { key: 'Escape' })
  await waitFor(() => expect(next.onClose).toHaveBeenCalledWith('saved'))
  next.stop()
})
it('coalesces edits for 400 ms, flushes the latest edit before send and cancels a postponed send', async () => {
  const { box, stop, runtime, id, subject, onClose } = await mount(),
    post = vi.spyOn(runtime.api, 'post')
  vi.useFakeTimers()
  fireEvent.change(subject, { target: { value: 'First' } })
  fireEvent.change(subject, { target: { value: 'Second' } })
  const to = screen.getByRole('combobox', { name: 'To' })
  fireEvent.change(to, { target: { value: 'to@example.org' } })
  fireEvent.keyDown(to, { key: 'Enter' })
  await act(() => vi.advanceTimersByTimeAsync(399))
  expect(post).not.toHaveBeenCalled()
  await act(() => vi.advanceTimersByTimeAsync(11))
  expect(post).toHaveBeenCalledTimes(1)
  fireEvent.change(subject, { target: { value: 'Latest' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  await act(() => vi.advanceTimersByTimeAsync(20))
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  await act(() => vi.advanceTimersByTimeAsync(11000))
  expect(box.state.drafts[id]?.subject).toBe('Latest')
  expect(
    post.mock.calls.map((c) => (c[1] as { type: string }).type),
  ).not.toContain('sendDraft')
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  await act(() => vi.advanceTimersByTimeAsync(10050))
  const calls = post.mock.calls.map(
    (c) => c[1] as { type: string; draft?: Draft },
  )
  expect(calls.at(-2)?.draft?.subject).toBe('Latest')
  expect(calls.at(-1)?.type).toBe('sendDraft')
  expect(onClose).toHaveBeenCalledWith('sent')
  stop()
})

it('restores each original draft and queues its alert on terminal send failure', async () => {
  const { runtime, box, account } = await fixture()
  for (const id of ['first', 'second']) {
    const draft = createDraft(id, 'new', account)
    box.store.setState({ drafts: { ...box.state.drafts, [id]: draft } })
    vi.spyOn(box.api, 'post').mockResolvedValueOnce({ id })
    const ticket = runtime.modifiers.dispatchModifier({
      type: 'sendDraft', draftId: id, accountId: account.id,
    })
    expect(box.state.drafts[id]).toBeUndefined()
    await ticket.submitted
    runtime.modifiers.status({
      type: 'modifier.status', id, status: 'failed', error: 'private provider detail',
    })
    expect(await ticket.settled).toBe(false)
    expect(box.state.drafts[id]).toEqual(draft)
  }
  expect(box.state.failedSends).toEqual(['first', 'second'])
  expect(box.state.error).toBeUndefined()
})

it('keeps the draft editable when flushing the save fails and never dispatches send', async () => {
  const { runtime, subject, stop, box, id } = await mount()
  const post = vi.spyOn(runtime.api, 'post').mockRejectedValue(Error('offline'))
  fireEvent.change(subject, { target: { value: 'Keep my changes' } })
  const to = screen.getByRole('combobox', { name: 'To' })
  fireEvent.change(to, { target: { value: 'to@example.org' } })
  fireEvent.keyDown(to, { key: 'Enter' })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  await waitFor(() => expect(box.state.retryableErrors).toHaveLength(1))
  expect(box.state.retryableErrors[0]).toMatchObject({
    message: 'Sorry! Failed to save draft.', actionLabel: 'Try Again',
  })
  expect(box.state.error).toBeUndefined()
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(box.state.drafts[id]?.subject).toBe('Keep my changes')
  expect(
    post.mock.calls.map((c) => (c[1] as { type: string }).type),
  ).not.toContain('sendDraft')
  stop()
})

it('ignores a stale save rejection and retries the latest editor contents after a terminal failure', async () => {
  const { runtime, subject, stop, id, box } = await mount()
  const post = vi.spyOn(runtime.api, 'post')
  vi.useFakeTimers()
  post.mockResolvedValueOnce({ id: 'first-save' })
  fireEvent.change(subject, { target: { value: 'First' } })
  await act(() => vi.advanceTimersByTimeAsync(400))
  post.mockResolvedValueOnce({ id: 'second-save' })
  fireEvent.change(subject, { target: { value: 'Second' } })
  await act(() => vi.advanceTimersByTimeAsync(400))
  const reject = (job: string) => runtime.modifiers.status({
    type: 'modifier.status', id: job, status: 'failed', error: 'private provider detail',
  })
  act(() => reject('first-save'))
  expect(box.state.retryableErrors).toEqual([])
  act(() => reject('second-save'))
  expect(box.state.retryableErrors).toHaveLength(1)
  expect(box.state.error).toBeUndefined()

  const notice = box.state.retryableErrors[0]!
  fireEvent.change(subject, { target: { value: 'Final edit' } })
  await act(async () => notice.retry())
  await act(() => vi.advanceTimersByTimeAsync(1000))
  expect(post.mock.calls.map(([, modifier]) => modifier)).toEqual(
    ['First', 'Second', 'Final edit'].map((value) =>
      expect.objectContaining({
        type: 'saveDraft',
        draft: expect.objectContaining({ id, subject: value }),
      }),
    ),
  )
  expect(box.state.retryableErrors).toEqual([])
  stop()
})

it('blocks remote image loads in an expanded quote and preserves outgoing image URLs and CIDs', async () => {
  const { displayHtml, outgoingHtml } = await import('./editorHtml')
  const { account, message } = await fixture()
  message.bodyHtml =
    '<p>A photo</p><img src="https://images.example.org/photo.png">'
  const reply = createDraft('quote', 'reply', account, message)
  const t = document.createElement('template')
  t.innerHTML = displayHtml(reply.bodyHtml, [], 'http://localhost:7777')
  expect(t.content.querySelector('img')?.src).toMatch(/^data:image\//)
  t.innerHTML = outgoingHtml(t.innerHTML)
  expect(t.content.querySelector('img')?.src).toBe(
    'https://images.example.org/photo.png',
  )
  const data = 'data:image/png;base64,AQ=='
  const inline = displayHtml(
    '<img src="cid:image%40local">',
    [
      {
        id: 'a',
        messageId: 'upload',
        contentId: 'image@local',
        isInline: true,
        filename: 'a.png',
        mimeType: 'image/png',
        size: 1,
        url: data,
      },
    ],
    'http://localhost:7777',
  )
  expect(inline).toContain(data)
  expect(outgoingHtml(inline)).toContain('src="cid:image@local"')
})

it('hydrates the saved draft on retry without writing the seed', async () => {
  const { runtime, account, box } = await fixture()
  const id = 'interrupted'
  const draft = {
    ...createDraft(id, 'new', account),
    subject: 'Keep this draft',
  }
  const read = runtime.api.get.bind(runtime.api)
  let failed = true
  vi.spyOn(runtime.api, 'get').mockImplementation((path, signal) => {
    if (!path.endsWith('/drafts')) return read(path, signal)
    return failed
      ? Promise.reject(new Error('private detail'))
      : Promise.resolve([draft])
  })
  const post = vi.spyOn(runtime.api, 'post')
  render(
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value={account.id}>
        <ComposeForm draftId={id} kind="new" />
      </AccountContext.Provider>
    </DataContext.Provider>,
  )
  const retry = await screen.findByRole('button', { name: 'Retry' })
  expect(screen.queryByPlaceholderText('Subject')).toBeNull()
  expect(box.state.error).toBeUndefined()
  failed = false
  fireEvent.click(retry)
  expect(await screen.findByPlaceholderText('Subject')).toHaveProperty(
    'value',
    draft.subject,
  )
  expect(box.state.drafts[id]).toEqual(draft)
  expect(post).not.toHaveBeenCalled()
})

it('keeps the original reply until the replacement save settles and restores it if discard fails', async () => {
  const { account, box, runtime, message } = await fixture()
  const reply = createDraft('original', 'reply', account, message)
  const clone = createDraft('replacement', 'new', account)
  box.store.setState({ drafts: { [reply.id]: reply } })
  const post = vi.spyOn(box.api, 'post')
  const failure = vi.fn()
  const settle = (id: string, status: 'failed' | 'done') =>
    runtime.modifiers.status({ type: 'modifier.status', id, status, error: 'private detail' })

  post.mockResolvedValueOnce({ id: 'first-save' })
  const first = detachReplySubject(box, runtime.modifiers, reply.id, clone, failure)
  settle('first-save', 'failed')
  expect(await first).toBe(false)
  expect(post).toHaveBeenCalledTimes(1)
  expect(box.state.drafts).toEqual({ [reply.id]: reply, [clone.id]: clone })
  expect(failure).toHaveBeenLastCalledWith('Sorry! Failed to save draft.', expect.any(Function))

  post.mockResolvedValueOnce({ id: 'next-save' }).mockResolvedValueOnce({ id: 'discard' })
  const next = failure.mock.lastCall![1]()
  expect(box.state.drafts[reply.id]).toEqual(reply)
  settle('next-save', 'done')
  await waitFor(() => expect(box.state.queue.discard).toBeDefined())
  settle('discard', 'failed')
  expect(await next).toBe(false)
  expect(box.state.drafts).toEqual({ [reply.id]: reply, [clone.id]: clone })
  expect(failure).toHaveBeenLastCalledWith('Sorry! Failed to discard draft.', expect.any(Function))
  // A retry left in the global notice stack must never recreate a deleted copy.
  box.store.setState({ drafts: { [reply.id]: reply } })
  expect(await failure.mock.lastCall![1]()).toBe(false)
  expect(post).toHaveBeenCalledTimes(3)
  expect(box.state.error).toBeUndefined()
})

it('waits for discard settlement and withdraws its retry when the restored draft changes', async () => {
  const { box, runtime, id, subject, onClose, stop } = await mount()
  fireEvent.change(subject, { target: { value: 'Confirmed version' } })
  await waitFor(() => expect(Object.values(box.state.queue)).toContainEqual(
    expect.objectContaining({ status: 'done', modifier: expect.objectContaining({ type: 'saveDraft' }) }),
  ))
  vi.spyOn(box.api, 'post').mockResolvedValueOnce({ id: 'pending-discard' })
  fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }))
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
  await waitFor(() => expect(box.state.queue['pending-discard']).toBeDefined())
  expect(onClose).not.toHaveBeenCalled()
  act(() => runtime.modifiers.status({
    type: 'modifier.status', id: 'pending-discard', status: 'failed', error: 'private detail',
  }))
  await waitFor(() => expect(subject.closest('[hidden]')).toBeNull())
  expect(subject).toHaveProperty('value', 'Confirmed version')
  const [notice] = box.state.retryableErrors
  expect(notice).toMatchObject({ message: 'Sorry! Failed to discard draft.', actionLabel: 'Try Again' })
  expect(box.state.error).toBeUndefined()
  fireEvent.change(subject, { target: { value: 'Keep newer version' } })
  expect(box.state.retryableErrors).toHaveLength(0)
  await act(async () => notice!.retry())
  expect(box.state.drafts[id]?.subject).toBe('Keep newer version')
  expect(onClose).not.toHaveBeenCalled()
  stop()
})

it('allows a confirmed discard after autosave fails without leaving a stale save retry', async () => {
  const { box, runtime, id, subject, stop, onClose } = await mount()
  const post = vi.spyOn(box.api, 'post')
    .mockRejectedValueOnce(new Error('save failed'))
    .mockRejectedValueOnce(new Error('discard failed'))
  fireEvent.change(subject, { target: { value: 'Local changes' } })
  fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }))
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
  await waitFor(() => expect(box.state.retryableErrors.map((notice) => notice.message)).toEqual([
    'Sorry! Failed to discard draft.',
  ]))
  expect(box.state.drafts[id]?.subject).toBe('Local changes')
  expect(onClose).not.toHaveBeenCalled()
  post.mockRejectedValueOnce(new Error('save still unavailable'))
  post.mockResolvedValueOnce({ id: 'second-discard' })
  await act(async () => box.state.retryableErrors[0]!.retry())
  await waitFor(() => expect(box.state.queue['second-discard']).toBeDefined())
  act(() => runtime.modifiers.status({ type: 'modifier.status', id: 'second-discard', status: 'done' }))
  await waitFor(() => expect(onClose).toHaveBeenCalledWith('discarded'))
  expect(box.state.retryableErrors).toEqual([])
  expect(box.state.drafts[id]).toBeUndefined()
  stop()
})

it('keeps a draft open when navigation cannot flush the latest edit', async () => {
  const { box, commands, subject, onClose, stop } = await mount()
  const navigate = vi.fn()
  vi.spyOn(box.api, 'post').mockRejectedValueOnce(new Error('save failed'))
  fireEvent.change(subject, { target: { value: 'Keep editing' } })
  act(() => commands.current!.leave(navigate))
  await waitFor(() => expect(box.state.retryableErrors[0]?.message).toBe('Sorry! Failed to save draft.'))
  expect(navigate).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
  expect(subject).toHaveProperty('value', 'Keep editing')
  stop()
})

it('rebuilds a stale share path with separately encoded account, thread and local draft IDs', async () => {
  const { writeDraftShare, draftSharePath } = await import('./draftSharing')
  const { ApiError } = await import('../../data/api/client')
  const { account, box } = await fixture()
  expect(draftSharePath('a/b', 'draft:g/d', 'gmail:x/y')).toBe('users/a%2Fb/threads/draft%3Ag%2Fd/messages/gmail%3Ax%2Fy')
  const get = vi.spyOn(box.api, 'get').mockResolvedValue([{ id: 'gmail:x/y', threadId: 'new/thread' }])
  const container = { draftId: 'gmail:x/y', status: 'private', participants: [], link: null, sharedAt: null }
  const post = vi.spyOn(box.api, 'post').mockRejectedValueOnce(new ApiError(404, '')).mockResolvedValue({ container })
  await expect(writeDraftShare(box, account, container.draftId, 'old')).resolves.toEqual({ threadId: 'new/thread', container })
  expect(get).toHaveBeenCalledTimes(1)
  expect(post).toHaveBeenLastCalledWith('/api/demo/drafts/unshare', { path: 'users/demo/threads/new%2Fthread/messages/gmail%3Ax%2Fy' })
})
