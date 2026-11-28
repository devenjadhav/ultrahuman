import { test, expect, rows, focus, rowId, hasLabel } from '../fixture.mjs'

test('shortcut help and split tabs @smoke', async ({ inbox: p }) => {
  await p.keyboard.press('Shift+?')
  await expect(p.locator('.ShortcutsHelp')).toBeVisible()
  await p.keyboard.press('Escape')
  await expect(p.locator('.ShortcutsHelp')).toBeHidden()
  const important = p.getByRole('tab', { name: /Important/ })
  await p.keyboard.press('Tab')
  await expect(important).toHaveAttribute('aria-selected', 'true')
  await expect(
    p.getByRole('grid', { name: 'Important conversations' }),
  ).toBeVisible()
  const other = p.getByRole('tab', { name: /Other/ })
  await other.press('Enter')
  await expect(other).toHaveAttribute('aria-selected', 'true')
  await important.press('Space')
  await expect(important).toHaveAttribute('aria-selected', 'true')
})

async function command(p, name) {
  await p.keyboard.press('Control+k')
  const input = p.locator('.Command-input')
  await input.fill(name)
  await input.press('Enter')
}
test('palette Mark Done archives the focused conversation', async ({
  inbox: p,
  stack,
}) => {
  const id = await rowId(focus(p))
  await command(p, 'Mark Done')
  await expect(p.locator('#ThreadListItem-' + id)).toBeHidden()
  await expect.poll(() => hasLabel(stack, id, 'INBOX')).toBe(false)
})
test('theme change survives reload', async ({ inbox: p }) => {
  await command(p, 'Enable Dark Theme')
  await expect(p.locator('body')).toHaveAttribute('data-origin-mode', 'dark')
  await p.reload()
  await expect(p.locator('body')).toHaveAttribute('data-origin-mode', 'dark')
})

test('Increase Unread Contrast changes row weights and preserves the unread dot', async ({ inbox: p }) => {
  const read = rows(p).and(p.locator('.isRead')).first()
  const unread = rows(p).and(p.locator(':not(.isRead)')).first()
  for (const mode of ['Default', 'Increase Unread Contrast', 'Decrease Unread Contrast']) {
    if (mode !== 'Default') await command(p, mode)
    const increased = mode === 'Increase Unread Contrast'
    await expect(read.locator('.ThreadListItem-from-label-font')).toHaveCSS('font-weight', increased ? '400' : '700')
    await expect(read.locator('.ThreadListItem-subject')).toHaveCSS('font-weight', '400')
    await expect(unread.locator('.ThreadListItem-from-label-font')).toHaveCSS('font-weight', '700')
    await expect(unread.locator('.ThreadListItem-subject')).toHaveCSS('font-weight', increased ? '600' : '400')
    const dot = unread.locator('.ThreadStatus-unread')
    const style = await dot.evaluate(el => {
      const { content, backgroundImage, transform } = getComputedStyle(el, '::before')
      return { content, backgroundImage, transform }
    })
    expect(style.content).toBe('" "')
    expect(style.backgroundImage).toContain('data:image/svg+xml')
    expect(style.transform).toBe('none')
  }
})

for (const folder of ['trash', 'snoozed']) {
  test('move focused thread to ' + folder, async ({ inbox: p, stack }) => {
    const id = await rowId(focus(p))
    if (folder === 'trash') await p.keyboard.press('Shift+#')
    else {
      await p.keyboard.press('h')
      await p.getByRole('combobox', { name: 'Remind me' }).press('Enter')
    }
    await expect(p.locator('#ThreadListItem-' + id)).toBeHidden()
    await p.goto(stack.web + '0/list/' + folder)
    await expect(p.locator('#ThreadListItem-' + id)).toBeVisible()
    await expect
      .poll(() => hasLabel(stack, id, folder === 'trash' ? 'TRASH' : 'INBOX'))
      .toBe(folder === 'trash')
  })
}
test('apply user label through picker', async ({ inbox: p, stack }) => {
  const id = await rowId(focus(p))
  const labels = await stack.api('/labels')
  const target = labels.find(
    (l) => l.type === 'user' && !l.name.startsWith('['),
  )
  const had = await hasLabel(stack, id, target.id)
  await p.keyboard.press('l')
  const input = p.locator('.Command-input')
  await input.fill(target.name)
  await input.press('Enter')
  await expect.poll(() => hasLabel(stack, id, target.id)).toBe(!had)
})
test('from operator returns matching threads and highlights the sender', async ({
  inbox: p,
  stack,
}) => {
  const query = 'from:letters@fieldnotes.example'
  await p.keyboard.press('/')
  const input = p.locator('textarea.SearchBar-input')
  await input.fill(query)
  await input.press('Enter')
  await expect(p).toHaveURL(/search\?q=/)
  const results = (
    await stack.provider('threads?q=' + encodeURIComponent(query))
  ).threads
  await expect(rows(p).first()).toContainText('Field Notes')
  expect(results.map((t) => t.id)).toContain(await rowId(rows(p).first()))
  await expect(
    rows(p).first().locator('.ThreadListItem-from .Snippet-highlight').first(),
  ).toBeVisible()
})
test('newsletter deep link renders body and allows images', async ({
  page: p,
  stack,
}) => {
  const { threads } = await stack.provider(
    'threads?q=from%3Aletters%40fieldnotes.example',
  )
  await p.route('https://metrics.example/**', (route) =>
    route.fulfill({ status: 204 }),
  )
  await p.goto(stack.web + '0/thread/' + threads[0].id)
  const frame = p
    .locator('iframe.SandboxedRender:visible')
    .last()
    .contentFrame()
  await expect(frame.locator('body')).toContainText('Field Notes')
  const show = p.getByRole('button', { name: 'Show images' })
  await expect(
    frame.locator('img[src^="https://metrics.example"]'),
  ).toHaveCount(0)
  await show.click()
  await expect(
    frame.locator('img[src^="https://metrics.example"]'),
  ).toHaveCount(1)
})
test('download receipt attachment from thread', async ({ page: p, stack }) => {
  const { threads } = await stack.provider('threads?q=subject%3A80003')
  await p.goto(stack.web + '0/thread/' + threads[0].id)
  const download = p.waitForEvent('download')
  await p.getByLabel('Download receipt.pdf').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('receipt.pdf')
  const chunks = []
  for await (const chunk of await file.createReadStream()) chunks.push(chunk)
  expect(Buffer.concat(chunks).toString('ascii', 0, 4)).toBe('%PDF')
})
test('an uncached image preview recovers on reconnect', async ({ page, context, stack }) => {
  const raw = Buffer.from([
    'From: Studio <studio@example.org>', 'To: you@example.com',
    'Subject: Photo proof', 'Message-ID: <photo-proof@e2e>',
    'Date: ' + new Date().toUTCString(), 'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary=proof', '', '--proof',
    'Content-Type: text/plain', '', 'Photo attached.', '--proof',
    'Content-Type: image/png', 'Content-Disposition: attachment; filename="proof.png"',
    'Content-Transfer-Encoding: base64', '',
    'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAA6ElEQVR4nO2YwQ3CMBAECaITkCiAHuDFkyqgDyqgGXqgA6gFHpbywBJyfBNWlneeiWXvyGc5l2F7PC04rpcDOFsJyz+vh2MBNRZQYwE1FlBjATWr+abevV9fTx7DGl+FF8hz569AE7iEfqSvGFYCKXA/b8oHUw6YwKT0CcSBEahIn4g7AALV6RNBh+bvge4FgvWTiFRR9zsgxwJquhfY357xEJGP0+53QA4gEKyiYHPD7EC1Q7w1w0qowgFpLMkzMMmBaovhQ1wYC2zq+b8SY7hWf6uMzBE3x/eAGguosYAaC6ixgJrmBT6XvzNcJhi4NAAAAABJRU5ErkJggg==',
    '--proof--', '',
  ].join('\r\n')).toString('base64url')
  const { threadId } = await stack.provider('messages/insert', {
    method: 'POST', body: JSON.stringify({ raw, labelIds: ['INBOX'] }),
  })
  await expect.poll(async () => (await stack.api('/lists/inbox')).threads.map(t => t.id),
    { timeout: 15000 }).toContain(threadId)

  // A failed thumbnail leaves the photo unavailable locally when connectivity drops.
  await page.route('**/attachments/**', route => route.abort(), { times: 1 })
  const thumbnail = page.waitForEvent('requestfailed', r => r.url().includes('/attachments/'))
  await page.goto(stack.web + '0/thread/' + threadId)
  await thumbnail
  await context.setOffline(true)
  await page.locator('.Attachment-container').filter({ hasText: 'proof.png' }).press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Attachment preview' })
  await expect(dialog.getByRole('status')).toHaveText(
    'This image is not available offline. Please check your connection and try again.',
  )
  await context.setOffline(false)
  const image = dialog.getByRole('img', { name: 'proof.png' })
  await expect(image).toHaveJSProperty('naturalWidth', 64)
  await image.evaluate(element => element.decode())
  await expect(dialog.getByRole('status')).toHaveCount(0)
  await context.setOffline(true)
  await expect(image).toBeVisible()
})
test('an unavailable offline PDF loads in the same preview after reconnection', async ({ page, context, stack }) => {
  const { threads } = await stack.provider('threads?q=subject%3A80003')
  await page.goto(stack.web + '0/thread/' + threads[0].id)
  const attachment = page.locator('.Attachment-container').filter({ hasText: 'receipt.pdf' })
  await expect(attachment).toBeVisible()
  await context.setOffline(true)
  await attachment.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Attachment preview' })
  await expect(dialog.getByRole('status')).toHaveText(
    'This PDF is not available offline. Please check your connection and try again.',
  )
  await context.setOffline(false)
  const pdf = dialog.locator('iframe[title="receipt.pdf"]')
  await expect(pdf).toHaveAttribute('src', /^blob:/)
  await expect(dialog.getByRole('status')).toHaveCount(0)
  await context.setOffline(true)
  await expect(pdf).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})
test('Download all recovers in the open reader after attachment data was unavailable offline', async ({ page, context, stack }) => {
  const raw = Buffer.from([
    'From: Studio <studio@example.org>', 'To: you@example.com',
    'Subject: Cover proofs', 'Message-ID: <cover-proofs@e2e>',
    'Date: ' + new Date().toUTCString(), 'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary=files', '',
    '--files', 'Content-Type: text/plain', '', 'Attached are both proofs.',
    ...['front', 'back'].flatMap(name => [
      '--files', 'Content-Type: text/plain',
      'Content-Disposition: attachment; filename="' + name + '.txt"', '', name + ' proof',
    ]),
    '--files--', '',
  ].join('\r\n')).toString('base64url')
  const { threadId } = await stack.provider('messages/insert', {
    method: 'POST', body: JSON.stringify({ raw, labelIds: ['INBOX'] }),
  })
  await expect.poll(async () => (await stack.api('/lists/inbox')).threads.map(t => t.id),
    { timeout: 15000 }).toContain(threadId)
  await page.goto(stack.web + '0/thread/' + threadId)
  const button = page.getByRole('button', { name: 'Download all' })
  await expect(button).toBeVisible()
  await context.setOffline(true)
  await button.click()
  const alert = page.getByRole('alertdialog', { name: 'Sorry!' })
  await expect(alert).toContainText('These attachments are not available offline.')
  await expect(alert).toContainText('Please check your connection and try again.')
  await expect(alert.getByRole('button', { name: 'OK' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(alert).toBeHidden()
  await expect(button).toBeFocused()
  await context.setOffline(false)
  const download = page.waitForEvent('download')
  await button.press('Space')
  const zip = await download
  expect(zip.suggestedFilename()).toBe('Cover proofs.zip')
  expect(await zip.failure()).toBeNull()
})

test('429 during history sync recovers and incoming unread mail appears at top', async ({
  page: p,
  stack,
}) => {
  await p.addInitScript(() => {
    window.badgeCalls = []
    const ok = async () => undefined
    const subscribe = () => () => {}
    window.NativeApi = {
      getAccount: ok,
      setAccount: ok,
      getServerBaseUrl: ok,
      setTabTitle: ok,
      setTheme: ok,
      setBackdropState: ok,
      createNotification: ok,
      setBadge: async (count) => window.badgeCalls.push(count),
      onDeepLink: subscribe,
      onNotificationClick: subscribe,
      onKeyboardShortcuts: subscribe,
      onPowerEvent: subscribe,
    }
  })
  await p.goto(stack.web + '0/inbox')
  await expect(rows(p).first()).toBeVisible()
  await expect
    .poll(() => p.evaluate(() => Number(window.badgeCalls.at(-1))))
    .toBeGreaterThan(0)
  const unread = await p.evaluate(() => Number(window.badgeCalls.at(-1)))
  await stack.fault()
  await expect.poll(stack.logs).toMatch(/history 429/)
  await expect(rows(p).first()).toBeVisible()
  const raw = Buffer.from(
    [
      'From: Arrival <arrival@example.org>',
      'To: you@example.com',
      'Subject: Regression arrival',
      'Date: ' + new Date().toUTCString(),
      'Message-ID: <arrival@e2e>',
      '',
      'New message',
    ].join('\r\n'),
  ).toString('base64url')
  await stack.provider('messages/insert', {
    method: 'POST',
    body: JSON.stringify({ raw, labelIds: ['INBOX', 'UNREAD'] }),
  })
  await expect(rows(p).first()).toContainText('Regression arrival', {
    timeout: 15000,
  })
  await expect
    .poll(() => p.evaluate(() => Number(window.badgeCalls.at(-1))))
    .toBe(unread + 1)
  await expect(p).toHaveTitle(new RegExp('Inbox \\(' + (unread + 1) + '\\)'))
})

test('typing shows local search hits while the provider request is held', async ({ inbox: p, stack }) => {
  const disk = await stack.api('/search?q=Saturday')
  const inbox = await stack.api('/lists/inbox')
  const extra = inbox.threads.find(t => !disk.threads.some(hit => hit.id === t.id))
  expect(extra).toBeTruthy()
  const threads = [...disk.threads, extra]
  const merged = { ...disk, threads, totalEstimate: threads.length }
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const provider = (url) => url.pathname.endsWith('/search') &&
    url.searchParams.get('q') === 'Saturday' && url.searchParams.has('remote')
  await p.route(provider, async (route) => {
    await gate
    await route.fulfill({ json: merged })
  })
  try {
    await p.keyboard.press('/')
    const request = p.waitForRequest((r) => provider(new URL(r.url())))
    await p.locator('textarea.SearchBar-input').fill('Saturday')
    await request
    await expect(rows(p).first()).toContainText(/Saturday/i)
    await expect(p.locator('.SearchResults-header')).toContainText('Searching Gmail…')
  } finally {
    release()
  }
  await expect(p.locator('.SearchResults-header p')).toHaveCount(0)
  await expect(p.locator('#ThreadListItem-' + extra.id)).toBeVisible()
})

test('failed search stream keeps local results and Retry repeats the current query', async ({
  inbox: p,
  stack,
}) => {
  const query = 'from:letters@fieldnotes.example'
  const path = new URL('/api/' + stack.account + '/search', stack.web)
  const preview = await stack.api('/search?' + new URLSearchParams({ q: query }))
  expect(preview.threads.length).toBeGreaterThan(0)
  let fault = 'interrupted'
  const attempts = []
  const currentQuery = (url) =>
    url.origin === path.origin &&
    url.pathname === path.pathname &&
    url.searchParams.get('q') === query
  await p.route(currentQuery, async (route) => {
    attempts.push(fault)
    if (fault === 'interrupted') {
      await route.fulfill({
        contentType: 'application/x-ndjson',
        body:
          JSON.stringify({ ...preview, partial: true, partialReason: 'pending' }) + '\n',
      })
    } else if (fault === '500') {
      await route.fulfill({ status: 500, json: { error: 'fixture detail' } })
    } else await route.continue()
  })
  await p.keyboard.press('/')
  const input = p.locator('textarea.SearchBar-input')
  await input.fill(query)
  await input.press('Enter')
  const toast = p.locator('.Notification-content.error')
  await expect(toast).toHaveText(/Sorry! Something went wrong\./)
  await expect(rows(p).first()).toContainText('Field Notes')
  const subject = rows(p).first().locator('.ThreadListItem-subject')
  await expect(subject).toBeVisible()
  await expect(p.locator('.SearchResults-header')).toContainText(preview.threads.length + ' conversations')
  await expect(p.locator('body')).not.toContainText('Search stream interrupted')
  fault = '500'
  await toast.getByRole('button', { name: 'Retry' }).click()
  await expect.poll(() => attempts.at(-1)).toBe('500')
  await expect(toast).toBeVisible()
  await expect(p.locator('body')).not.toContainText('fixture detail')
  await toast.getByRole('button', { name: 'Dismiss' }).click()
  const retry = p.getByRole('button', { name: 'Retry' })
  await expect(retry).toBeFocused()
  await expect(subject).toBeVisible()
  fault = 'recovered'
  await retry.press('Enter')
  await expect(retry).toHaveCount(0)
  await expect(rows(p).first()).toContainText('Field Notes')
  await expect(p.getByRole('grid')).toBeFocused()
  await expect(p.locator('.SearchResults-header')).toContainText(/conversation/)
  expect(attempts.at(-1)).toBe('recovered')
})

test('offline folder load recovers with Retry after reconnection', async ({
  inbox: p,
  context,
}) => {
  await context.setOffline(true)
  const bar = p.locator('.MessageBar')
  await expect(bar).toHaveText('Offline')
  await expect(bar).toHaveCSS('height', '32px')
  await expect(bar).toHaveCSS('width', (await p.locator('.Main').boundingBox()).width + 'px')
  await expect(p.locator('.NotificationsStack')).toHaveCSS('bottom', '64px')
  await p.keyboard.press('g')
  await p.keyboard.press('t')
  const toast = p.locator('.Notification-content.error')
  await expect(toast).toContainText('Sorry! Something went wrong.')
  await expect(p.locator('body')).not.toContainText('Failed to fetch')
  await context.setOffline(false)
  await expect(p.locator('.MessageBar')).toHaveCount(0)
  await toast.getByRole('button', { name: 'Retry' }).click()
  await expect(toast).toHaveCount(0)
  await expect(p.getByLabel('Sent conversations', { exact: true })).toBeFocused()
})

test('retry label creation applies the new label to the original conversation', async ({
  inbox: p,
  stack,
}) => {
  const id = await rowId(focus(p))
  const route = '**/api/*/modifiers'
  await p.route(route, (r) =>
    r.request().postDataJSON().type === 'createLabel'
      ? r.fulfill({ status: 500, json: { error: 'fixture-label-failure' } })
      : r.continue(),
  )
  await p.keyboard.press('l')
  const input = p.getByRole('combobox')
  const name = 'Project review'
  await input.fill(name)
  await input.press('Enter')
  await p.getByRole('button', { name: 'Create', exact: true }).click()
  const error = p.locator('.Notification-content.error')
  await expect(error).toContainText('Sorry! Failed to create label.')
  await expect(p.locator('body')).not.toContainText('fixture-label-failure')
  await p.keyboard.press('j')
  const other = await rowId(focus(p))
  expect(other).not.toBe(id)
  await p.unroute(route)
  await error.getByRole('button', { name: 'Try Again' }).press('Enter')
  await expect(error).toHaveCount(0)
  await expect(p.getByRole('grid')).toBeFocused()
  const matches = async () =>
    (await stack.provider('labels')).labels.filter((l) => l.name === name)
  await expect.poll(async () => (await matches()).length).toBe(1)
  const label = (await matches())[0].id
  await expect.poll(() => hasLabel(stack, id, label)).toBe(true)
  expect(await hasLabel(stack, other, label)).toBe(false)
})

test('offline label creation shows the offline alert and returns focus to the list', async ({
  inbox: p,
}) => {
  await p.keyboard.press('l')
  const input = p.getByRole('combobox')
  await input.fill('Offline project')
  await input.press('Enter')
  await p.context().setOffline(true)
  await p.getByRole('button', { name: 'Create', exact: true }).click()
  const alert = p.getByRole('alertdialog', { name: 'Sorry!' })
  await expect(alert).toContainText('please check your internet connection and try again.')
  await expect(alert.getByRole('button', { name: 'OK' })).toBeVisible()
  await expect(p.locator('.Notification-content.error')).toHaveCount(0)
  await p.keyboard.press('Escape')
  await expect(alert).toHaveCount(0)
  await expect(p.getByRole('grid')).toBeFocused()
})

test('reader mute retries label creation on the original conversation', async ({
  inbox: p,
  stack,
}) => {
  const id = await rowId(focus(p))
  const other = await rowId(rows(p).nth(1))
  await p.keyboard.press('Enter')
  await expect(p.locator('iframe.SandboxedRender:visible').first()).toBeVisible()
  const route = '**/api/*/modifiers'
  await p.route(route, (r) =>
    r.request().postDataJSON().type === 'createLabel'
      ? r.fulfill({ status: 500, json: { error: 'fixture-mute-label-failure' } })
      : r.continue(),
  )
  await p.keyboard.press('Shift+m')
  const toast = p.locator('.Notification')
  await expect(toast).toHaveCount(1)
  await expect(toast).toContainText('Sorry! Failed to create label.')
  await expect(p.locator('body')).not.toContainText('fixture-mute-label-failure')
  expect(await hasLabel(stack, id, 'INBOX')).toBe(true)
  await p.keyboard.press('Escape')
  await p.keyboard.press('j')
  await expect(focus(p)).toHaveAttribute('id', 'ThreadListItem-' + other)
  await p.unroute(route)
  await toast.getByRole('button', { name: 'Try Again' }).press('Enter')
  const matches = async () =>
    (await stack.provider('labels')).labels.filter((l) => l.name === '[Superhuman]/Muted')
  await expect.poll(async () => (await matches()).length).toBe(1)
  const label = (await matches())[0].id
  await expect.poll(() => hasLabel(stack, id, label)).toBe(true)
  await expect.poll(() => hasLabel(stack, id, 'INBOX')).toBe(false)
  expect(await hasLabel(stack, other, label)).toBe(false)
  expect(await hasLabel(stack, other, 'INBOX')).toBe(true)
  await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible()
  await p.keyboard.press('z')
  await expect.poll(() => hasLabel(stack, id, 'INBOX')).toBe(true)
  await expect.poll(() => hasLabel(stack, id, label)).toBe(false)
})

test('non-archiving reminder retries offline on the original conversation', async ({
  inbox: page,
  stack,
}) => {
  const original = await rowId(focus(page))
  const target = page.locator('#ThreadListItem-' + original)
  const reminder = async (id) => (await stack.api('/threads/' + id)).meta.reminder
  await command(page, 'Remind Without Archiving')
  const picker = page.locator('.Command-input')
  await picker.fill('tomorrow')
  await page.context().setOffline(true)
  await picker.press('Enter')
  const error = page.locator('.Notification-content.error')
  const retry = error.getByRole('button', { name: 'Try Again' })
  await expect(error).toContainText('Sorry! Something went wrong.')
  await retry.press('Enter')
  await expect(retry).toBeVisible()
  await expect(page.locator('.Notification-content')).toHaveCount(1)
  await expect(target).toBeVisible()
  expect(await reminder(original)).toBeFalsy()
  await page.keyboard.press('j')
  const neighbour = await rowId(focus(page))
  expect(neighbour).not.toBe(original)
  await page.context().setOffline(false)
  await retry.press('Enter')
  const success = page.locator('.Notification-content').filter({ hasText: /^Reminder set:/ })
  await expect(success).toContainText('if no reply.')
  await expect(success.getByText('Undo', { exact: true })).toBeVisible()
  await expect(error).toHaveCount(0)
  await expect.poll(() => reminder(original)).toMatchObject({ onlyIfNoReply: true })
  expect((await reminder(original)).at).toBeGreaterThan(Date.now())
  expect(await reminder(neighbour)).toBeFalsy()
  expect(await hasLabel(stack, original, 'INBOX')).toBe(true)
  await page.keyboard.press('z')
  await expect.poll(() => reminder(original)).toBeFalsy()
  await expect(success).toHaveCount(0)
})

for (const [shortcut, text] of [
  ['#', 'Moved to Trash.'],
  ['!', 'Marked as Spam.'],
  ['Shift+m', 'Muted.'],
  ['v', 'Moved and Marked Done.'],
]) {
  test('reader confirms ' + shortcut + ' with one undoable action notice', async ({ inbox: page, stack }) => {
    const id = await rowId(focus(page))
    const next = await rowId(rows(page).nth(1))
    await page.keyboard.press('Enter')
    await expect(page.locator('iframe.SandboxedRender:visible').first()).toBeVisible()
    await page.keyboard.press(shortcut)
    if (shortcut === '!') await page.locator('.Command-input').press('Enter')
    if (shortcut === 'v') {
      const label = (await stack.api('/labels')).find((l) => l.type === 'user' && !l.name.startsWith('['))
      const input = page.locator('.Command-input')
      await input.fill(label.name)
      await input.press('Enter')
    }
    await expect(page).toHaveURL(new URL('/0/thread/' + next, stack.web).href)
    const toast = page.locator('.Notification')
    await expect(toast).toHaveCount(1)
    await expect(toast.locator('.Notification-text')).toHaveText(text)
    await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible()
    await expect.poll(() => hasLabel(stack, id, 'INBOX')).toBe(false)
    await page.keyboard.press('z')
    await expect(toast).toHaveCount(0)
    await expect.poll(() => hasLabel(stack, id, 'INBOX')).toBe(true)
  })
}

test('reader keyboard snooze advances after retry and Undo restores its original conversation', async ({ inbox: page, stack }) => {
  const original = await rowId(focus(page))
  const next = await rowId(rows(page).nth(1))
  await page.keyboard.press('Enter')
  await expect(page.locator('iframe.SandboxedRender:visible').first()).toBeVisible()
  await page.route('**/api/*/modifiers', (route) =>
    route.request().postDataJSON().type === 'snooze'
      ? route.fulfill({ status: 500, json: { error: 'fixture-snooze-failure' } })
      : route.continue(),
  )
  await page.keyboard.press('h')
  const picker = page.getByRole('combobox', { name: 'Remind me' })
  await picker.fill('tomorrow')
  await picker.press('Enter')
  const error = page.locator('.Notification-content.error')
  await expect(error).toContainText('Sorry! Something went wrong.')
  await expect(page).toHaveURL(new URL('/0/thread/' + original, stack.web).href)
  await page.unroute('**/api/*/modifiers')
  await error.getByRole('button', { name: 'Try Again' }).press('Enter')
  await expect(page).toHaveURL(new URL('/0/thread/' + next, stack.web).href)
  const notice = page.locator('.Notification')
  await expect(notice).toHaveCount(1)
  await expect(notice.locator('.Notification-text')).toHaveText(/^Reminder set: .+ if no reply\.$/)
  await expect(notice.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect.poll(() => hasLabel(stack, original, 'INBOX')).toBe(false)
  await page.keyboard.press('z')
  await expect(notice).toHaveCount(0)
  await expect.poll(() => hasLabel(stack, original, 'INBOX')).toBe(true)
  await page.getByRole('button', { name: 'Back to list' }).click()
  await expect(page.locator('#ThreadListItem-' + original)).toBeVisible()
})

test('a pending keyboard snooze leaves the newly opened reader in place', async ({ inbox: page, stack }) => {
  const original = await rowId(focus(page))
  const next = await rowId(rows(page).nth(1))
  await page.keyboard.press('Enter')
  await expect(page.locator('iframe.SandboxedRender:visible').first()).toBeVisible()
  let release
  const held = new Promise((resolve) => { release = resolve })
  await page.route('**/api/*/modifiers', async (route) => {
    if (route.request().postDataJSON().type === 'snooze') await held
    await route.continue()
  })
  await page.keyboard.press('h')
  const picker = page.getByRole('combobox', { name: 'Remind me' })
  await picker.fill('tomorrow')
  await picker.press('Enter')
  const nextURL = new URL('/0/thread/' + next, stack.web).href
  try {
    await expect(page.locator('.Notification-text')).toHaveText(/^Reminder set:/)
    await page.keyboard.press('j')
    await expect(page).toHaveURL(nextURL)
  } finally {
    release()
  }
  await expect.poll(() => hasLabel(stack, original, 'INBOX')).toBe(false)
  await expect(page).toHaveURL(nextURL)
  await page.keyboard.press('z')
  await expect.poll(() => hasLabel(stack, original, 'INBOX')).toBe(true)
})
