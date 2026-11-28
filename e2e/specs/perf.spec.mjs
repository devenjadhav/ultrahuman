import { test, expect, rows } from '../fixture.mjs'

test('scroll through 5000 mounted mailbox records within long-task budget', async ({
  page,
  stack,
}, info) => {
  const {
    threads: [thread],
  } = await stack.api('/lists/inbox')
  const threads = Array.from({ length: 5000 }, (_, i) => ({
    ...thread,
    id: 'bench-' + i,
    subject: 'Performance fixture ' + i,
    lastMessageAt: thread.lastMessageAt - i,
  }))
  await page.route('**/lists/inbox*', (route) =>
    route.fulfill({
      json: {
        accountId: stack.account,
        listId: 'inbox',
        threads,
        nextCursor: null,
        totalEstimate: 5000,
        unreadCount: 0,
      },
    }),
  )
  await page.goto(stack.web + '0/inbox')
  await expect(rows(page).first()).toHaveAttribute(
    'id',
    'ThreadListItem-bench-0',
  )
  const grid = page.locator('.ThreadList:visible')
  const firstCheck = rows(page).first().getByRole('button', {
    name: 'Select conversation', exact: true,
  })
  await firstCheck.focus()
  const samples = await grid.evaluate(async (list) => {
    await document.fonts.ready
    const frame = () => new Promise(requestAnimationFrame)
    const previousRows = new Map(
      [...list.querySelectorAll('.ThreadListItem')].map(row => [row, row.id]),
    )
    list.scrollTop = list.scrollHeight / 2
    await frame()
    await frame()
    const recycled = [...list.querySelectorAll('.ThreadListItem')].some(
      row => previousRows.has(row) && previousRows.get(row) !== row.id,
    )
    const gridFocused = document.activeElement === list
    const renderedRows = list.querySelector('.ThreadList-window-items')
    const previousFirst = renderedRows.firstElementChild.id
    const retained = renderedRows.children[Math.floor(renderedRows.children.length / 2)]
    const checkbox = retained.querySelector('.ThreadListItem-checkmark-clickable')
    checkbox.focus({ preventScroll: true })
    let detached = false
    const mutations = new MutationObserver(records => {
      if (records.some(record => [...record.removedNodes].includes(retained))) detached = true
    })
    mutations.observe(renderedRows, { childList: true })
    list.scrollTop -= 36
    await frame()
    await frame()
    const shifted = renderedRows.firstElementChild.id !== previousFirst
    const focusRetained = document.activeElement === checkbox
    mutations.disconnect()
    list.scrollTop = 0
    await frame()
    await frame()
    const durations = []
    const observer = new PerformanceObserver((entries) =>
      durations.push(...entries.getEntries().map((e) => e.duration)),
    )
    observer.observe({ entryTypes: ['longtask'] })
    for (let i = 1; i <= 120; i++) {
      list.scrollTop = ((list.scrollHeight - list.clientHeight) * i) / 120
      await frame()
    }
    await frame()
    durations.push(...observer.takeRecords().map((e) => e.duration))
    observer.disconnect()
    return { durations, recycled, gridFocused, shifted, focusRetained, detached }
  })
  expect(samples.recycled).toBe(true)
  expect(samples.gridFocused).toBe(true)
  expect(samples.shifted).toBe(true)
  expect(samples.focusRetained).toBe(true)
  expect(samples.detached).toBe(false)
  await expect(grid).toBeFocused()
  const last = page.locator('#ThreadListItem-bench-4999')
  await expect(last).toBeVisible()
  await last.locator('.ThreadListItem-from').click({ modifiers: ['Control'] })
  await expect(last).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.ThreadListItem.isSelected')).toHaveCount(1)
  await info.attach('long-tasks.json', {
    body: JSON.stringify(samples.durations),
    contentType: 'application/json',
  })
  expect(Math.max(0, ...samples.durations)).toBeLessThanOrEqual(100)
})

for (const images of ['none', 'quoted', 'visible and quoted']) {
  test(`opens a large prefetched body with its trimmed reply intact (images: ${images})`, async ({ page, stack }) => {
    const { threads: [first] } = await stack.api('/lists/inbox')
    const message = (await stack.api('/threads/' + first.id)).messages.at(-1)
    const body = '<p>Current newsletter</p>'.repeat(2200)
    await page.route('**/threads/' + first.id, async route => {
      const response = await route.fetch()
      const thread = await response.json()
      const quotedImage = images === 'none' ? '' : '<img src="https://images.example/earlier.png">'
      const visibleImage = images === 'visible and quoted' ? '<img src="https://images.example/current.png">' : ''
      thread.messages.at(-1).bodyHtml = body + visibleImage + '<div class="gmail_quote">Earlier reply' + quotedImage + '</div>'
      thread.messages.at(-1).attachments = []
      await route.fulfill({ response, json: thread })
    })
    const prepared = page.waitForEvent('worker', w => w.url().includes('quote.worker'))
      .then(worker => new Promise(resolve => worker.once('close', resolve)))
    await page.goto(stack.web + '0/inbox')
    await expect(page.locator('.ThreadListItem.isHighlighted')).toHaveAttribute(
      'id', 'ThreadListItem-' + first.id,
    )
    await prepared
    await page.keyboard.press('Enter')
    const article = page.locator(`.MessagePane[data-message-id="${message.id}"]`)
    const visible = article.frameLocator('iframe[title^="Message from"]').locator('body')
    await expect(visible.locator('p')).toHaveCount(2200)
    await expect(visible).not.toContainText('Earlier reply')
    const showImages = article.getByRole('button', { name: 'Show images', exact: true })
    await expect(showImages).toHaveCount(images === 'none' ? 0 : 1)
    if (images === 'visible and quoted')
      await expect(visible.locator('img')).toHaveAttribute('src', /^data:/)
    await article.getByRole('button', { name: 'Show trimmed content' }).click()
    await expect(article.frameLocator('iframe[title="Trimmed content"]').locator('body'))
      .toHaveText('Earlier reply')
    if (images === 'none') return
    const image = article.frameLocator('iframe[title="Trimmed content"]').locator('img')
    await expect(image).toHaveAttribute('src', /^data:/)
    await page.route('https://images.example/**', route => route.fulfill({ status: 204 }))
    await showImages.click()
    await expect(image).toHaveAttribute('src', 'https://images.example/earlier.png')
    if (images === 'visible and quoted')
      await expect(visible.locator('img')).toHaveAttribute('src', 'https://images.example/current.png')
  })
}

test('prepares an expanded unread newsletter before a short final reply', async ({ page, stack }) => {
  const { threads: [first] } = await stack.api('/lists/inbox')
  const threadDetail = await stack.api('/threads/' + first.id)
  const newsletterId = threadDetail.messages.at(-1).id
  await page.route('**/threads/' + first.id, async route => {
    const response = await route.fetch()
    const thread = await response.json()
    const newsletter = thread.messages.at(-1)
    newsletter.bodyHtml = '<p>Field notes</p>'.repeat(2200)
    newsletter.isUnread = true
    thread.messages.push({
      ...newsletter, id: 'latest-note', isUnread: false, bodyHtml: '<p>Thanks!</p>',
      internalDate: newsletter.internalDate + 1000, date: newsletter.internalDate + 1000,
    })
    await route.fulfill({ response, json: thread })
  })
  const prepared = page.waitForEvent('worker', worker => worker.url().includes('quote.worker'))
    .then(worker => new Promise(resolve => worker.once('close', resolve)))
  await page.goto(stack.web + '0/inbox')
  await expect(page.locator('.ThreadListItem.isHighlighted')).toHaveAttribute('id', 'ThreadListItem-' + first.id)
  await prepared
  await page.keyboard.press('Enter')
  const newsletter = page.locator(`[data-message-id="${newsletterId}"]`)
  await expect(newsletter.frameLocator('iframe').locator('p')).toHaveCount(2200)
  await expect(page.frameLocator('[data-message-id="latest-note"] iframe').locator('body')).toHaveText('Thanks!')
})

test('opens a prefetched CID newsletter with its linked artwork and file card', async ({ page, stack }) => {
  const { threads: [first] } = await stack.api('/lists/inbox')
  await page.route('**/threads/' + first.id, async route => {
    const response = await route.fetch()
    const thread = await response.json()
    const message = thread.messages.at(-1)
    message.bodyHtml = '<p>Current edition</p>'.repeat(2200) + '<img src="cid:logo">' +
      '<div class="gmail_quote"><img src="cid:logo">Previous edition</div>'
    message.attachments = [
      { id: 'logo', contentId: 'logo', filename: 'logo.gif', mimeType: 'image/gif' },
      { id: 'notes', contentId: 'notes', filename: 'notes.pdf', mimeType: 'application/pdf' },
    ].map(file => ({ ...file, messageId: message.id, isInline: true, size: 100 }))
    await route.fulfill({ response, json: thread })
  })
  await page.route('**/attachments/*/logo', route => route.fulfill({
    contentType: 'image/gif',
    body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64'),
  }))
  const prepared = page.waitForEvent('worker', worker => worker.url().includes('quote.worker'))
    .then(worker => new Promise(resolve => worker.once('close', resolve)))
  await page.goto(stack.web + '0/inbox')
  await prepared
  await page.keyboard.press('Enter')
  const visible = page.frameLocator('iframe[title^="Message from"]').last()
  await expect(visible.locator('img')).toHaveAttribute('src', /\/attachments\/[^/]+\/logo$/)
  await expect.poll(() => visible.locator('img').evaluate(img => img.naturalWidth)).toBe(1)
  await expect(visible.locator('body')).not.toContainText('Previous edition')
  await expect(page.locator('.Attachment-name', { hasText: 'notes.pdf' })).toBeVisible()
  await expect(page.locator('.Attachment-name', { hasText: 'logo.gif' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Show trimmed content' }).last().click()
  const quoted = page.frameLocator('iframe[title="Trimmed content"]')
  await expect(quoted.locator('img')).toHaveAttribute('src', /\/attachments\/[^/]+\/logo$/)
  await expect(quoted.locator('body')).toContainText('Previous edition')
})

test('opens a prepared plain-text body and expands its trimmed reply', async ({ page, stack }) => {
  const { threads: [first] } = await stack.api('/lists/inbox')
  await page.route('**/threads/' + first.id, async route => {
    const response = await route.fetch()
    const thread = await response.json()
    const message = thread.messages.at(-1)
    delete message.bodyHtml
    message.bodyText = 'Current <edition> & notes\n'.repeat(2200) + '> Earlier reply'
    message.attachments = []
    await route.fulfill({ response, json: thread })
  })
  const prepared = page.waitForEvent('worker', w => w.url().includes('quote.worker'))
    .then(worker => new Promise(resolve => worker.once('close', resolve)))
  await page.goto(stack.web + '0/inbox')
  await prepared
  await page.keyboard.press('Enter')
  const body = page.frameLocator('iframe[title^="Message from"]').last().locator('body')
  await expect(body.locator('br')).toHaveCount(2200)
  await expect(body).toContainText('Current <edition> & notes')
  await expect(body).not.toContainText('Earlier reply')
  await page.getByRole('button', { name: 'Show trimmed content' }).last().click()
  await expect(page.frameLocator('iframe[title="Trimmed content"]').locator('blockquote')).toHaveText('Earlier reply')
})

test('cursor preloads nearby bodies and opens a warmed conversation offline', async ({
  page,
  context,
  stack,
}) => {
  const completed = new Set()
  page.on('requestfinished', (request) => {
    const match = new URL(request.url()).pathname.match(/\/threads\/([^/]+)$/)
    if (match) completed.add(match[1])
  })
  await page.goto(stack.web + '0/inbox')
  const inboxRows = rows(page)
  await expect(inboxRows.nth(3)).toBeVisible()
  const ids = await inboxRows.evaluateAll((nodes) =>
    nodes.slice(0, 4).map((n) => n.id.slice('ThreadListItem-'.length)),
  )
  await expect
    .poll(() => ids.slice(0, 2).every((id) => completed.has(id)))
    .toBe(true)
  await page.keyboard.press('j')
  await expect.poll(() => completed.has(ids[2])).toBe(true)
  expect(completed.has(ids[3])).toBe(false)
  await context.setOffline(true)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(stack.web + '0/thread/' + ids[1])
  await expect(
    page
      .locator('iframe.SandboxedRender:visible')
      .last()
      .contentFrame()
      .locator('body'),
  ).toHaveText(/\S/)
})

test('a late split summary keeps the highlighted body available offline', async ({
  page,
  context,
  stack,
}) => {
  const { threads: [highlight] } = await stack.api('/lists/inbox')
  const important = await stack.api('/lists/important')
  const split = important.threads.some((t) => t.id === highlight.id)
    ? 'important'
    : 'other'
  let release
  const held = new Promise((resolve) => {
    release = resolve
  })
  await page.route('**/lists/' + split, async (route) => {
    await held
    await route.continue()
  })
  const preloaded = page.waitForEvent('requestfinished', (request) =>
    request.url().endsWith('/threads/' + highlight.id),
  )
  try {
    await page.goto(stack.web + '0/inbox')
    await preloaded
  } finally {
    release()
  }
  const tab = page.getByRole('tab', { name: new RegExp(split, 'i') })
  await expect(tab.locator('.Folder-count')).toBeVisible()
  await context.setOffline(true)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(stack.web + '0/thread/' + highlight.id)
  await expect(
    page.locator('iframe.SandboxedRender:visible').last().contentFrame().locator('body'),
  ).toHaveText(/\S/)
})

test('expanding a quote keeps the wide message fitted to its original width', async ({ page, stack }) => {
  const { threads: [first] } = await stack.api('/lists/inbox')
  const detail = await stack.api('/threads/' + first.id)
  const message = detail.messages.at(-1)
  message.bodyHtml = '<table width="960"><tr><td>Field Notes</td></tr></table>' +
    '<p>Newsletter paragraph</p>'.repeat(200) + '<div class="gmail_quote">Last edition</div>'
  await page.route('**/threads/' + first.id, route => route.fulfill({ json: detail }))
  await page.goto(stack.web + '0/thread/' + first.id)
  const article = page.locator(`.MessagePane[data-message-id="${message.id}"]`)
  const frame = article.locator('iframe[title^="Message from"]')
  await expect(frame).toHaveCSS('width', '960px')
  const toggle = article.getByRole('button', { name: 'Show trimmed content' })
  await toggle.scrollIntoViewIfNeeded()
  const watch = await frame.evaluateHandle(async node => {
    await node.contentDocument.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const widths = []
    const observer = new MutationObserver(records => {
      for (const record of records) {
        widths.push(record.oldValue?.match(/(?:^|;)\s*width:\s*([^;]+)/)?.[1])
      }
    })
    observer.observe(node, { attributes: true, attributeFilter: ['style'], attributeOldValue: true })
    return { widths, observer }
  })
  await toggle.click()
  await expect(article.frameLocator('iframe[title="Trimmed content"]').locator('body')).toHaveText('Last edition')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await frame.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect(frame).toHaveCSS('width', '960px')
  const widths = await watch.evaluate(({ widths, observer }) => {
    observer.disconnect()
    return widths
  })
  expect(widths).not.toContain('640px')
})

test('an unrelated thread change keeps the highlighted body warm', async ({ page, stack }) => {
  const inbox = await stack.api('/lists/inbox')
  // Opening a read conversation avoids a second event from marking it read.
  const first = inbox.threads.find(t => !t.unreadCount && !t.hasDrafts && t.messageCount === 1)
  const others = inbox.threads.filter(t => t.id !== first.id)
  const changed = others[0]
  let socket
  await page.routeWebSocket('**/events', ws => { socket = ws })
  let refreshed = false
  await page.route('**/lists/inbox*', route => route.fulfill({ json: {
    ...inbox,
    threads: [first, ...others.map(t => refreshed && t.id === changed.id
      ? { ...t, subject: 'Updated other conversation' }
      : t)],
  } }))
  const detailPath = '/threads/' + first.id
  let reads = 0
  page.on('request', req => { if (req.url().endsWith(detailPath)) reads++ })
  const warmed = page.waitForResponse(res => res.url().endsWith(detailPath))
  await page.goto(stack.web + '0/inbox')
  await expect(page.locator('.ThreadListItem.isHighlighted')).toHaveId('ThreadListItem-' + first.id)
  await (await warmed).finished()
  refreshed = true
  socket.send(JSON.stringify({
    type: 'threads.changed', accountId: stack.account, threadIds: [changed.id], listIds: ['inbox'],
  }))
  await expect(rows(page).filter({ hasText: 'Updated other conversation' })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.frameLocator('.SandboxedRender').locator('body')).toContainText(/\S/)
  expect(reads).toBe(1)
})
