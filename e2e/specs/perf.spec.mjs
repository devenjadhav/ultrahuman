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
  const samples = await page
    .locator('.ThreadList:visible')
    .evaluate(async (list) => {
      await document.fonts.ready
      const durations = []
      const observer = new PerformanceObserver((entries) =>
        durations.push(...entries.getEntries().map((e) => e.duration)),
      )
      observer.observe({ entryTypes: ['longtask'] })
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve))
      for (let i = 1; i <= 120; i++) {
        list.scrollTop = ((list.scrollHeight - list.clientHeight) * i) / 120
        await frame()
      }
      await frame()
      durations.push(...observer.takeRecords().map((e) => e.duration))
      observer.disconnect()
      return durations
    })
  await expect(page.locator('#ThreadListItem-bench-4999')).toBeVisible()
  await info.attach('long-tasks.json', {
    body: JSON.stringify(samples),
    contentType: 'application/json',
  })
  expect(Math.max(0, ...samples)).toBeLessThanOrEqual(100)
})
