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
    return { durations, recycled, gridFocused }
  })
  expect(samples.recycled).toBe(true)
  expect(samples.gridFocused).toBe(true)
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
