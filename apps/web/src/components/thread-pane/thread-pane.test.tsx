// @vitest-environment jsdom
import { createRef, Profiler } from 'react'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as replyModel from '@ultrahuman/mail-render'
import { formatListDate, formatMessageDate } from '@ultrahuman/core/dates'
import { DataContext } from '../../data/hooks'
import { preferences } from '../../data/preferences'
import {
  ThreadPane,
  type ThreadPaneController,
  type ThreadPaneProps,
} from './index'
import { account, fixtureThread, previewRuntime } from './preview/fixtures'
import * as themeKit from '@ultrahuman/ui/theme'
import { EmailFrame } from './MessageBody'
import { DownloadAll } from './DownloadAll'
import { AttachmentCard, AttachmentPreview, formatSize } from './Attachments'
import { parseInvite } from './calendar'
import { bodyParts, hasUnsubscribe, expandedParticipants } from './model'
import { hasEarlierUnsubscribe, prepareBodyParts } from './bodyParts'
import * as mailCopy from '../mailText'
import * as readerModel from './model'
import * as mailRender from './mail-render.js'
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
async function setup(
  id = 'proof',
  props: Partial<ThreadPaneProps> = {},
  thread = fixtureThread(id, 'Studio correspondence'),
) {
  const runtime = previewRuntime([thread])
  const post = vi.spyOn(runtime.api, 'post')
  const ref = createRef<ThreadPaneController>()
  const tree = (options: Partial<ThreadPaneProps>) => (
    <DataContext.Provider value={runtime}>
      <ThreadPane
        ref={ref}
        accountId={account.id}
        threadId={id}
        standaloneKeys
        {...options}
      />
    </DataContext.Provider>
  )
  const result = render(tree(props))
  const updateProps = (options: Partial<ThreadPaneProps>) => result.rerender(tree({ ...props, ...options }))
  await waitFor(() => expect(ref.current).toBeTruthy())
  return { ...result, ref, thread, post, runtime, updateProps }
}
describe('reader interactions', () => {
  it.each([false, true])('mounts the loading placeholder only when the preload is unavailable (invalidated=%s)', async (invalidated) => {
    const thread = fixtureThread('proof', 'Proof review')
    const runtime = previewRuntime([thread])
    const box = runtime.mailbox(account.id)
    await box.prefetchThreads([thread.id])
    if (invalidated) box.invalidateDetail(thread.id)
    let mountedPlaceholder = false
    render(
      <DataContext.Provider value={runtime}>
        <Profiler id="reader" onRender={() => {
          if (screen.queryByLabelText('Loading conversation')) mountedPlaceholder = true
        }}>
          <ThreadPane threadId={thread.id} accountId={account.id} markRead={false} />
        </Profiler>
      </DataContext.Provider>,
    )
    await waitFor(() => expect(document.querySelector('iframe.SandboxedRender')).toBeTruthy())
    expect(mountedPlaceholder).toBe(invalidated)
  })
  it('uses the expanded invitation attachment for the calendar card and its reader fallback', async () => {
    const thread = fixtureThread('proof', 'Proof review')
    const message = thread.messages![0]!
    message.attachments = [{
      id: 'event', messageId: message.id, filename: 'review.ics',
      mimeType: 'text/calendar', size: 90, isInline: false,
    }]
    const ics = 'BEGIN:VEVENT\nDTSTART:20261126T120000Z\nSUMMARY:Proof review\nEND:VEVENT'
    const read = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(ics))
    const { container, updateProps } = await setup('proof', { markRead: false }, thread)
    const article = container.querySelector('[data-message-id="' + message.id + '"]')!
    expect(read).not.toHaveBeenCalled()
    fireEvent.click(within(article as HTMLElement).getByRole('button'))
    await screen.findByRole('region', { name: 'Proof review' })
    updateProps({ renderCalendarInvite: text => <div role="note">{text}</div> })
    expect(screen.getByRole('note').textContent).toBe(ics)
    expect(screen.queryByRole('region', { name: 'Proof review' })).toBeNull()
    expect(read).toHaveBeenCalledTimes(1)
  })
  it('renders decoded subject and collapsed snippet text and measures the visible subject', async () => {
    const subject = 'Maps <v2> &amp; '.repeat(7).trimEnd()
    const thread = fixtureThread('proof', subject)
    thread.messages![0]!.snippet = 'Don&#39;t miss the &lt;b&gt;final&lt;/b&gt; proof.'
    const { container } = await setup('proof', {}, thread)
    const heading = container.querySelector('.ThreadPane-subject')!
    expect(heading.textContent).toBe('Maps <v2> & '.repeat(7).trimEnd())
    expect(heading.classList.contains('long')).toBe(false)
    const snippet = container.querySelector('.MessagePane-snippet')!
    expect(snippet.textContent).toBe("Don't miss the <b>final</b> proof.")
    expect(snippet.childElementCount).toBe(0)
  })
  it('decodes a collapsed preview again only when its source changes', async () => {
    const thread = fixtureThread('proof', 'Letters')
    const first = thread.messages![0]!
    first.snippet = '<p>Letters &amp; notes</p>'
    const decode = vi.spyOn(mailCopy, 'mailText')
    const { container, runtime, updateProps } = await setup('proof', { markRead: false }, thread)
    const preview = container.querySelector('.MessagePane-snippet')!
    expect(preview.textContent?.trim()).toBe('Letters & notes')
    decode.mockClear()
    updateProps({ summary: { headline: 'Latest summary' } })
    expect(decode).not.toHaveBeenCalledWith(first.snippet, 'snippet')
    const updated = { ...first, snippet: 'Here&#39;s the update' }
    act(() => runtime.mailbox(account.id).ingest([{
      ...thread, messages: [updated, ...thread.messages!.slice(1)],
    }]))
    expect(preview.textContent).toBe("Here's the update")
    expect(decode).toHaveBeenCalledWith(updated.snippet, 'snippet')
  })
  it('keeps the full date on every timestamp and in expanded header details', async () => {
    const thread = fixtureThread('proof', 'Studio correspondence')
    thread.messages![0]!.date = Date.UTC(2026, 6, 12, 17, 30)
    const { container, ref } = await setup('proof', {}, thread)
    const times = Array.from(container.querySelectorAll<HTMLTimeElement>('time.MessagePane-datetime'))
    expect(times.map(time => time.title)).toEqual(
      thread.messages!.map(message => formatMessageDate(message.date ?? message.internalDate)),
    )
    act(() => ref.current!.toggleDetails())
    const expanded = container.querySelector<HTMLTimeElement>('.headerExpanded time')!
    expect(expanded.textContent).toBe(expanded.title)
  })
  it('refreshes a compact date when the open reader renders after local midnight', async () => {
    const thread = fixtureThread('proof', 'Studio correspondence')
    const date = new Date(2026, 6, 12, 23, 50).getTime()
    thread.messages![0]!.date = date
    const clock = vi.spyOn(Date, 'now').mockReturnValue(date)
    const { container, updateProps } = await setup('proof', {}, thread)
    const stamp = container.querySelector('time.MessagePane-datetime')!
    expect(stamp.textContent).toBe(formatListDate(date, date))
    const tomorrow = new Date(2026, 6, 13, 0, 5).getTime()
    clock.mockReturnValue(tomorrow)
    updateProps({ summary: { headline: 'Updated summary' } })
    expect(stamp.textContent).toBe(formatListDate(date, tomorrow))
  })
  it('shares email fonts on document load and subsequent theme changes', () => {
    const sync = vi.spyOn(themeKit, 'syncEmailFonts')
    const tree = (theme: 'snow' | 'carbon') => (
      <themeKit.ThemeProvider setting={theme} root={document.createElement('div')}>
        <EmailFrame html="<p>Hello</p>" files={[]} blocked dark={false}
          title="Message" onFocus={vi.fn()} onPreview={vi.fn()} onLinkHover={vi.fn()} />
      </themeKit.ThemeProvider>
    )
    const { container, rerender } = render(tree('snow'))
    const frame = container.querySelector('iframe')!
    expect(sync).not.toHaveBeenCalled()
    fireEvent.load(frame)
    expect(sync).toHaveBeenCalledTimes(1)
    rerender(tree('carbon'))
    expect(sync).toHaveBeenCalledTimes(2)
    fireEvent.load(frame)
    expect(sync).toHaveBeenCalledTimes(3)
    expect(sync).toHaveBeenLastCalledWith(frame)
  })
  it('refits a wide message for column, content-height and image changes', () => {
    const callbacks = new Map<Element, () => void>()
    vi.spyOn(globalThis, 'ResizeObserver').mockImplementation(function (callback) {
      const observer: ResizeObserver = {
        observe: element => callbacks.set(element, () => callback([], observer)),
        unobserve: element => callbacks.delete(element),
        disconnect: () => {},
      }
      return observer
    })
    const { container } = render(
      <EmailFrame html="<p>Newsletter</p>" files={[]} blocked dark={false}
        title="Newsletter" onFocus={vi.fn()} onPreview={vi.fn()} onLinkHover={vi.fn()} />,
    )
    const frame = container.querySelector('iframe')!
    let column = 640
    Object.defineProperty(container, 'clientWidth', { get: () => column })
    const body = frame.contentDocument!.body
    const heightAtWidth: string[] = []
    const measureHeight = body.getBoundingClientRect.bind(body)
    vi.spyOn(body, 'getBoundingClientRect').mockImplementation(() => {
      heightAtWidth.push(frame.style.width)
      return measureHeight()
    })
    const width = vi.fn(() => 960)
    Object.defineProperty(body, 'scrollWidth', { get: width })
    fireEvent.load(frame)
    const resize = callbacks.get(container)!
    resize()
    expect(frame.style.width).toBe('960px')
    expect(heightAtWidth[0]).toBe('960px')
    expect(width).toHaveBeenCalledTimes(1)
    width.mockClear()
    fireEvent.load(frame.contentDocument!.head.querySelector('style')!)
    expect(width).not.toHaveBeenCalled()
    resize()
    expect(width).not.toHaveBeenCalled()

    column = 500
    width.mockReturnValue(600)
    resize()
    expect(frame.style.width).toBe('500px')
    expect(body.style.zoom).toBe(String(500 / 600))
    frame.style.height = '80px'
    width.mockReturnValue(960)
    resize()
    expect(frame.style.width).toBe('960px')
    width.mockReturnValue(400)
    fireEvent.load(body.appendChild(frame.contentDocument!.createElement('img')))
    expect(frame.classList.contains('hasWideEmailContent')).toBe(false)
    expect(frame.style.width).toBe('500px')
  })
  it('renders email in the applied document color mode and updates the open message on a switch', async () => {
    const { container } = await setup()
    const frame = container.querySelector('iframe.SandboxedRender')!
    const previous = document.body.dataset.originMode
    try {
      document.body.dataset.originMode = 'dark'
      await waitFor(() => expect(frame.classList.contains('isDark')).toBe(true))
      expect(frame.getAttribute('srcdoc')).toContain('class="uh-dark"')
      document.body.dataset.originMode = 'light'
      await waitFor(() => expect(frame.classList.contains('isDark')).toBe(false))
      expect(frame.getAttribute('srcdoc')).not.toContain('class="uh-dark"')
    } finally {
      if (previous) document.body.dataset.originMode = previous
      else delete document.body.dataset.originMode
    }
  })
  it.each([
    ['read conversation', 12, -1, -1, 308, 0],
    ['reader already positioned', 12, -1, -1, 308, 80],
    ['first unread', 12, 8, -1, 176, 0],
    ['draft', 12, -1, 7, 132, 0],
    ['short conversation', 4, -1, -1, 0, 0],
  ] as const)('positions a %s once on entry', async (_, count, unread, draft, offset, priorScroll) => {
    const notifications = new Map<Element, () => void>()
    vi.spyOn(globalThis, 'ResizeObserver').mockImplementation(function (callback) {
      const elements = new Set<Element>()
      const observer: ResizeObserver = {
        observe(el) {
          elements.add(el)
          notifications.set(el, () => callback([], observer))
        },
        unobserve: el => notifications.delete(el),
        disconnect: () => elements.forEach(el => notifications.delete(el)),
      }
      return observer
    })
    const thread = fixtureThread('proof', 'Reader position')
    const base = thread.messages![0]!
    thread.messages = Array.from({ length: count }, (_, i) => ({
      ...base, id: 'row-' + i, isUnread: i === unread, isDraft: i === draft,
    }))
    const { container, updateProps } = await setup('proof', {}, thread)
    const pane = container.querySelector('.ThreadPane-messages')!
    expect(pane.scrollTop).toBe(0)
    expect(pane.classList.contains('isScrolled')).toBe(offset !== 0)
    expect(notifications.has(pane)).toBe(offset !== 0)
    pane.scrollTop = priorScroll
    notifications.get(pane)?.()
    expect(notifications.has(pane)).toBe(false)
    expect(pane.scrollTop).toBe(priorScroll || offset)
    pane.scrollTop = 11
    updateProps({ summary: { headline: 'Updated summary' } })
    expect(pane.scrollTop).toBe(11)
  })
  it('opens unread messages and drafts, retaining them after the automatic mark-read. The last message stays expanded.', async () => {
    const t = fixtureThread('proof', 'Unread thread')
    t.messages![1]!.isUnread = true
    t.messages![2]!.isDraft = true
    t.messages![2]!.labelIds.push('DRAFT')
    const { container, ref } = await setup('proof', {}, t)
    expect(container.querySelectorAll('.MessagePane-expanded')).toHaveLength(3)
    act(() => ref.current!.lastMessage())
    act(() => ref.current!.collapse())
    expect(container.querySelectorAll('.MessagePane-expanded')).toHaveLength(3)
    act(() => ref.current!.toggleAll())
    expect(container.querySelectorAll('.MessagePane-expanded')).toHaveLength(6)
    act(() => ref.current!.toggleAll())
    expect(container.querySelectorAll('.MessagePane-expanded')).toHaveLength(2)
  })
  it('waits for the mute label job and recovers a terminal failure', async () => {
    const { ref, post, runtime } = await setup()
    const box = runtime.mailbox(account.id)
    const name = '[Superhuman]/Muted'
    post.mockResolvedValueOnce({ id: 'label-job' })
    act(() => ref.current!.mute())
    await waitFor(() => expect(box.state.queue['label-job']).toBeDefined())
    expect(post).not.toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ type: 'modifyLabels' }))
    act(() => runtime.modifiers.status({
      type: 'modifier.status', id: 'label-job', status: 'failed', error: 'internal',
    }))
    const [failure] = box.state.retryableErrors
    expect(failure?.message).toBe('Sorry! Failed to create label.')
    expect(box.state.error).toBeUndefined()
    expect(box.state.labels.some((l) => l.name === name)).toBe(false)
    const stop = runtime.bus.subscribe((e) => {
      if (e.type === 'modifier.status') runtime.modifiers.status(e)
    })
    try {
      await act(async () => { await failure!.retry() })
      expect(post).toHaveBeenCalledWith(expect.any(String), {
        type: 'modifyLabels', accountId: account.id, threadIds: ['proof'],
        add: [name], remove: ['INBOX'],
      })
    } finally {
      stop()
    }
  })
  it('formats group, self and condensed recipient names', () => {
    const m = fixtureThread('proof', 'test').messages![0]!
    expect(expandedParticipants(m, [account.email], false)).toEqual({ full: 'Maya Lin', condensed: 'Maya Lin' })
    expect(expandedParticipants(m, [account.email], true)).toEqual({
      full: 'Maya Lin to Me, Ben Ortiz',
      condensed: 'Maya Lin to Me +1',
    })
    const self = { ...m, from: m.to[0]!, cc: [] }
    expect(expandedParticipants(self, [account.email], false).full).toBe(
      'Note to self',
    )
    expect(
      expandedParticipants({ ...self, bcc: self.to }, [account.email], false).full,
    ).toBe('Me to Bcc: Me')
  })
  it('starts resolving reply-all recipients when a collapsed message expands', async () => {
    const build = vi.spyOn(replyModel, 'buildReplyRecipients')
    const { container, thread } = await setup()
    const first = thread.messages![0]!
    const row = container.querySelector<HTMLElement>(`article[data-message-id="${first.id}"]`)!
    expect(row.querySelector('.MessagePane-from')?.textContent).toBe('Maya Lin')
    expect(build.mock.calls.some(([message]) => message.id === first.id)).toBe(false)
    fireEvent.click(within(row).getByRole('button'))
    expect(build.mock.calls.some(([message]) => message.id === first.id)).toBe(true)
    expect(within(row).getByRole('button', { name: 'Reply all' })).toBeTruthy()
  })
  it('reuses the expanded recipient header when opening details, and refreshes it after an alias change', async () => {
    const build = vi.spyOn(replyModel, 'buildReplyRecipients')
    const { container, ref, runtime } = await setup('proof', { markRead: false })
    const card = container.querySelector<HTMLElement>('.MessagePane-expanded')!
    const label = card.querySelector('.MessageParticipantList-full')!
    const initial = label.textContent
    const calls = build.mock.calls.length
    act(() => ref.current!.toggleDetails())
    expect(build).toHaveBeenCalledTimes(calls)
    const message = runtime.mailbox(account.id).state.messages[ref.current!.messageId]!
    act(() => runtime.accounts.setState({
      items: [{ ...account, aliases: [{ email: message.from.email, name: 'Alias' }] }],
    }))
    expect(label.textContent).not.toBe(initial)
    expect(label.textContent).toMatch(/^Me/)
    expect(build.mock.calls.length).toBeGreaterThan(calls)
  })
  it('shows message-specific reply actions and places read receipts outside the card body', async () => {
    const thread = fixtureThread('proof', 'Group thread')
    // This message is a direct reply within a conversation that has other participants.
    thread.messages![0]!.cc = []
    const { container, ref } = await setup('proof', {
      messageStatus: () => ({ readStatus: 'Opened at least once', openedBy: ['Maya', 'Ben'] }),
    }, thread)
    const last = container.querySelector<HTMLElement>('article:last-of-type')!
    expect(within(last).getByRole('button', { name: 'Reply all' })).toBeTruthy()
    expect(last.querySelector('.MessagePane-from .ReadStatus')).toBeTruthy()
    expect(last.querySelector('.MessagePane-expanded + .MessageFooterIndicators')?.textContent)
      .toContain('Opened by Maya and Ben')
    act(() => {
      ref.current!.firstMessage()
    })
    act(() => ref.current!.expand())
    const first = container.querySelector<HTMLElement>('article')!
    expect(within(first).queryByRole('button', { name: 'Reply all' })).toBeNull()
    expect(within(first).getByRole('button', { name: 'Forward' })).toBeTruthy()
    expect(within(first).queryByRole('button', { name: 'Star message' })).toBeNull()
    act(() => ref.current!.toggleDetails())
    expect(within(first).getByRole('button', { name: 'Star message' })).toBeTruthy()
  })
  it('shows address details and cycles trimmed content via keyboard', async () => {
    await setup()
    fireEvent.keyDown(window, { key: 'H', shiftKey: true })
    const details = screen.getByRole('region', { name: 'Message details' })
    expect(within(details).getByText('Cc')).toBeTruthy()
    expect(details.textContent).toContain('<maya@fieldwork.example>')
    fireEvent.keyDown(window, { key: 'o' })
    expect(screen.getByTitle('Trimmed content').getAttribute('sandbox')).toBe(
      'allow-same-origin',
    )
    fireEvent.click(screen.getByLabelText('Show trimmed content'))
    expect(screen.queryByTitle('Trimmed content')).toBeNull()
  })
  it('keeps remote images blocked until requested and persists the address in mailbox preferences', async () => {
    await setup('newsletter')
    const frame = screen.getByTitle('Message from Sunday Editions')
    expect(frame.getAttribute('srcdoc')).not.toContain(
      'https://images.unsplash.com/',
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Always show from sender' }),
    )
    expect(frame.getAttribute('srcdoc')).toContain(
      'https://images.unsplash.com/',
    )
    expect(
      JSON.parse(localStorage.getItem('ultrahuman.ui')!).threadImageSenders
        .atelier,
    ).toContain('letters@sunday.example')
    cleanup()
    await setup('newsletter')
    expect(screen.queryByRole('button', { name: 'Show images' })).toBeNull()
    preferences.setState(
      Object.assign({}, preferences.getState(), { threadImageSenders: {} }),
    )
  })
  it('moves keyboard focus and mounts the inline form in its target card', async () => {
    const { ref, container } = await setup('proof', {
      renderInlineCompose: (i) => <textarea aria-label={i.kind} />,
    })
    fireEvent.keyDown(window, { key: 'p' })
    expect(ref.current!.messageId).toBe('proof-4')
    fireEvent.keyDown(window, { key: 'a' })
    const form = screen.getByRole('textbox', { name: 'replyAll' })
    expect(form.closest('article')?.dataset.messageId).toBe('proof-4')
    fireEvent.keyDown(form, { key: 'n' })
    expect(ref.current!.messageId).toBe('proof-4')
    act(() => ref.current!.dismissCompose())
    fireEvent.keyDown(window, { key: 'n' })
    expect(ref.current!.messageId).toBe('proof-5')
    expect(container.querySelector('textarea')).toBeNull()
  })
  it('keeps other projected drafts editable when a reply is already mounted', async () => {
    const thread = fixtureThread('proof', 'Drafts')
    const parent = thread.messages!.at(-1)!
    for (const id of ['one', 'two']) {
      thread.messages!.push({ ...parent, id: 'local:' + id, isDraft: true, labelIds: ['DRAFT'], cc: [], bcc: [], to: [{ email: id + '@example.com' }] })
    }
    const resume = vi.fn()
    const { container, ref, updateProps } = await setup('proof', {
      inlineDraftId: 'one',
      renderInlineCompose: () => <textarea aria-label="Editor" />,
      onComposeIntent: resume,
    }, thread)
    act(() => ref.current!.reply(parent.id))
    expect(container.querySelector('[data-message-id="local:one"]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Draft to two@example.com' }))
    updateProps({ inlineDraftId: 'two' })
    expect(screen.queryByRole('button', { name: 'Draft to two@example.com' })).toBeNull()
    expect(resume).toHaveBeenLastCalledWith(expect.objectContaining({ draftId: 'two' }))
    expect(screen.getByRole('textbox').closest('[data-message-id]')?.getAttribute('data-message-id')).toBe('local:two')
    expect(screen.getByRole('button', { name: 'Draft to one@example.com' })).toBeTruthy()
  })
  it('hides the reply and its divider together while discard is pending', async () => {
    const { ref, container } = await setup('proof', {
      inlineComposeHidden: true,
      renderInlineCompose: () => <textarea aria-label="Reply" />,
    })
    act(() => ref.current!.reply())
    const slot = container.querySelector('.MessagePane-inlineCompose[hidden]')
    expect(slot?.querySelector('textarea')).toBeTruthy()
    expect(slot?.querySelector('.MessagePane-composeFormSeparator')).toBeTruthy()
    expect(container.querySelector('.MessagePane-expanded.hasComposeForm')).toBeNull()
  })
  it('archives with an undo ticket and emits completion after submission', async () => {
    const completed = vi.fn()
    const { post } = await setup('proof', {
      onThreadActionCompleted: completed,
    })
    fireEvent.keyDown(window, { key: 'e' })
    await waitFor(() =>
      expect(completed).toHaveBeenCalledWith(
        'archive',
        expect.objectContaining({ canUndo: true }),
        'Marked as Done.',
      ),
    )
    expect(post).toHaveBeenCalledWith('/api/atelier/modifiers', {
      type: 'modifyLabels',
      accountId: 'atelier',
      threadIds: ['proof'],
      add: [],
      remove: ['INBOX'],
    })
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() =>
      expect(
        post.mock.calls.some(([, m]) =>
          JSON.stringify(m).includes('"add":["INBOX"]'),
        ),
      ).toBe(true),
    )
  })
  it('reuses quote parts and splits the replacement message after a body update', () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const message = thread.messages![0]!
    const mailbox = previewRuntime([thread]).mailbox(message.accountId)
    const split = vi.spyOn(mailRender, 'splitQuotedHtml')
    const parts = bodyParts(message, mailbox)
    expect(bodyParts({ ...message }, mailbox)).toBe(parts)
    expect(split).toHaveBeenCalledTimes(1)
    const updated = {
      ...message,
      bodyHtml: '<p>Updated</p><div class="gmail_quote">Earlier</div>',
    }
    expect(bodyParts(updated, mailbox)).toMatchObject({
      visible: '<p>Updated</p>',
      quoted: '<div class="gmail_quote">Earlier</div>',
    })
    expect(split).toHaveBeenCalledTimes(2)
    const plain = { ...updated, bodyHtml: undefined, bodyText: 'Current note' }
    const plainParts = bodyParts(plain, mailbox)
    expect(plainParts.visible).toContain('Current note')
    const otherMailbox = previewRuntime([thread]).mailbox(message.accountId)
    expect(bodyParts(plain, otherMailbox)).not.toBe(plainParts)
    expect(bodyParts({ ...plain, bodyText: 'Next note' }, mailbox).visible).toContain('Next note')
  })
  it('retains a prepared body across sibling reads and discards stale worker updates', () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const message = { ...thread.messages![0]!, bodyHtml: '<p>Newsletter</p>'.repeat(2500) }
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
    Object.defineProperty(globalThis, 'Worker', { configurable: true, value: vi.fn(function () { return worker }) })
    try {
      const split = vi.spyOn(mailRender, 'splitQuotedHtml')
      const parts = { visible: message.bodyHtml, quoted: '' }
      const controller = new AbortController()
      prepareBodyParts([message], mailbox, controller.signal)
      expect(worker.postMessage).toHaveBeenCalledWith({
        body: { bodyHtml: message.bodyHtml }, attachments: [], scanBodyLinks: false, blocked: true, dark: document.body.dataset.originMode === 'dark',
      })
      controller.abort()
      expect(worker.terminate).toHaveBeenCalledTimes(1)
      worker.onmessage({ data: { parts } })
      expect(bodyParts(message, mailbox)).toEqual(expect.objectContaining(parts))
      expect(split).toHaveBeenCalledTimes(1)

      const updated = { ...message, bodyHtml: message.bodyHtml + '<p>New</p>' }
      const current = new AbortController()
      prepareBodyParts([updated], mailbox, current.signal)
      const fresh = { visible: updated.bodyHtml, quoted: '', hasBlockedImages: false }
      worker.onmessage({ data: { parts: fresh } })
      expect(bodyParts(updated, mailbox)).toBe(fresh)
      const preparedDocument = { blocked: true, dark: false, srcDoc: 'prepared document' }
      worker.onmessage({ data: { preparedDocument } })
      const earlier = { ...message, id: 'earlier', bodyHtml: '<p>Earlier unread note</p>' }
      expect(bodyParts(earlier, mailbox).visible).toBe(earlier.bodyHtml)
      expect(bodyParts(updated, mailbox)).toEqual({ ...fresh, preparedDocument })
      expect(split).toHaveBeenCalledTimes(2)

      prepareBodyParts([message], mailbox, current.signal)
      worker.onmessage({ data: { parts } })
      const replacement = { ...updated, bodyHtml: '<p>Replacement</p>' }
      const newParts = bodyParts(replacement, mailbox)
      worker.onmessage({ data: { preparedDocument } })
      expect(bodyParts(replacement, mailbox)).toBe(newParts)
      expect(newParts.preparedDocument).toBeUndefined()
      expect(split).toHaveBeenCalledTimes(3)
    } finally {
      if (prior) Object.defineProperty(globalThis, 'Worker', prior)
      else Reflect.deleteProperty(globalThis, 'Worker')
    }
  })
  it('retries a partial prefetch on rehighlight until the final metadata arrives', () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const bodyHtml = '<a href="https://letters.example">Archive</a>'.repeat(1000)
    const message = { ...thread.messages![0]!, bodyHtml, listUnsubscribe: undefined }
    const makeWorker = vi.fn(function () { return { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() } })
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
    Object.defineProperty(globalThis, 'Worker', { configurable: true, value: makeWorker })
    try {
      const parts = { visible: bodyHtml, quoted: '' }
      const preparedDocument = { blocked: true, dark: false, srcDoc: 'prepared' }
      for (const stage of ['parts', 'document', 'finished']) {
        const controller = new AbortController()
        prepareBodyParts([message], mailbox, controller.signal)
        const worker = makeWorker.mock.results.at(-1)!.value
        worker.onmessage({ data: { parts } })
        if (stage === 'finished')
          expect(bodyParts(message, mailbox).preparedDocument).toBe(preparedDocument)
        if (stage !== 'parts') worker.onmessage({ data: { preparedDocument } })
        if (stage === 'finished') worker.onmessage({ data: { bodyHasUnsubscribe: false } })
        controller.abort()
      }
      expect(makeWorker).toHaveBeenCalledTimes(3)
      expect(bodyParts(message, mailbox)).toEqual({ ...parts, preparedDocument, bodyHasUnsubscribe: false })
      prepareBodyParts([message], mailbox, new AbortController().signal)
      expect(makeWorker).toHaveBeenCalledTimes(3)
    } finally {
      if (prior) Object.defineProperty(globalThis, 'Worker', prior)
      else Reflect.deleteProperty(globalThis, 'Worker')
    }
  })
  it('uses spare prefetch capacity for the first expanded unread body before a short reply', () => {
    const thread = fixtureThread('prefetch', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const large = { ...thread.messages![0]!, isUnread: true, isDraft: false, bodyHtml: 'newsletter'.repeat(4000) }
    const reply = { ...large, id: 'reply', isUnread: false, bodyHtml: 'Thanks!' }
    const skipped = [
      { ...large, isUnread: false },
      { ...large, labelIds: ['TRASH'] },
      { ...large, isDraft: true },
    ]
    const postMessage = vi.fn()
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
    Object.defineProperty(globalThis, 'Worker', { configurable: true, value: vi.fn(function () { return { postMessage } }) })
    try {
      const signal = new AbortController().signal
      prepareBodyParts([...skipped, reply], mailbox, signal)
      expect(postMessage).not.toHaveBeenCalled()
      prepareBodyParts([...skipped, large, reply], mailbox, signal)
      expect(postMessage).toHaveBeenCalledTimes(1)
      expect(postMessage).toHaveBeenCalledWith(expect.objectContaining({ body: { bodyHtml: large.bodyHtml } }))
      const latest = { ...reply, bodyHtml: 'latest edition'.repeat(4000) }
      prepareBodyParts([large, latest], mailbox, signal)
      expect(postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ body: { bodyHtml: latest.bodyHtml } }))
    } finally {
      if (prior) Object.defineProperty(globalThis, 'Worker', prior)
      else Reflect.deleteProperty(globalThis, 'Worker')
    }
  })
  it.each([false, true])('prefetches just the collapsed body link result (%s) behind a short reply', (hasLink) => {
    const thread = fixtureThread('collapsed', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const bodyHtml = '<a href="https://letters.example">Read online</a>'.repeat(1000)
    const newsletter = { ...thread.messages![0]!, isUnread: false, listUnsubscribe: undefined, bodyHtml }
    const reply = { ...newsletter, id: 'reply', bodyHtml: '<p>Thanks!</p>' }
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
    vi.stubGlobal('Worker', vi.fn(function () { return worker }))
    try {
      const signal = new AbortController().signal
      prepareBodyParts([newsletter, { ...reply, listUnsubscribe: '<mailto:leave@example.org>' }], mailbox, signal)
      expect(worker.postMessage).not.toHaveBeenCalled()
      const cancelled = new AbortController()
      prepareBodyParts([newsletter, reply], mailbox, cancelled.signal)
      cancelled.abort()
      worker.onmessage({ data: { bodyHasUnsubscribe: !hasLink } })
      prepareBodyParts([newsletter, reply], mailbox, signal)
      expect(worker.postMessage).toHaveBeenCalledTimes(2)
      expect(worker.postMessage).toHaveBeenLastCalledWith({ linkScanHtml: bodyHtml })
      worker.onmessage({ data: { bodyHasUnsubscribe: hasLink } })
      const detect = vi.spyOn(mailRender, 'findUnsubscribe')
      expect(hasUnsubscribe(newsletter, mailbox)).toBe(hasLink)
      expect(hasUnsubscribe({ ...newsletter, listUnsubscribe: '<mailto:leave@example.org>' }, mailbox)).toBe(true)
      prepareBodyParts([newsletter, reply], mailbox, signal)
      expect(worker.postMessage).toHaveBeenCalledTimes(2)
      expect(detect.mock.calls.every(([input]) => !input.bodyHtml)).toBe(true)
      const updated = { ...newsletter, bodyHtml: '<a href="https://letters.example/out">Unsubscribe</a>' }
      expect(hasUnsubscribe(updated, mailbox)).toBe(true)
      expect(detect).toHaveBeenCalledWith({ bodyHtml: updated.bodyHtml })
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('prepares individually short editions when their combined link scans are large', () => {
    const thread = fixtureThread('digest', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const html = '<a href="https://example.org/archive">View edition</a>'.repeat(400)
    const older = { ...thread.messages![0]!, isUnread: false, listUnsubscribe: undefined, bodyHtml: html + 'Older' }
    const newer = { ...older, id: 'newer', bodyHtml: html + 'Newer' }
    const reply = { ...older, id: 'reply', bodyHtml: '<p>Thanks!</p>' }
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
    vi.stubGlobal('Worker', vi.fn(function () { return worker }))
    try {
      const signal = new AbortController().signal
      prepareBodyParts([older, reply], mailbox, signal)
      prepareBodyParts([older, { ...newer, listUnsubscribe: '<https://example.org/out>' }, reply], mailbox, signal)
      expect(worker.postMessage).not.toHaveBeenCalled()
      prepareBodyParts([older, newer, reply], mailbox, signal)
      expect(worker.postMessage).toHaveBeenLastCalledWith({ linkScanHtml: newer.bodyHtml })
      worker.onmessage({ data: { bodyHasUnsubscribe: false } })
      expect(worker.postMessage).toHaveBeenLastCalledWith({ linkScanHtml: older.bodyHtml })
      worker.onmessage({ data: { bodyHasUnsubscribe: false } })
      const detect = vi.spyOn(mailRender, 'findUnsubscribe')
      expect(hasUnsubscribe({ ...older }, mailbox)).toBe(false)
      expect(hasUnsubscribe({ ...newer }, mailbox)).toBe(false)
      expect(detect.mock.calls.every(([message]) => !message.bodyHtml)).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('continues past a collapsed link miss, reuses the results and resumes after cancellation', () => {
    const thread = fixtureThread('collapsed', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const edition = (id: string) => ({
      ...thread.messages![0]!, id, isUnread: false, listUnsubscribe: undefined,
      bodyHtml: ('<p><a href="https://letters.example">' + id + '</a></p>').repeat(1200),
    })
    const older = edition('Unsubscribe')
    const newer = edition('Archive')
    const reply = { ...newer, id: 'reply', bodyHtml: 'Thanks!' }
    const messages = [edition('earliest'), older, newer, reply]
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
    const createWorker = vi.fn(function () { return worker })
    vi.stubGlobal('Worker', createWorker)
    try {
      const controller = new AbortController()
      prepareBodyParts(messages, mailbox, controller.signal)
      worker.onmessage({ data: { bodyHasUnsubscribe: false } })
      expect(worker.postMessage.mock.calls).toEqual([
        [{ linkScanHtml: newer.bodyHtml }], [{ linkScanHtml: older.bodyHtml }],
      ])
      expect(createWorker).toHaveBeenCalledTimes(1)
      controller.abort()
      worker.onmessage({ data: { bodyHasUnsubscribe: false } })
      prepareBodyParts(messages, mailbox, new AbortController().signal)
      expect(worker.postMessage).toHaveBeenCalledTimes(3)
      expect(worker.postMessage).toHaveBeenLastCalledWith({ linkScanHtml: older.bodyHtml })
      worker.onmessage({ data: { bodyHasUnsubscribe: true } })
      const detect = vi.spyOn(mailRender, 'findUnsubscribe')
      expect(hasUnsubscribe({ ...older }, mailbox)).toBe(true)
      expect(hasUnsubscribe({ ...newer }, mailbox)).toBe(false)
      expect(detect.mock.calls.every(([message]) => !message.bodyHtml)).toBe(true)
      prepareBodyParts(messages, mailbox, new AbortController().signal)
      expect(createWorker).toHaveBeenCalledTimes(2)
      expect(worker.postMessage).toHaveBeenCalledTimes(3)
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it.each([true, false])('continues a prepared document’s worker only when older link metadata is needed (latest match: %s)', (latestMatch) => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const newsletter = { ...thread.messages![0]!, listUnsubscribe: undefined,
      bodyHtml: '<a href="https://example.org">Manage preferences</a>'.repeat(1000) }
    const reply = { ...newsletter, id: 'reply',
      bodyHtml: '<p>Thanks</p>'.repeat(3000) + '<a href="https://example.org">Archive</a>' }
    const messages = [newsletter, reply]
    const makeWorker = vi.fn(function () { return { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() } })
    vi.stubGlobal('Worker', makeWorker)
    try {
      const controller = new AbortController()
      prepareBodyParts(messages, mailbox, controller.signal)
      const worker = makeWorker.mock.results[0]!.value
      worker.onmessage({ data: { parts: { visible: reply.bodyHtml, quoted: '' } } })
      worker.onmessage({ data: { preparedDocument: { srcDoc: 'prepared', dark: false, blocked: true } } })
      expect(worker.postMessage).toHaveBeenCalledTimes(1)
      worker.onmessage({ data: { bodyHasUnsubscribe: latestMatch } })
      expect(makeWorker).toHaveBeenCalledTimes(1)
      if (latestMatch) {
        expect(worker.postMessage).toHaveBeenCalledTimes(1)
        expect(worker.terminate).toHaveBeenCalledOnce()
        return
      }
      expect(worker.postMessage).toHaveBeenLastCalledWith({ linkScanHtml: newsletter.bodyHtml })
      controller.abort()
      worker.onmessage({ data: { bodyHasUnsubscribe: false } })
      prepareBodyParts(messages, mailbox, new AbortController().signal)
      const retry = makeWorker.mock.results[1]!.value
      expect(retry.postMessage.mock.calls).toEqual([[{ linkScanHtml: newsletter.bodyHtml }]])
      retry.onmessage({ data: { bodyHasUnsubscribe: true } })
      const detect = vi.spyOn(mailRender, 'findUnsubscribe')
      expect(hasUnsubscribe(newsletter, mailbox)).toBe(true)
      expect(hasUnsubscribe(reply, mailbox)).toBe(false)
      expect(detect.mock.calls.every(([input]) => !input.bodyHtml)).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('skips the worker scan already completed by immediate Enter', () => {
    const thread = fixtureThread('collapsed', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const edition = { ...thread.messages![0]!, isUnread: false, listUnsubscribe: undefined,
      bodyHtml: '<p>Newsletter</p>'.repeat(2400) + '<a href="https://letters.example/out">Unsubscribe</a>' }
    const newer = { ...edition, id: 'newer', bodyHtml: '<a href="https://letters.example">Archive</a>'.repeat(1000) }
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
    vi.stubGlobal('Worker', vi.fn(function () { return worker }))
    try {
      prepareBodyParts([edition, newer, { ...newer, id: 'reply', bodyHtml: 'Thanks!' }], mailbox, new AbortController().signal)
      expect(hasUnsubscribe(edition, mailbox)).toBe(true)
      worker.onmessage({ data: { bodyHasUnsubscribe: false } })
      expect(worker.postMessage.mock.calls).toEqual([[{ linkScanHtml: newer.bodyHtml }]])
      expect(worker.terminate).toHaveBeenCalledOnce()
      edition.bodyHtml = newer.bodyHtml
      expect(hasUnsubscribe(edition, mailbox)).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('bounds earlier link lookups and reuses a result only for the same body', () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const message = thread.messages![0]!
    const archive = '<a href="https://letters.example/archive">Archive</a>'
    const leave = '<a href="https://letters.example/leave">Unsubscribe</a>'
    const messages = [archive.repeat(26), archive.repeat(24) + leave, leave].map((bodyHtml, i) => ({
      ...message, id: String(i), bodyHtml, listUnsubscribe: undefined,
    }))
    const detect = vi.spyOn(mailRender, 'findUnsubscribe')
    expect(hasEarlierUnsubscribe(messages, 2, mailbox)).toBe(false)
    expect(detect.mock.calls.filter(([input]) => input.bodyHtml)).toEqual([[{ bodyHtml: messages[0]!.bodyHtml }]])
    expect(hasEarlierUnsubscribe(messages, 2, mailbox)).toBe(true)
    messages[1]!.bodyHtml = archive
    expect(hasEarlierUnsubscribe(messages, 2, mailbox)).toBe(false)
    expect(hasEarlierUnsubscribe(messages, 3, mailbox)).toBe(true)
  })
  it.each([
    ['header', 'pending'], ['header', 'match'], ['header', 'miss'], ['header', 'worker error'],
    ['body', 'match'], ['body', 'miss'],
  ])(
    'shows the guaranteed unsubscribe action from an earlier %s and confirms the newest eligible sender (%s)',
    async (guarantee, result) => {
      const thread = fixtureThread('newsletter', 'Bulletin')
      const welcome = thread.messages![0]!
      const earlierBody = guarantee === 'body'
      if (earlierBody) {
        welcome.listUnsubscribe = undefined
        welcome.bodyHtml = '<a href="https://sunday.example/leave">Manage preferences</a>'
      }
      const edition = {
        ...welcome, id: 'edition', from: { name: 'Later edition', email: 'later@example.org' },
        listUnsubscribe: undefined,
        bodyHtml: '<p>Newsletter</p>'.repeat(2400) +
          '<a href="https://example.org/leave">Manage preferences</a>',
      }
      thread.messages!.push(edition, { ...edition, id: 'reply', bodyHtml: '<p>Thanks!</p>' })
      const worker = { postMessage: vi.fn(), terminate: vi.fn(), onerror: vi.fn(), onmessage: vi.fn() }
      const original = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
      Object.defineProperty(globalThis, 'Worker', { configurable: true, value: vi.fn(function () { return worker }) })
      try {
        const detect = vi.spyOn(mailRender, 'findUnsubscribe')
        const { ref } = await setup(thread.id, {}, thread)
        expect(worker.postMessage).toHaveBeenCalledWith({ linkScanHtml: edition.bodyHtml })
        expect(detect.mock.calls.filter(([message]) => message.bodyHtml)).toEqual(
          earlierBody ? [[{ bodyHtml: welcome.bodyHtml }]] : [],
        )
        const button = screen.getByRole('button', { name: 'Unsubscribe' })
        if (result === 'worker error') act(() => worker.onerror())
        else if (result !== 'pending') act(() => worker.onmessage({ data: { bodyHasUnsubscribe: result === 'match' } }))
        expect(screen.getByRole('button', { name: 'Unsubscribe' })).toBe(button)
        act(() => ref.current!.unsubscribe())
        expect(screen.getByRole('dialog').textContent).toContain(
          result === 'miss' ? 'unsubscribe from Sunday Editions?' : 'unsubscribe from Later edition?',
        )
        if (result !== 'pending') expect(worker.terminate).toHaveBeenCalled()
      } finally {
        if (original) Object.defineProperty(globalThis, 'Worker', original)
        else Reflect.deleteProperty(globalThis, 'Worker')
      }
    },
  )
  it('prepares large text-only messages and prioritizes HTML for multipart mail', () => {
    const thread = fixtureThread('plain', 'Minutes')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const bodyText = 'Meeting minutes\n'.repeat(3000) + '> Last meeting'
    const message = { ...thread.messages![0]!, bodyHtml: undefined, bodyText }
    const worker = { postMessage: vi.fn(), terminate: vi.fn() }
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
    Object.defineProperty(globalThis, 'Worker', { configurable: true, value: vi.fn(function () { return worker }) })
    try {
      const signal = new AbortController().signal
      prepareBodyParts([{ ...message, bodyHtml: '<p>Minutes</p>' }], mailbox, signal)
      expect(worker.postMessage).not.toHaveBeenCalled()
      prepareBodyParts([message], mailbox, signal)
      expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({
        body: { bodyText }, attachments: [], scanBodyLinks: false,
      }))
    } finally {
      if (prior) Object.defineProperty(globalThis, 'Worker', prior)
      else Reflect.deleteProperty(globalThis, 'Worker')
    }
  })
  it.each([true, false])('uses the prepared body-only unsubscribe result (%s) with current headers', (hasLink) => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const message = {
      ...thread.messages![0]!,
      listUnsubscribe: '<invalid>',
      bodyHtml: '<p>Edition</p>'.repeat(3000) +
        '<a href="https://letters.example/leave">' + (hasLink ? 'Manage preferences' : 'Archive') + '</a>',
    }
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
    Object.defineProperty(globalThis, 'Worker', { configurable: true, value: vi.fn(function () { return worker }) })
    try {
      prepareBodyParts([message], mailbox, new AbortController().signal)
      expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ scanBodyLinks: true }))
      worker.onmessage({ data: { parts: { visible: message.bodyHtml, quoted: '' } } })
      worker.onmessage({ data: { preparedDocument: { blocked: true, dark: false, srcDoc: 'prepared' } } })
      expect(worker.terminate).not.toHaveBeenCalled()
      worker.onmessage({ data: { bodyHasUnsubscribe: hasLink } })
      expect(worker.terminate).toHaveBeenCalledTimes(1)
      const detect = vi.spyOn(mailRender, 'findUnsubscribe')
      expect(hasUnsubscribe({ ...message }, mailbox)).toBe(hasLink)
      expect(hasUnsubscribe({ ...message, listUnsubscribe: '<mailto:leave@example.org>' }, mailbox)).toBe(true)
      expect(detect.mock.calls.every(([input]) => !input.bodyHtml)).toBe(true)
      const updated = { ...message, bodyHtml: '<a href="https://letters.example">Read online</a>' }
      expect(hasUnsubscribe(updated, mailbox)).toBe(false)
      expect(detect).toHaveBeenCalledWith({ bodyHtml: updated.bodyHtml })
    } finally {
      if (prior) Object.defineProperty(globalThis, 'Worker', prior)
      else Reflect.deleteProperty(globalThis, 'Worker')
    }
  })
  it.each([true, false])('reuses the prepared image-bar result (%s)', async (remote) => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const visible = remote
      ? '<img src="https://images.example/photo">'
      : '<p style="color:red">No image</p>'
    thread.messages![0]!.bodyHtml = visible
    vi.spyOn(readerModel, 'bodyParts').mockReturnValue({
      visible, quoted: '', hasBlockedImages: remote,
    })
    const inspect = vi.spyOn(mailRender, 'sanitizeEmailHtml')
    await setup('newsletter', {}, thread)
    expect(Boolean(screen.queryByRole('button', { name: 'Show images' }))).toBe(remote)
    expect(inspect).not.toHaveBeenCalled()
  })
  it.each([false, true])('reuses the prepared document for matching colors and image policy (PDF attached: %s)', async (hasPdf) => {
    const visible = '<img src="https://images.example/photo"><img src="cid:logo">'
    const srcDoc = mailRender.buildEmailDocument(visible, { blockRemoteImages: true })
    vi.spyOn(readerModel, 'bodyParts').mockReturnValue({
      visible, quoted: '', hasBlockedImages: true, preparedDocument: { blocked: true, dark: false, srcDoc },
    })
    const inspect = vi.spyOn(mailRender, 'sanitizeEmailHtml')
    const build = vi.spyOn(mailRender, 'buildEmailDocument')
    const thread = fixtureThread('newsletter', 'Bulletin')
    if (hasPdf) {
      const message = thread.messages![0]!
      message.attachments.push({
        id: 'notes', filename: 'notes.pdf', messageId: message.id,
        isInline: false, mimeType: 'application/pdf', size: 100,
      })
    }
    const previous = document.body.dataset.originMode
    try {
      document.body.dataset.originMode = 'light'
      const { container, unmount } = await setup('newsletter', {}, thread)
      const frame = container.querySelector('iframe.SandboxedRender')!
      expect(frame.getAttribute('srcdoc')).toBe(srcDoc)
      expect(build).not.toHaveBeenCalled()
      expect(inspect).not.toHaveBeenCalled()
      document.body.dataset.originMode = 'dark'
      await waitFor(() => expect(frame.getAttribute('srcdoc')).toContain('class="uh-dark"'))
      document.body.dataset.originMode = 'light'
      await waitFor(() => expect(frame.getAttribute('srcdoc')).toBe(srcDoc))
      fireEvent.click(screen.getByRole('button', { name: 'Show images' }))
      expect(frame.getAttribute('srcdoc')).toContain('src="https://images.example/photo"')
      unmount()
      build.mockClear()
      const message = thread.messages![0]!
      message.attachments = [{
        id: 'logo', filename: 'logo.png', messageId: message.id,
        contentId: 'logo', isInline: !hasPdf, mimeType: 'image/png', size: 100,
      }]
      const withLogo = await setup('newsletter', {}, thread)
      expect(withLogo.container.querySelector('iframe.SandboxedRender')?.getAttribute('srcdoc')).toContain(`/attachments/${message.id}/logo`)
      expect(build.mock.calls.some(([, opts]) => opts.attachments?.length)).toBe(true)
    } finally {
      if (previous) document.body.dataset.originMode = previous
      else delete document.body.dataset.originMode
    }
  })
  it('reuses a prepared CID document only while its resolved attachment URLs match', async () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const message = thread.messages![0]!
    const html = '<p>Edition</p>'.repeat(3000) + '<img src="cid:cover">'
    message.bodyHtml = html
    message.attachments = [{
      id: 'first', filename: 'cover.png', messageId: message.id,
      mimeType: 'image/png', size: 100, isInline: true, contentId: 'cover',
    }]
    const mailbox = previewRuntime([thread]).mailbox(account.id)
    const worker = { postMessage: vi.fn(), terminate: vi.fn(), onmessage: vi.fn() }
    const prior = Object.getOwnPropertyDescriptor(globalThis, 'Worker')
    Object.defineProperty(globalThis, 'Worker', { configurable: true, value: vi.fn(function () { return worker }) })
    try {
      prepareBodyParts([message], mailbox, new AbortController().signal)
      const { attachments, blocked, dark } = worker.postMessage.mock.calls[0]![0]
      expect(attachments[0].url).toContain('/attachments/' + message.id + '/first')
      const srcDoc = mailRender.buildEmailDocument(html, { attachments, blockRemoteImages: blocked, darkMode: dark })
      const inlineMetadata = { unreferenced: new Set<string>(), hasBlockedImages: false }
      worker.onmessage({ data: { parts: { visible: html, quoted: '', inlineMetadata } } })
      worker.onmessage({ data: { preparedDocument: { blocked, dark, srcDoc } } })
      const prepared = bodyParts(message, mailbox)
      vi.spyOn(readerModel, 'bodyParts').mockReturnValue(prepared)
      const build = vi.spyOn(mailRender, 'buildEmailDocument')
      const scan = vi.spyOn(mailRender, 'sanitizeEmailHtml')
      const reader = await setup('newsletter', {}, thread)
      expect(reader.container.querySelector('iframe')?.getAttribute('srcdoc')).toBe(srcDoc)
      expect(build).not.toHaveBeenCalled()
      expect(scan).not.toHaveBeenCalled()
      reader.unmount()

      message.attachments[0]!.id = 'replacement'
      const refreshed = await setup('newsletter', {}, thread)
      const current = refreshed.container.querySelector('iframe')?.getAttribute('srcdoc')
      expect(current).toContain('/attachments/' + message.id + '/replacement')
      expect(current).not.toContain(attachments[0].url)
      expect(scan).toHaveBeenCalledTimes(1)
    } finally {
      if (prior) Object.defineProperty(globalThis, 'Worker', prior)
      else Reflect.deleteProperty(globalThis, 'Worker')
    }
  })
  it('reopens a newly approved newsletter without rebuilding and honors later revocation', async () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const visible = '<img src="https://images.example/photo">'
    const blockedDoc = mailRender.buildEmailDocument(visible, { blockRemoteImages: true })
    vi.spyOn(readerModel, 'bodyParts').mockReturnValue({
      visible, quoted: '', hasBlockedImages: true,
      preparedDocument: { dark: false, blocked: true, srcDoc: blockedDoc },
    })
    const saved = preferences.getState().threadImageSenders
    try {
      preferences.setState({ threadImageSenders: {} })
      const build = vi.spyOn(mailRender, 'buildEmailDocument')
      const reader = await setup('newsletter', {}, thread)
      fireEvent.click(screen.getByRole('button', { name: 'Always show from sender' }))
      const approved = reader.container.querySelector('iframe')!.getAttribute('srcdoc')
      expect(approved).toContain('src="https://images.example/photo"')
      expect(build).toHaveBeenCalledTimes(1)
      reader.unmount()
      const reopened = await setup('newsletter', {}, thread)
      const frame = reopened.container.querySelector('iframe')!
      expect(frame.getAttribute('srcdoc')).toBe(approved)
      expect(build).toHaveBeenCalledTimes(1)
      act(() => preferences.setState({ threadImageSenders: {} }))
      expect(frame.getAttribute('srcdoc')).toBe(blockedDoc)
      expect(screen.getByRole('button', { name: 'Show images' })).toBeTruthy()
    } finally {
      act(() => preferences.setState({ threadImageSenders: saved }))
    }
  })
  it('rechecks sender approval before displaying a prepared unblocked document', async () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const message = thread.messages![0]!
    const visible = '<img src="https://images.example/photo">'
    const srcDoc = mailRender.buildEmailDocument(visible, { blockRemoteImages: false })
    vi.spyOn(readerModel, 'bodyParts').mockReturnValue({
      visible, quoted: '', hasBlockedImages: true,
      preparedDocument: { dark: false, blocked: false, srcDoc },
    })
    const saved = preferences.getState().threadImageSenders
    try {
      preferences.setState({ threadImageSenders: { [account.id]: [message.from.email.toLowerCase()] } })
      const build = vi.spyOn(mailRender, 'buildEmailDocument')
      const { container } = await setup('newsletter', {}, thread)
      const frame = container.querySelector('iframe.SandboxedRender')!
      expect(frame.getAttribute('srcdoc')).toBe(srcDoc)
      expect(build).not.toHaveBeenCalled()
      act(() => preferences.setState({ threadImageSenders: {} }))
      expect(frame.getAttribute('srcdoc')).not.toContain('src="https://images.example/photo"')
      expect(screen.getByRole('button', { name: 'Show images' })).toBeTruthy()
    } finally {
      act(() => preferences.setState({ threadImageSenders: saved }))
    }
  })
  it('checks image metadata once for a newsletter with no inline attachments', async () => {
    const inspect = vi.spyOn(mailRender, 'sanitizeEmailHtml')
    const unsubscribe = vi.spyOn(mailRender, 'findUnsubscribe')
    await setup('newsletter')
    expect(screen.getByRole('button', { name: 'Show images' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Unsubscribe' })).toBeTruthy()
    expect(inspect).toHaveBeenCalledTimes(1)
    expect(unsubscribe.mock.calls.every(([message]) => !message.bodyHtml)).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Show images' }))
    expect(inspect).toHaveBeenCalledTimes(1)
  })
  it('shows an inline file without a Content-ID without rescanning the prepared body', async () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const message = thread.messages![0]!
    message.attachments = [{
      id: 'notes', messageId: message.id, isInline: true,
      filename: 'notes.pdf', mimeType: 'application/pdf', size: 100,
    }]
    vi.spyOn(readerModel, 'bodyParts').mockReturnValue({
      visible: '<p>Bulletin</p>', quoted: '<img src="https://images.example/photo">',
      hasBlockedImages: true,
    })
    const inspect = vi.spyOn(mailRender, 'sanitizeEmailHtml')
    await setup('newsletter', {}, thread)
    expect(screen.getByText('notes.pdf')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Show images' })).toBeTruthy()
    expect(inspect).not.toHaveBeenCalled()
  })
  it.each([false, true])('shares inline attachment metadata with the image bar (remote image: %s)', async (remote) => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    const message = thread.messages![0]!
    message.attachments = ['logo', 'extra'].map((id) => ({
      id, messageId: message.id, isInline: true, contentId: id,
      filename: id + '.png', mimeType: 'image/png', size: 100,
    }))
    message.bodyHtml = '<p>Bulletin</p><div class="gmail_quote"><img src="cid:logo">' +
      (remote ? '<img src="https://images.example/photo">' : '') + '</div>'
    const inspect = vi.spyOn(mailRender, 'sanitizeEmailHtml')
    await setup('newsletter', {}, thread)
    expect(screen.getByText('extra.png')).toBeTruthy()
    expect(screen.queryByText('logo.png')).toBeNull()
    expect(Boolean(screen.queryByRole('button', { name: 'Show images' }))).toBe(remote)
    expect(inspect).toHaveBeenCalledTimes(1)
  })
  it('opens image-free HTML without a separate image metadata scan', async () => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    thread.messages![0]!.bodyHtml = '<p>Read the <a href="https://letters.example">bulletin</a></p>'
    const inspect = vi.spyOn(mailRender, 'sanitizeEmailHtml')
    await setup('newsletter', {}, thread)
    expect(screen.queryByRole('button', { name: 'Show images' })).toBeNull()
    expect(document.querySelector('iframe.SandboxedRender')?.getAttribute('srcdoc')).toContain('bulletin')
    expect(inspect).not.toHaveBeenCalled()
  })
  it.each([
    '<div class="gmail_quote"><IMG SRCSET="//images.example/photo 2x"></div>',
    '<table BACKGROUND = "//images.example/tile"><tr><td>Tile</td></tr></table>',
    '<p style="background-image:url(//images.example/tile)">Tile</p>',
    '<STYLE>.tile{background-image:url(//images.example/tile)}</STYLE>',
  ])('keeps image controls for remote content in %s', async (html) => {
    const thread = fixtureThread('newsletter', 'Bulletin')
    thread.messages![0]!.bodyHtml = '<p>Bulletin</p>' + html
    await setup('newsletter', {}, thread)
    expect(screen.getByRole('button', { name: 'Show images' })).toBeTruthy()
  })
  it('checks body links when a header has no usable unsubscribe target', () => {
    const message = fixtureThread('newsletter', 'Bulletin').messages![0]!
    message.listUnsubscribe = '<invalid>'
    message.bodyHtml = '<A HREF="https://letters.example/leave">Manage preferences</A>'
    expect(hasUnsubscribe(message)).toBe(true)
    message.bodyHtml = '<p>Unsubscribe below</p>'
    expect(hasUnsubscribe(message)).toBe(false)
    message.bodyHtml = '<a href="https://letters.example">Read online</a>'
    expect(hasUnsubscribe(message)).toBe(false)
  })
  it('requires unsubscribe confirmation and targets the source message', async () => {
    const { post } = await setup('newsletter')
    const launch = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Unsubscribe' }))
    launch()
    expect(screen.getByRole('dialog').textContent).toContain(
      'Would you like to unsubscribe from Sunday Editions?',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(
      post.mock.calls.some(
        ([, m]) => (m as { type: string }).type === 'unsubscribe',
      ),
    ).toBe(false)
    launch()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/api/atelier/modifiers', {
        type: 'unsubscribe',
        accountId: 'atelier',
        threadId: 'newsletter',
        messageId: 'newsletter-0',
      }),
    )
  })
  it('renders attachment name, type, byte size, separate download and preview targets', () => {
    const file = {
      id: 'a',
      messageId: 'm',
      filename: 'Budget.xlsx',
      size: 1536,
      mimeType: 'application/octet-stream',
      isInline: false,
      url: '/budget',
    }
    const preview = vi.fn()
    render(<AttachmentCard file={file} onPreview={preview} />)
    expect(formatSize(file.size)).toBe('1.5 KB')
    expect(screen.getByText('XLSX').className).toContain('isSpreadsheet')
    fireEvent.click(screen.getByText('Budget.xlsx'))
    expect(preview).toHaveBeenCalledWith(file)
    expect(
      screen.getByLabelText('Download Budget.xlsx').getAttribute('download'),
    ).toBe('Budget.xlsx')
  })
  it('reads a folded invite and sends the selected RSVP against its message', async () => {
    const invite = parseInvite(
      [
        'BEGIN:VCALENDAR',
        'BEGIN:VEVENT',
        'SUMMARY:Coffee with the design',
        '  team',
        'DTSTART:20261127T100000Z',
        'ATTENDEE;CN="Alex Morgan";PARTSTAT=TENTATIVE:mailto:' + account.email,
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n'),
      [account.email],
    )!
    expect(invite.subject).toBe('Coffee with the design team')
    expect(invite.response).toBe('Maybe')
    const onRsvp = vi.fn()
    await setup('invite', { invites: { 'invite-0': invite }, onRsvp })
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
    expect(onRsvp).toHaveBeenCalledWith('invite-0', 'Yes')
  })
  it('resolves cid images through the attachment service with scripts disabled', async () => {
    const t = fixtureThread('letter', 'Illustration')
    const m = t.messages![0]!
    m.bodyHtml = '<p>Proof</p><img src="cid:cover"><script>broken()</script>'
    m.attachments = [
      {
        id: 'a/b',
        messageId: m.id,
        contentId: 'cover',
        isInline: true,
        filename: 'proof.png',
        mimeType: 'image/png',
        size: 120,
      },
    ]
    await setup('letter', {}, t)
    const frame = screen.getByTitle('Message from Ben Ortiz')
    expect(frame.getAttribute('srcdoc')).toContain(
      '/attachments/letter-0/a%2Fb',
    )
    expect(frame.getAttribute('srcdoc')).not.toContain('broken()')
    expect(screen.queryByText('proof.png')).toBeNull()
  })
  it.each([true, false])('reports ZIP read failures for the current connectivity (online=%s)', async (online) => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('transport details'))
    const file = {
      id: 'front', messageId: 'proof', filename: 'front.txt', mimeType: 'text/plain',
      size: 4, isInline: false, url: 'https://example.test/front',
    }
    render(<DownloadAll files={[file, { ...file, id: 'back', filename: 'back.txt' }]} subject="Proof" />)
    fireEvent.click(screen.getByRole('button', { name: 'Download all' }))
    expect(fetch).toHaveBeenCalledTimes(1)
    if (online) {
      expect((await screen.findByRole('alert')).textContent).toBe('An error occurred. Please try again later.')
    } else {
      const dialog = await screen.findByRole('alertdialog', { name: 'Sorry!' })
      expect(dialog.textContent).toContain('These attachments are not available offline.')
      fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
      expect(screen.queryByRole('alertdialog')).toBeNull()
    }
  })
  it('retries an offline image, keeps a decoded image, and reports an online failure', () => {
    const file = { id: 'proof', messageId: 'letter', filename: 'proof.png', url: '/proof.png',
      isInline: false, mimeType: 'image/png', size: 3200 }
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    render(<AttachmentPreview files={[file]} index={0} close={vi.fn()} setIndex={vi.fn()} />)
    const image = () => screen.getByRole('img', { name: file.filename })
    fireEvent.error(image())
    expect(screen.getByRole('status').textContent).toBe(
      'This image is not available offline.\nPlease check your connection and try again.',
    )
    online.mockReturnValue(true)
    fireEvent(window, new Event('online'))
    const loaded = image()
    Object.defineProperty(loaded, 'naturalWidth', { value: 32 })
    fireEvent(window, new Event('online'))
    expect(image()).toBe(loaded)
    fireEvent.error(loaded)
    expect(screen.getByText('This file is unavailable.')).toBeTruthy()
  })
  it('drops the offline PDF retry when the preview closes', async () => {
    const thread = fixtureThread('letter', 'Receipt')
    const message = thread.messages![0]!
    message.attachments = [{
      id: 'receipt', filename: 'receipt.pdf', messageId: message.id,
      mimeType: 'application/pdf', isInline: false, size: 1200,
    }]
    const { ref } = await setup('letter', {}, thread)
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError())
    act(() => ref.current!.openAttachment())
    const preview = await screen.findByRole('dialog', { name: 'Attachment preview' })
    expect((await within(preview).findByRole('status')).textContent).toBe(
      'This PDF is not available offline.\nPlease check your connection and try again.',
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    online.mockReturnValue(true)
    fireEvent(window, new Event('online'))
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('navigates the attachment carousel with arrows and returns to the same thread', async () => {
    const t = fixtureThread('letter', 'Files')
    const m = t.messages![0]!
    m.attachments = ['first.png', 'second.png'].map((name) => ({
      id: name,
      messageId: m.id,
      isInline: false,
      filename: name,
      mimeType: 'image/png',
      size: 3200,
    }))
    const { ref } = await setup('letter', {}, t)
    act(() => ref.current!.openAttachment())
    expect(screen.getByText('1 of 2')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(screen.getByText('2 of 2')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(ref.current!.messageId).toBe(m.id)
  })
  it('keeps the same accessible back arrow while the thread body arrives', async () => {
    const thread = fixtureThread('proof', 'Studio correspondence')
    const runtime = previewRuntime([thread])
    const onBack = vi.fn()
    const view = render(
      <DataContext.Provider value={runtime}>
        <ThreadPane
          threadId={thread.id}
          accountId={account.id}
          onBack={onBack}
        />
      </DataContext.Provider>,
    )
    expect(
      screen.getByRole('status', { name: 'Loading conversation' }),
    ).toBeTruthy()
    const back = screen.getByRole('button', { name: 'Back to list' })
    expect(back.textContent).toBe('')
    expect(back.querySelector('svg')).toBeTruthy()
    back.focus()
    fireEvent.click(back)
    expect(onBack).toHaveBeenCalledOnce()
    await waitFor(() =>
      expect(view.container.querySelector('.MessagePane')).toBeTruthy(),
    )
    expect(screen.getByRole('button', { name: 'Back to list' })).toBe(back)
    expect(document.activeElement).toBe(back)
  })
  it('retries a failed detail request and replaces the error with the conversation', async () => {
    const thread = fixtureThread('proof', 'Studio correspondence')
    const runtime = previewRuntime([thread])
    const get = vi.spyOn(runtime.api, 'get').mockRejectedValueOnce(new Error('transport detail'))
    const view = render(
      <DataContext.Provider value={runtime}>
        <ThreadPane threadId={thread.id} accountId={account.id} markRead={false} />
      </DataContext.Provider>,
    )
    expect(await screen.findByText('Sorry! Failed to load conversation.')).toBeTruthy()
    expect(screen.queryByText(/transport detail/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(view.container.querySelector('.MessagePane')).toBeTruthy())
    expect(get.mock.calls.filter(([path]) => path.endsWith('/threads/proof'))).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
  })
  it('reports missing conversations after the detail response', async () => {
    const runtime = previewRuntime([])
    render(
      <DataContext.Provider value={runtime}>
        <ThreadPane threadId="gone" accountId={account.id} />
      </DataContext.Provider>,
    )
    expect(await screen.findByText('Conversation not found.')).toBeTruthy()
  })
})
