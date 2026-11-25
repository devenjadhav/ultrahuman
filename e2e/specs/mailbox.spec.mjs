import { test, expect, rows, focus, rowId, hasLabel } from '../fixture.mjs'

test('clicking the inbox checkbox selects and deselects its conversation', async ({ inbox: page }) => {
  const row = rows(page).nth(2)
  const inbox = page.url()
  await row.getByRole('button', { name: 'Select conversation', exact: true }).click()
  await expect(row).toHaveAttribute('aria-selected', 'true')
  await expect(page).toHaveURL(inbox)
  await row.getByRole('button', { name: 'Deselect conversation', exact: true }).click()
  await expect(row).toHaveAttribute('aria-selected', 'false')
  await expect(page).toHaveURL(inbox)
})

test('inbox order, j/k, reader body and restored cursor @smoke', async ({
  inbox: p,
  stack,
}) => {
  const list = (await stack.api('/lists/inbox')).threads
  const ids = list
    .slice()
    .sort((a, b) => b.lastMessageAt - a.lastMessageAt)
    .map((t) => t.id)
  const mounted = await rows(p).evaluateAll((nodes) =>
    nodes.map((n) => n.id.replace('ThreadListItem-', '')),
  )
  expect(mounted).toEqual(ids.slice(0, mounted.length))
  for (const [key, index] of [
    ['j', 1],
    ['j', 2],
    ['k', 1],
  ]) {
    await p.keyboard.press(key)
    await expect(focus(p)).toHaveAttribute('id', 'ThreadListItem-' + ids[index])
  }
  const cursorRow = await focus(p).elementHandle()
  await p.keyboard.press('Enter')
  await expect(p).toHaveURL(new RegExp('/thread/' + ids[1]))
  const frame = p.locator('iframe[sandbox="allow-same-origin"]:visible').last()
  const detail = await stack.api('/threads/' + ids[1])
  const opening = detail.messages
    .at(-1)
    .bodyText.trim()
    .split(/\s+/)
    .slice(0, 4)
    .join(' ')
  await expect(frame.contentFrame().locator('body')).toContainText(opening)
  expect(await cursorRow.evaluate((row) => row.isConnected)).toBe(true)
  await expect(p.getByRole('grid', { name: /conversations/i })).toHaveCount(0)
  await p.keyboard.press('End')
  await p.keyboard.press('Escape')
  await expect(focus(p)).toHaveAttribute('id', 'ThreadListItem-' + ids[1])
  expect(await cursorRow.evaluate((row) => row === document.querySelector('.ThreadListItem.isHighlighted'))).toBe(true)
  await cursorRow.dispose()
})

test('a collapsed reader sidebar waits for Show contact pane and loads the current sender', async ({
  page, stack,
}) => {
  await page.addInitScript(() => localStorage.setItem('ultrahuman.ui', JSON.stringify({ contactsCollapsed: true })))
  const profileReads = []
  page.on('request', request => {
    const url = new URL(request.url())
    const q = url.searchParams.get('q')
    if (/\/contacts\/[^/]+\/threads$/.test(url.pathname))
      profileReads.push(decodeURIComponent(url.pathname.split('/').at(-2)) + ':' + url.searchParams.get('limit'))
    if ((url.pathname.endsWith('/contacts') && q?.includes('@')) ||
        (url.pathname.endsWith('/search') && q?.startsWith('from:'))) profileReads.push(q)
  })
  await page.goto(new URL('/0/inbox', stack.web).href)
  await rows(page).first().click()
  await expect(page.locator('.MessagePane-expanded.isFocus')).toBeVisible()
  await page.keyboard.press('End')
  await page.keyboard.press('Escape')
  const row = rows(page).nth(2)
  const id = await rowId(row)
  await row.click()
  const message = page.locator('.MessagePane-expanded.isFocus')
  await expect(message).toBeVisible()
  const messageId = await message.locator('..').getAttribute('data-message-id')
  const detail = await stack.api('/threads/' + id)
  const email = detail.messages.find(m => m.id === messageId).from.email
  expect(profileReads).toEqual([])
  await page.getByRole('button', { name: 'Show contact pane' }).click()
  await expect(page.locator('.ContactEmail bdi')).toHaveText(email)
  await expect.poll(() => profileReads).toContain(email)
  await expect.poll(() => profileReads).toContain(email.toLowerCase() + ':5')
  const recent = await stack.api('/contacts/' + encodeURIComponent(email) + '/threads?limit=5')
  expect(recent.threads.length).toBeGreaterThan(0)
  await expect(page.locator('.ContactThread span')).toHaveText(
    recent.threads.filter(t => t.id !== id).slice(0, 4).map(t => t.subject || '(no subject)'),
  )
  expect(profileReads).not.toContain('from:' + email + ' OR to:' + email)
  await page.getByRole('button', { name: 'Hide contact pane' }).click()
  await expect(page.locator('#shell-right-pane')).toBeHidden()
  await expect(message).toBeVisible()
})

test('Enter and Space activate the focused contact pane toggle', async ({ inbox: page }) => {
  await focus(page).click()
  const hide = page.getByRole('button', { name: 'Hide contact pane' })
  const show = page.getByRole('button', { name: 'Show contact pane' })
  await expect(page.locator('.ContactEmail bdi')).toBeVisible()
  const reader = page.url()
  await hide.focus()
  for (const key of ['Enter', 'Space']) {
    await page.keyboard.press(key)
    await expect(show).toBeFocused()
    await expect(page.locator('#shell-right-pane')).toBeHidden()
    await page.keyboard.press(key)
    await expect(hide).toBeFocused()
    await expect(page.locator('.ContactEmail bdi')).toBeVisible()
    await expect(page).toHaveURL(reader)
    await expect(page.locator('.MessagePane-inlineCompose')).toHaveCount(0)
  }
})

test('return from a resized reader reveals the cursor beyond virtual overscan', async ({
  inbox: page,
}) => {
  const grid = page.getByRole('grid', { name: /conversations/i })
  await page.setViewportSize({ width: 1440, height: 1360 })
  await page.keyboard.press('End')
  await expect.poll(() => grid.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
  const id = await focus(page).getAttribute('id')
  await page.keyboard.press('Enter')
  await expect(page.locator('iframe.SandboxedRender:visible').last()).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('#' + id)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(grid).toBeFocused()
  await expect(focus(page)).toHaveAttribute('id', id)
  await expect(focus(page)).toBeInViewport({ ratio: 1 })

  const offset = await grid.evaluate(el => el.scrollTop)
  await page.keyboard.press('Enter')
  await expect(page.locator('iframe.SandboxedRender:visible').last()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(grid).toBeFocused()
  expect(await grid.evaluate(el => el.scrollTop)).toBe(offset)
})

test('Escape and Backspace on the reader back arrow restore the list cursor', async ({
  inbox: p,
}) => {
  await p.keyboard.press('j')
  const id = await rowId(focus(p))
  for (const key of ['Escape', 'Backspace']) {
    await p.keyboard.press('Enter')
    await expect(p.locator('iframe.SandboxedRender:visible').last()).toBeVisible()
    // The first message can collapse. The last message always goes back.
    await p.keyboard.press('Home')
    const first = p.locator('.MessagePane').first()
    const collapsed = first.locator('.MessagePane-collapsed')
    if (await collapsed.isVisible()) await collapsed.click()
    await expect(first.locator('.MessagePane-expanded.isFocus')).toBeVisible()
    await p.keyboard.press('ArrowLeft')
    await expect(p.getByRole('button', { name: 'Back to list' })).toBeFocused()
    await p.keyboard.press(key)
    await expect(collapsed).toBeVisible()
    await expect(p.getByRole('button', { name: 'Back to list' })).toBeFocused()
    await p.keyboard.press(key)
    await expect(p).toHaveURL(/\/0\/inbox$/)
    await expect(p.locator('.ThreadList:visible')).toBeFocused()
    await expect(focus(p)).toHaveAttribute('id', 'ThreadListItem-' + id)
  }
})

test('archive advances cursor and undo restores provider inbox @smoke', async ({
  inbox: p,
  stack,
}) => {
  const id = await rowId(focus(p)),
    next = await rowId(rows(p).nth(1))
  await p.keyboard.press('e')
  await expect(p.locator('#ThreadListItem-' + id)).toBeHidden()
  await expect(focus(p)).toHaveAttribute('id', 'ThreadListItem-' + next)
  await expect.poll(() => hasLabel(stack, id, 'INBOX')).toBe(false)
  await expect(
    p.getByRole('button', { name: 'Undo', exact: true }),
  ).toBeVisible()
  await p.keyboard.press('z')
  await expect.poll(() => hasLabel(stack, id, 'INBOX')).toBe(true)
  await expect(p.locator('#ThreadListItem-' + id)).toBeVisible()
})

test('star round trip reaches Gmail', async ({ inbox: p, stack }) => {
  const id = await rowId(focus(p)),
    starred = await hasLabel(stack, id, 'STARRED')
  for (const [key, label, value] of [
    ['s', 'STARRED', !starred],
    ['s', 'STARRED', starred],
  ]) {
    await p.keyboard.press(key)
    await expect.poll(() => hasLabel(stack, id, label)).toBe(value)
  }
})

test('select two threads and bulk archive', async ({ inbox: p, stack }) => {
  await p.keyboard.press('x')
  if ((await focus(p).getAttribute('aria-selected')) === 'true')
    await p.keyboard.press('j')
  await p.keyboard.press('x')
  const selected = p.locator('.ThreadListItem.isSelected')
  await expect(selected).toHaveCount(2)
  const ids = await selected.evaluateAll((nodes) =>
    nodes.map((n) => n.id.slice('ThreadListItem-'.length)),
  )
  await p.keyboard.press('e')
  for (const id of ids) {
    await expect(p.locator('#ThreadListItem-' + id)).toBeHidden()
    await expect.poll(() => hasLabel(stack, id, 'INBOX')).toBe(false)
  }
})

test('Shift+U and Shift+I toggle the unread and important search filters', async ({
  inbox: p,
}) => {
  const expectQuery = (query) =>
    expect(p).toHaveURL(
      (url) =>
        url.pathname === '/0/search' && url.searchParams.get('q') === query,
    )
  await p.keyboard.press('Shift+u')
  await expectQuery('is:unread')
  await expect
    .poll(() =>
      rows(p).evaluateAll(
        (nodes) =>
          nodes.length > 0 &&
          nodes.every((row) => !row.classList.contains('isRead')),
      ),
    )
    .toBe(true)
  await p.keyboard.press('Shift+u')
  await expectQuery('')
  await p.keyboard.press('Shift+i')
  await expectQuery('is:important')
  await p.keyboard.press('Shift+i')
  await expectQuery('')
})

test('U toggles read status in the row and on Gmail', async ({
  inbox: p,
  stack,
}) => {
  const id = await rowId(focus(p))
  const unread = await hasLabel(stack, id, 'UNREAD')
  for (const desired of [!unread, unread]) {
    await p.keyboard.press('u')
    await expect.poll(() => hasLabel(stack, id, 'UNREAD')).toBe(desired)
    await expect
      .poll(() => focus(p).evaluate((row) => row.classList.contains('isRead')))
      .toBe(!desired)
    await expect(focus(p).locator('.ThreadListItem-from-label-font')).toHaveCSS(
      'font-weight', desired ? '700' : '400',
    )
    await expect(focus(p).locator('.ThreadListItem-subject')).toHaveCSS(
      'font-weight', desired ? '600' : '400',
    )
    const dot = focus(p).locator('.ThreadStatus-unread')
    expect(await dot.evaluate(el => getComputedStyle(el, '::before').content)).toBe('none')
  }
})
test('offline navigation keeps cached rows and reconnects to the same mailbox', async ({
  inbox: p,
  context,
  stack,
}) => {
  const id = await rowId(rows(p).nth(1))
  await context.setOffline(true)
  await expect.poll(() => p.evaluate(() => navigator.onLine)).toBe(false)
  await p.keyboard.press('j')
  await expect(focus(p)).toHaveAttribute('id', 'ThreadListItem-' + id)
  await context.setOffline(false)
  await p.keyboard.press('Enter')
  await expect(
    p
      .locator('iframe.SandboxedRender:visible')
      .last()
      .contentFrame()
      .locator('body'),
  ).toHaveText(/\S/)
  await expect(p).toHaveURL(stack.web + '0/thread/' + id)
})

test('offline read failure restores unread and Retry updates the original conversation', async ({
  page,
  context,
  stack,
}) => {
  const threads = (await stack.api('/lists/inbox')).threads
  const unread = threads.find((thread) => thread.unreadCount > 0)
  const row = page.locator('#ThreadListItem-' + unread.id)
  const warm = page.waitForEvent('requestfinished', (r) =>
    r.url().endsWith('/threads/' + unread.id),
  )
  await page.goto(stack.web + '0/inbox')
  await row.hover()
  await warm
  await context.setOffline(true)
  await row.dblclick()
  const error = page.locator('.Notification-content.error')
  await expect(error).toContainText('Sorry! Something went wrong.')
  await expect(page.getByText('TypeError: Failed to fetch')).toHaveCount(0)
  await expect(
    page.locator('.MessageBar').filter({ hasText: 'Offline' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(row).toBeVisible()
  await expect(row).not.toHaveClass(/\bisRead\b/)
  await context.setOffline(false)
  await expect.poll(() => hasLabel(stack, unread.id, 'UNREAD')).toBe(true)
  const retry = error.getByRole('button', { name: 'Retry' })
  await retry.focus()
  await retry.press('Enter')
  await expect(page.getByRole('grid')).toBeFocused()
  await expect(error).toHaveCount(0)
  await expect(row).toHaveClass(/\bisRead\b/)
  await expect.poll(() => hasLabel(stack, unread.id, 'UNREAD')).toBe(false)
})

test('failed conversation load can be retried from the reader after dismissal', async ({
  inbox: page,
}) => {
  const cold = rows(page).nth(7)
  const id = await rowId(cold)
  const path = '**/threads/' + id
  await page.route(path, (route) =>
    route.fulfill({ status: 500, body: 'fixture transport detail' }),
  )
  await cold.click()
  const toast = page.locator('.Notification-content.error')
  await expect(toast.locator('.Notification-text')).toHaveText('Sorry! Failed to load conversation.')
  await expect(page.getByText('fixture transport detail')).toHaveCount(0)
  await toast.getByRole('button', { name: 'Retry' }).press('Enter')
  await expect(toast.getByRole('button', { name: 'Dismiss' })).toBeVisible()
  await toast.getByRole('button', { name: 'Dismiss' }).click()
  const pane = page.locator('.ThreadPaneView')
  const retry = pane.getByRole('button', { name: 'Retry' })
  await expect(retry).toBeFocused()
  await page.unroute(path)
  await retry.press('Enter')
  await expect(pane.locator('iframe.SandboxedRender:visible').first()).toBeVisible()
  await expect(page).toHaveURL(new RegExp('/thread/' + id + '$'))
  await expect(pane).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/inbox$/)
})

test('failed star change rolls back and Try Again acts on the original row', async ({
  inbox: p,
  stack,
}) => {
  const id = await rowId(focus(p))
  const initial = await hasLabel(stack, id, 'STARRED')
  const indicator = p.locator('#ThreadListItem-' + id + ' .ThreadStatus-starred')
  const path = '**/api/*/modifiers'
  let releaseResponse
  const responseReady = new Promise((resolve) => {
    releaseResponse = resolve
  })
  await p.route(path, async (route) => {
    await responseReady
    await route.fulfill({ status: 500, json: { error: 'fixture-star-failure' } })
  })
  await p.keyboard.press('s')
  try {
    await expect(indicator).toHaveCount(Number(!initial))
  } finally {
    releaseResponse()
  }
  const toast = p.locator('.Notification-content.error')
  await expect(toast).toContainText('Sorry! Something went wrong.')
  await expect(indicator).toHaveCount(Number(initial))
  await expect(p.locator('.Notification-content')).toHaveCount(1)
  await expect(p.locator('body')).not.toContainText('fixture-star-failure')
  await p.keyboard.press('j')
  const next = await rowId(focus(p))
  expect(next).not.toBe(id)
  const nextStar = await hasLabel(stack, next, 'STARRED')
  await p.unroute(path)
  const retry = toast.getByRole('button', { name: 'Try Again' })
  await retry.focus()
  await retry.press('Enter')
  await expect.poll(() => hasLabel(stack, id, 'STARRED')).toBe(!initial)
  expect(await hasLabel(stack, next, 'STARRED')).toBe(nextStar)
  await expect(indicator).toHaveCount(Number(!initial))
  await expect(toast).toHaveCount(0)
  await expect(p.getByRole('grid')).toBeFocused()
})

for (const [action, key, sourceLabel] of [
  ['archive', 'e', 'INBOX'],
  ['trash', '#', 'INBOX'],
  ['untrash', '#', 'TRASH'],
]) {
  test(`failed ${action} restores the row and Try Again preserves the original target and Undo`, async ({
    inbox: p,
    stack,
  }) => {
    if (action === 'untrash') {
      for (let i = 0; i < 2; i++) {
        const seed = await rowId(focus(p))
        await p.keyboard.press('#')
        await expect.poll(() => hasLabel(stack, seed, 'TRASH')).toBe(true)
        await expect(p.locator('#ThreadListItem-' + seed)).toBeHidden()
      }
      await p.goto(new URL('/0/list/trash', stack.web).href)
    }
    const id = await rowId(focus(p))
    const target = p.locator('#ThreadListItem-' + id)
    const path = '**/api/*/modifiers'
    let release
    const held = new Promise((resolve) => { release = resolve })
    await p.route(path, async (route) => {
      await held
      await route.fulfill({ status: 500, body: 'fixture-label-failure' })
    })
    await p.keyboard.press(key)
    try {
      await expect(target).toBeHidden()
    } finally {
      release()
    }
    const toast = p.locator('.Notification-content.error')
    await expect(toast).toContainText('Sorry! Something went wrong.')
    await expect(p.locator('.Notification-content')).toHaveCount(1)
    await expect(target).toBeVisible()
    await expect(p.locator('body')).not.toContainText('fixture-label-failure')
    await p.keyboard.press('j')
    const next = await rowId(focus(p))
    expect(next).not.toBe(id)
    await p.unroute(path)
    await toast.getByRole('button', { name: 'Try Again' }).press('Enter')
    await expect.poll(() => hasLabel(stack, id, sourceLabel)).toBe(false)
    expect(await hasLabel(stack, next, sourceLabel)).toBe(true)
    if (action === 'trash') {
      await expect.poll(() => hasLabel(stack, id, 'TRASH')).toBe(true)
      expect(await hasLabel(stack, next, 'TRASH')).toBe(false)
    }
    await expect(target).toBeHidden()
    await expect(p.getByRole('grid')).toBeFocused()
    await p.keyboard.press('z')
    await expect.poll(() => hasLabel(stack, id, sourceLabel)).toBe(true)
    await expect(target).toBeVisible()
  })
}

test('failed snooze rolls back and retries the original date and reply condition', async ({
  inbox: page,
  stack,
}) => {
  const original = await rowId(focus(page))
  const target = page.locator('#ThreadListItem-' + original)
  const attempts = []
  let rejectSubmission
  const hold = new Promise((resolve) => { rejectSubmission = resolve })
  await page.route('**/api/*/modifiers', async (route) => {
    const modifier = route.request().postDataJSON()
    if (modifier.type === 'snooze' && modifier.until) {
      attempts.push(modifier)
      if (attempts.length === 1) {
        await hold
        return route.fulfill({ status: 500, json: { error: 'fixture-snooze-failure' } })
      }
    }
    return route.continue()
  })
  await page.keyboard.press('h')
  const picker = page.getByRole('combobox', { name: 'Remind me' })
  await picker.fill('tomorrow')
  await picker.press('Control+Shift+h')
  await expect(page.getByRole('button', { name: 'regardless' })).toBeVisible()
  await picker.press('Enter')
  const success = page.locator('.Notification-content').filter({ hasText: 'Reminder set:' })
  try {
    await expect(target).toBeHidden()
    await expect(success.getByText('Undo', { exact: true })).toBeVisible()
  } finally {
    rejectSubmission()
  }
  const error = page.locator('.Notification-content.error')
  await expect(error).toContainText('Sorry! Something went wrong.')
  await expect(page.locator('body')).not.toContainText('fixture-snooze-failure')
  await expect(success).toHaveCount(0)
  await expect(target).toBeVisible()
  await expect(target).not.toHaveClass(/transition-out/)
  await page.keyboard.press('j')
  await expect(focus(page)).not.toHaveAttribute('id', 'ThreadListItem-' + original)
  const neighbour = await rowId(focus(page))
  await error.getByRole('button', { name: 'Try Again' }).press('Enter')
  await expect(target).toBeHidden()
  await expect(error).toHaveCount(0)
  expect(attempts).toHaveLength(2)
  expect(attempts[1]).toEqual(attempts[0])
  expect(attempts[1]).toMatchObject({
    accountId: stack.account, threadIds: [original], onlyIfNoReply: false,
  })
  const meta = async (id) => (await stack.api('/threads/' + id)).meta
  await expect.poll(() => meta(original)).toMatchObject({
    snoozedUntil: attempts[0].until, snoozeOnlyIfNoReply: false,
  })
  expect((await meta(neighbour)).snoozedUntil).toBeFalsy()
  await expect(success.getByText('Undo', { exact: true })).toBeVisible()
  await page.keyboard.press('z')
  await expect(target).toBeVisible()
  await expect.poll(async () => (await meta(original)).snoozedUntil).toBeFalsy()
  await expect(success).toHaveCount(0)
})

test('inbox snippet ellipsis follows visible copy after preheader padding', async ({
  page,
  stack,
}) => {
  const padding = '\u200c\u00a0'.repeat(100)
  const samples = [
    ['Short preview', 'Last day.' + padding],
    ['Padding only', padding],
    ['Long preview', 'Weekly offers and savings. '.repeat(40)],
  ]
  for (const [subject, snippet] of samples) {
    const raw = Buffer.from([
      'From: Offers <offers@example.org>',
      'To: you@example.com',
      'Subject: ' + subject,
      'Content-Type: text/plain; charset=utf-8',
      '',
      snippet,
    ].join('\r\n')).toString('base64url')
    await stack.provider('messages/insert', {
      method: 'POST',
      body: JSON.stringify({ raw, labelIds: ['INBOX'] }),
    })
  }
  await page.goto(new URL('/0/inbox', stack.web).href)
  const snippet = (subject) => rows(page)
    .filter({ has: page.getByText(subject, { exact: true }) })
    .locator('.ThreadListItem-snippet')
  await expect(snippet('Short preview')).toHaveText('Last day.', { timeout: 15000 })
  await expect(snippet('Padding only')).toBeEmpty()
  await expect(snippet('Long preview')).toHaveText(/^Weekly offers.*…$/)
})

test('opening a long read conversation leaves four rows above the final reply', async ({ page, stack }) => {
  const { threads: [first] } = await stack.api('/lists/inbox')
  await page.route('**/threads/' + first.id, async route => {
    const response = await route.fetch()
    const thread = await response.json()
    const last = thread.messages.at(-1)
    thread.messages = Array.from({ length: 17 }, (_, i) => ({
      ...last, id: 'edition-' + i, isUnread: false, isDraft: false,
      date: last.internalDate + i, internalDate: last.internalDate + i,
      bodyHtml: '<p>Edition ' + i + '</p>', attachments: [],
    }))
    await route.fulfill({ response, json: thread })
  })
  await page.goto(stack.web + '0/inbox')
  await expect(rows(page).first()).toHaveAttribute('id', 'ThreadListItem-' + first.id)
  await page.keyboard.press('Enter')
  const reply = page.locator('[data-message-id="edition-16"] iframe')
  await expect(reply.contentFrame().locator('body')).toHaveText('Edition 16')
  await expect(reply).toBeInViewport({ ratio: 1 })
  const pane = page.locator('.ThreadPane-messages')
  await expect.poll(() => pane.evaluate(el => el.scrollTop)).toBe(12 * 44)
  const header = page.locator('.ThreadPane-header')
  await expect(header).toHaveClass(/isScrolled/)
  await pane.evaluate(el => { el.scrollTop = 0 })
  await expect(header).not.toHaveClass(/isScrolled/)
  await expect(pane).not.toHaveClass(/isScrolled/)
  await pane.evaluate(el => { el.scrollTop = 40 })
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect.poll(() => pane.evaluate(el => el.scrollTop)).toBe(40)
})

test('expanding a calendar invitation loads one attachment into its message', async ({ page, stack }) => {
  const { threads: [first] } = await stack.api('/lists/inbox')
  await page.route('**/threads/' + first.id, async route => {
    const response = await route.fetch()
    const thread = await response.json()
    const last = thread.messages.at(-1)
    thread.messages = [
      { ...last, id: 'invite-note', subject: 'Review', isUnread: false, isDraft: false,
        attachments: [{ id: 'event', messageId: 'invite-note', filename: 'review.ics',
          mimeType: 'text/calendar', size: 200, isInline: false }] },
      { ...last, attachments: [], isUnread: false },
    ]
    await route.fulfill({ response, json: thread })
  })
  let reads = 0
  await page.route('**/attachments/invite-note/event', route => {
    reads++
    return route.fulfill({
      contentType: 'text/calendar',
      body: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:design-review',
        'DTSTART:20261126T120000Z', 'DTEND:20261126T123000Z', 'SUMMARY:Design review',
        'END:VEVENT', 'END:VCALENDAR'].join('\r\n'),
    })
  })
  await page.goto(stack.web + '0/inbox')
  await expect(rows(page).first()).toHaveAttribute('id', 'ThreadListItem-' + first.id)
  await page.keyboard.press('Enter')
  const message = page.locator('[data-message-id="invite-note"]')
  await expect(message.locator('.MessagePane-collapsed')).toBeVisible()
  expect(reads).toBe(0)
  await message.locator('.MessagePane-collapsed').click()
  await expect(message.getByRole('article', { name: 'Design review' }).getByRole('button', { name: 'Add To Calendar' })).toBeVisible()
  await expect(message.getByText('review.ics')).toHaveCount(0)
  expect(reads).toBe(1)
})
