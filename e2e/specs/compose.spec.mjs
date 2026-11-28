import { test, expect, focus, rowId, rows } from '../fixture.mjs'
const body = (p) => p.frameLocator('iframe.Sandbox').getByRole('textbox')
async function compose(p, stack, subject) {
  const contact = (await stack.api('/contacts')).find(
    (c) => c.email !== 'you@example.com',
  )
  await p.keyboard.press('c')
  await p.getByRole('combobox', { name: 'To', exact: true }).fill(contact.email)
  await p.getByRole('option').filter({ hasText: contact.email }).first().click()
  await p.getByPlaceholder('Subject').fill(subject)
  await body(p).fill('Regression message body.')
  return contact.email
}
test('compose with autocomplete and send with Control+Enter', async ({
  inbox: p,
  stack,
}) => {
  const subject = 'Regression send'
  const recipient = await compose(p, stack, subject)
  await body(p).press('Control+Enter')
  await expect
    .poll(
      async () => {
        const found = await stack.provider(
          'messages?q=' +
            encodeURIComponent('in:sent subject:"' + subject + '"'),
        )
        for (const item of found.messages ?? []) {
          const m = await stack.provider('messages/' + item.id)
          const header = (key) =>
            m.payload.headers.find((h) => h.name.toLowerCase() === key)?.value
          if (
            m.labelIds.includes('SENT') &&
            header('subject') === subject &&
            header('to')?.includes(recipient) &&
            header('from')?.includes('you@example.com')
          )
            return true
        }
        return false
      },
      { timeout: 16000 },
    )
    .toBe(true)
})
test('reply keeps Gmail thread ID and In-Reply-To', async ({
  inbox: p,
  stack,
}) => {
  const id = await rowId(focus(p))
  const before = await stack.provider('threads/' + id)
  const parent = before.messages
    .at(-1)
    .payload.headers.find((h) => h.name.toLowerCase() === 'message-id').value
  await p.keyboard.press('Enter')
  await expect(p.locator('.ThreadPane-header')).toBeVisible()
  await p.keyboard.press('r')
  await body(p).fill('Regression reply.')
  await body(p).press('Control+Enter')
  await expect
    .poll(
      async () => {
        const thread = await stack.provider('threads/' + id)
        return thread.messages
          .filter(
            (m) =>
              !before.messages.some((prior) => prior.id === m.id) &&
              m.labelIds.includes('SENT'),
          )
          .flatMap((m) =>
            m.payload.headers
              .filter((h) => h.name.toLowerCase() === 'in-reply-to')
              .map((h) => h.value),
          )
      },
      { timeout: 16000 },
    )
    .toContain(parent)
})
test('send later persists scheduledSendAt in Scheduled', async ({
  inbox: p,
  stack,
}) => {
  const subject = 'Regression scheduled'
  await compose(p, stack, subject)
  await body(p).press('Control+Shift+l')
  const picker = p.getByRole('dialog', { name: 'Send later' })
  await expect(picker).toBeVisible()
  await picker.getByRole('button', { name: /^(this|tomorrow) morning\b/i }).click()
  await p.getByRole('button', { name: 'Schedule', exact: true }).click()
  await expect
    .poll(
      async () =>
        (await stack.api('/lists/scheduled')).threads.find(
          (t) => t.subject === subject,
        )?.meta.scheduledSendAt,
      { timeout: 16000 },
    )
    .toBeGreaterThan(Date.now())
  await p.goto(stack.web + '0/list/scheduled')
  await expect(rows(p).filter({ hasText: subject })).toBeVisible()
})

test('retrying a failed draft read restores the saved editor', async ({
  page: p,
  stack,
}) => {
  const draft = {
    id: 'interrupted-draft',
    accountId: stack.account,
    kind: 'new',
    from: { email: 'you@example.com' },
    to: [{ email: 'recipient@example.org' }],
    cc: [],
    bcc: [],
    attachments: [],
    subject: 'Unfinished letter',
    bodyHtml: '<p>Keep my paragraph.</p>',
    updatedAt: Date.now(),
  }
  const saved = await p.request.post(
    stack.server + '/api/' + stack.account + '/drafts',
    { data: draft },
  )
  expect(saved.ok()).toBe(true)
  await expect
    .poll(async () =>
      (await stack.api('/drafts')).some((d) => d.id === draft.id),
    )
    .toBe(true)

  const path = '**/api/*/drafts'
  await p.route(path, (route) =>
    route.fulfill({ status: 500, body: 'private-draft-error' }),
  )
  await p.goto(stack.web + 'compose/' + draft.id)
  const error = p.locator('.Notification-content.error')
  await expect(error).toHaveCount(1)
  await expect(error).toContainText('Sorry! Something went wrong.')
  await expect(p.getByText(/private-draft-error/)).toHaveCount(0)
  await expect(p.getByPlaceholder('Subject')).toHaveCount(0)

  await p.unroute(path)
  await error.getByRole('button', { name: 'Retry' }).press('Enter')
  await expect(p.getByPlaceholder('Subject')).toHaveValue(draft.subject)
  await expect(body(p)).toHaveText('Keep my paragraph.')
  const paragraph = body(p).locator('p')
  await expect.poll(() => paragraph.evaluate((el) => {
    const doc = el.ownerDocument
    const rect = el.getBoundingClientRect()
    return rect.top >= 0 && rect.bottom <= doc.defaultView.frameElement.clientHeight
  })).toBe(true)
  await expect(
    p.getByRole('combobox', { name: 'To', exact: true }),
  ).toBeFocused()
  await expect(error).toHaveCount(0)
})

test('See Message recovers the original draft after a failed send away from compose', async ({
  inbox: p,
  stack,
}) => {
  const subject = 'Recover this send'
  const recipient = await compose(p, stack, subject)
  await p.locator('input[type=file][multiple]').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Meeting notes'),
  })
  await expect(p.getByRole('button', { name: 'Remove notes.txt' })).toBeVisible()
  await expect(p.locator('.AttachmentList progress')).toHaveCount(0)
  const draftURL = p.url()
  const attempts = []
  const saves = []
  let held
  await p.route('**/api/*/modifiers', async (route) => {
    const modifier = route.request().postDataJSON()
    if (modifier.type === 'saveDraft') saves.push(modifier.draft)
    if (modifier.type === 'sendDraft') {
      attempts.push(modifier)
      if (attempts.length === 1) {
        held = route
        return
      }
    }
    await route.continue()
  })
  await body(p).press('Control+Enter')
  await p.getByRole('button', { name: 'Instant Send' }).click()
  await expect.poll(() => !!held).toBe(true)
  await p.goBack()
  await expect(rows(p).first()).toBeVisible()
  await held.fulfill({ status: 500, json: { error: 'private-send-detail' } })

  const alert = p.getByRole('alertdialog', { name: 'Sorry!' })
  await expect(alert).toContainText(
    'Sending failed. Please check your connection and try again shortly.',
  )
  await expect(alert.getByRole('button')).toHaveCount(1)
  await expect(p.getByText(/private-send-detail/)).toHaveCount(0)
  await alert.getByRole('button', { name: 'See Message' }).press('Enter')
  await expect(p).toHaveURL(draftURL)
  await expect(p.getByPlaceholder('Subject')).toHaveValue(subject)
  await expect(body(p)).toHaveText('Regression message body.')
  await expect(p.getByRole('button', { name: 'Remove notes.txt' })).toBeVisible()
  expect(attempts).toHaveLength(1)

  await body(p).press('Control+Enter')
  await p.getByRole('button', { name: 'Instant Send' }).click()
  await expect.poll(() => attempts.length).toBe(2)
  expect(attempts[1]).toEqual(attempts[0])
  const restored = saves.at(-1)
  expect(restored.to.map((contact) => contact.email)).toEqual([recipient])
  expect(restored.attachments).toHaveLength(1)
  expect(restored.attachments).toEqual(saves[0].attachments)
  await expect.poll(async () => {
    const found = await stack.provider(
      'messages?q=' + encodeURIComponent('in:sent subject:"' + subject + '"'),
    )
    const messages = await Promise.all(
      (found.messages ?? []).map(({ id }) => stack.provider('messages/' + id)),
    )
    return messages.filter(
      (message) =>
        message.labelIds.includes('SENT') &&
        message.payload.headers.some(
          (header) => header.name.toLowerCase() === 'subject' && header.value === subject,
        ),
    ).length
  }).toBe(1)
})

test('Try Again saves the latest draft after a pre-send failure and leaves delivery to the user', async ({
  inbox: p,
  stack,
}) => {
  const subject = 'Recover this draft'
  const recipient = await compose(p, stack, subject)
  const saved = async () => (await stack.api('/drafts')).find((d) => d.subject === subject)
  await expect.poll(async () => (await saved())?.bodyHtml).toContain('Regression message body.')
  const original = await saved()
  let fail = true
  const sends = []
  await p.route('**/api/*/modifiers', (route) => {
    const modifier = route.request().postDataJSON()
    if (modifier.type === 'saveDraft' && fail)
      return route.fulfill({ status: 500, json: { error: 'private-save-detail' } })
    if (modifier.type === 'sendDraft') sends.push(modifier.draftId)
    return route.continue()
  })

  await body(p).fill('Last local edit.')
  await body(p).press('Control+Enter')
  const notice = p.locator('.Notification-content.error')
  await expect(notice).toContainText('Sorry! Failed to save draft.')
  await expect(p.locator('.Notification')).toHaveCount(1)
  await expect(p.getByRole('alertdialog')).toHaveCount(0)
  await expect(p.getByText(/private-save-detail/)).toHaveCount(0)
  await expect(body(p)).toHaveText('Last local edit.')
  expect((await saved()).bodyHtml).toContain('Regression message body.')

  fail = false
  await notice.getByRole('button', { name: 'Try Again' }).press('Enter')
  await expect(body(p)).toBeFocused()
  await expect.poll(async () => (await saved())?.bodyHtml).toContain('Last local edit.')
  expect(await saved()).toMatchObject({ id: original.id, to: [expect.objectContaining({ email: recipient })] })
  await expect(notice).toHaveCount(0)
  expect(sends).toEqual([])
  const draftURL = p.url()
  await body(p).press('Escape')
  await expect(rows(p).first()).toBeVisible()
  await p.goto(draftURL)
  await expect(body(p)).toHaveText('Last local edit.')
  await body(p).press('Control+Enter')
  await p.getByRole('button', { name: 'Instant Send' }).click()
  await expect.poll(saved).toBeUndefined()
  expect(sends).toEqual([original.id])
})

test('a saved inline reply has one surface and reopens the same draft', async ({ inbox: p, stack }) => {
  await p.keyboard.press('Enter')
  const cards = p.locator('.MessagePane')
  await cards.first().waitFor()
  const count = await cards.count()
  await p.keyboard.press('r')
  await body(p).fill('Resume this saved reply.')
  const saved = async () => (await stack.api('/drafts')).find((d) => d.bodyHtml.includes('Resume this saved reply.'))
  await expect.poll(async () => (await saved())?.providerDraftId).toBeTruthy()
  const original = await saved()
  await expect.poll(async () => (await stack.api('/threads/' + original.threadId)).messages
    .some((m) => m.id === 'local:' + original.id)).toBe(true)
  await expect(cards).toHaveCount(count)
  await p.reload()
  await p.getByRole('button', { name: /^Draft to / }).press('Enter')
  await expect(body(p)).toHaveText('Resume this saved reply.')
  await body(p).fill('Edited the original reply.')
  await expect.poll(async () => (await stack.api('/drafts')).find((d) => d.id === original.id)?.bodyHtml)
    .toContain('Edited the original reply.')
  await expect(cards).toHaveCount(count)
})

test('changing a reply subject retries the replacement save before discarding the original', async ({
  inbox: p,
  stack,
}) => {
  await p.keyboard.press('Enter')
  await expect(p.locator('.ThreadPane-header')).toBeVisible()
  await p.keyboard.press('r')
  await body(p).fill('Keep this reply.')
  const drafts = () => stack.api('/drafts')
  const savedReply = async () =>
    (await drafts()).find((draft) => draft.bodyHtml.includes('Keep this reply.'))
  await expect.poll(async () => (await savedReply())?.providerDraftId).toBeTruthy()
  const original = await savedReply()
  const clones = []
  const discards = []
  let firstSave
  await p.route('**/api/*/modifiers', (route) => {
    const modifier = route.request().postDataJSON()
    if (modifier.type === 'saveDraft' && modifier.draft.id !== original.id) {
      clones.push(modifier.draft)
      if (clones.length === 1) {
        firstSave = route
        return
      }
    }
    if (modifier.type === 'discardDraft') discards.push(modifier.draftId)
    return route.continue()
  })

  await body(p).press('Control+Shift+s')
  await expect(p.getByPlaceholder('Subject')).toBeFocused()
  await expect(body(p)).toHaveText('Keep this reply.')
  await expect.poll(() => Boolean(firstSave)).toBe(true)
  await firstSave.fulfill({ status: 500, json: { error: 'private-clone-detail' } })
  const notice = p.locator('.Notification-content.error')
  await expect(notice).toHaveText(/Sorry! Failed to save draft\./)
  await expect(p.locator('.Notification')).toHaveCount(1)
  await expect(p.getByText(/private-clone-detail/)).toHaveCount(0)
  expect(discards).toEqual([])
  expect(await savedReply()).toEqual(original)

  await body(p).click()
  await body(p).press('Control+a')
  await p.keyboard.insertText('Keep the latest edit too.')
  await notice.getByRole('button', { name: 'Try Again' }).press('Enter')
  await expect(p.getByPlaceholder('Subject')).toBeFocused()
  await expect(body(p)).toHaveText('Keep the latest edit too.')
  await expect(notice).toHaveCount(0)
  await expect.poll(() => discards).toEqual([original.id])
  expect(clones).toHaveLength(2)
  expect(clones[1]).toMatchObject({ id: clones[0].id, kind: 'new', to: original.to })
  expect(clones[1].inReplyToMessageId).toBeUndefined()
  expect(clones[1].threadId).toBeUndefined()
  expect(discards).toEqual([original.id])
  await expect.poll(async () => (await drafts()).some((draft) => draft.id === original.id)).toBe(false)
  const saved = await drafts()
  expect(saved.some((draft) => draft.id === original.id)).toBe(false)
  const replacement = saved.find((draft) => draft.id === clones[0].id)
  expect(replacement?.bodyHtml).toContain('Keep the latest edit too.')
})

test('a failed editor discard keeps the saved draft and retries that draft once', async ({
  inbox: p,
  stack,
}) => {
  const subject = 'Keep until discard succeeds'
  await compose(p, stack, subject)
  const saved = async () => (await stack.api('/drafts')).find((draft) => draft.subject === subject)
  await expect.poll(async () => (await saved())?.providerDraftId).toBeTruthy()
  const original = await saved()
  const attempts = []
  let firstDiscard
  await p.route('**/api/*/modifiers', (route) => {
    const modifier = route.request().postDataJSON()
    if (modifier.type === 'discardDraft') {
      attempts.push(modifier.draftId)
      if (attempts.length === 1) {
        firstDiscard = route
        return
      }
    }
    return route.continue()
  })
  await p.getByRole('button', { name: 'Discard draft', exact: true }).click()
  await p.getByRole('button', { name: 'Discard', exact: true }).press('Enter')
  await expect.poll(() => Boolean(firstDiscard)).toBe(true)
  await expect(p.locator('.shell-draft')).toBeHidden()
  await expect(rows(p).first()).toBeVisible()
  await expect(p.locator('.ThreadList[role=grid]')).toBeFocused()
  await firstDiscard.fulfill({ status: 500, json: { error: 'private-discard-detail' } })
  const notice = p.locator('.Notification-content.error')
  await expect(notice).toContainText('Sorry! Failed to discard draft.')
  await expect(p.locator('.Notification')).toHaveCount(1)
  await expect(p.getByText(/private-discard-detail/)).toHaveCount(0)
  await expect(body(p)).toHaveText('Regression message body.')
  await expect(body(p)).toBeFocused()
  expect(await saved()).toEqual(original)

  await notice.getByRole('button', { name: 'Try Again' }).press('Enter')
  await expect(rows(p).first()).toBeVisible()
  await expect(p).toHaveURL(/\/0\/inbox$/)
  await expect.poll(saved).toBeUndefined()
  expect(attempts).toEqual([original.id, original.id])
})

test('discard hands the keyboard back to the thread while a reply is pending', async ({
  inbox: p,
  stack,
}) => {
  await p.keyboard.press('Enter')
  const reader = p.locator('.ThreadPaneView.isVisible')
  await expect(reader.locator('.ThreadPane-header')).toBeVisible()
  await p.keyboard.press('r')
  await body(p).fill('First pending reply.')
  const drafts = () => stack.api('/drafts')
  const first = async () => (await drafts()).find((d) => d.bodyHtml.includes('First pending reply.'))
  await expect.poll(async () => (await first())?.providerDraftId).toBeTruthy()
  const originalId = (await first()).id

  let pending
  await p.route('**/api/*/modifiers', (route) => {
    if (route.request().postDataJSON().type === 'discardDraft' && !pending) {
      pending = route
      return
    }
    return route.continue()
  })
  await p.getByRole('button', { name: 'Discard draft', exact: true }).click()
  await p.getByRole('button', { name: 'Discard', exact: true }).press('Enter')
  await expect(reader).toBeFocused()
  await expect(p.locator('body')).toHaveClass(/Focus-THREAD_MESSAGES/)
  await p.keyboard.press('r')
  await expect(body(p)).toBeFocused()
  await body(p).fill('Keep this second reply.')
  await expect.poll(() => pending?.request().postDataJSON().draftId).toBe(originalId)
  await pending.fulfill({ status: 500, json: { error: 'fixture-private-detail' } })
  const notice = p.locator('.Notification-content.error')
  await expect(notice).toContainText('Sorry! Failed to discard draft.')
  await expect(body(p)).toHaveText('Keep this second reply.')
  await notice.getByRole('button', { name: 'Try Again' }).click()
  await expect.poll(first).toBeUndefined()
  await expect(body(p)).toHaveText('Keep this second reply.')
  await expect.poll(async () => (await drafts()).some((d) =>
    d.id !== originalId && d.bodyHtml.includes('Keep this second reply.'),
  )).toBe(true)
})

test('an idle offline reply keeps its text and shows only the Offline bar on refresh', async ({
  page, context, stack,
}) => {
  let socket
  await page.routeWebSocket('**/events', (route) => {
    socket = route
    route.connectToServer()
  })
  await page.goto(stack.web + '0/inbox')
  await expect(rows(page).first()).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('.ThreadPane-header')).toBeVisible()
  await page.keyboard.press('r')
  await body(page).fill('Keep the offline reply.')
  await expect.poll(async () => (await stack.api('/drafts')).some((draft) =>
    draft.providerDraftId && draft.bodyHtml.includes('Keep the offline reply.'),
  )).toBe(true)
  const id = new URL(page.url()).pathname.split('/').pop()
  await context.setOffline(true)
  await expect(page.locator('.MessageBar').filter({ hasText: 'Offline' })).toBeVisible()
  // Deliver the pending change event after connectivity drops. Wait until all
  // three GET attempts have failed before checking the notifications.
  const detail = '/threads/' + id
  let failures = 0
  page.on('requestfailed', (request) => {
    if (new URL(request.url()).pathname.endsWith(detail)) failures++
  })
  socket.send(JSON.stringify({
    type: 'threads.changed', accountId: stack.account, threadIds: [id], listIds: [],
  }))
  await expect.poll(() => failures).toBeGreaterThanOrEqual(3)
  await expect(body(page)).toHaveText('Keep the offline reply.')
  await expect(page.locator('.Notification')).toHaveCount(0)
  await body(page).press('Control+Shift+s')
  await expect(page.locator('.Notification')).toHaveCount(1)
  await expect(page.locator('.Notification')).toContainText('Sorry! Failed to save draft.')
  await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible()
})

test('new message shows the sender card and availability action and saves on header navigation', async ({
  inbox: p, stack,
}) => {
  await p.keyboard.press('c')
  await expect(p.getByRole('heading', { name: 'New Message' })).toBeVisible()
  await expect(p.getByRole('combobox', { name: 'To', exact: true })).toBeFocused()
  const profile = p.getByRole('complementary', { name: 'Contact profile' })
  const accounts = await (await p.request.get(stack.server + '/api/accounts')).json()
  const sender = accounts.find((account) => account.id === stack.account)
  await expect(profile.locator('.ContactPane-name bdi')).toHaveText(sender.displayName || sender.email)
  await expect(profile.locator('.ContactEmail bdi')).toHaveText(sender.email)
  await expect(profile.getByRole('button', { name: 'Edit Profile' })).toBeVisible()
  const editor = body(p)
  const placeholder = () => editor.evaluate((el) => getComputedStyle(el, '::before').content)
  await expect.poll(placeholder).toMatch(/Tip: Hit .*J for AI/)
  await p.getByRole('button', { name: 'Share availability', exact: true }).click()
  const dialog = p.getByRole('dialog', { name: 'Share Availability' })
  await expect(dialog).toBeVisible()
  await p.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  const subject = 'Save before leaving New Message'
  await p.getByPlaceholder('Subject').fill(subject)
  await editor.fill('Keep this draft.')
  await expect.poll(placeholder).toBe('none')
  await p.getByRole('button', { name: 'Next thread' }).click()
  await expect(rows(p).first()).toBeVisible()
  await expect.poll(async () => (await stack.api('/drafts')).find((d) => d.subject === subject)?.bodyHtml)
    .toContain('Keep this draft.')
})

test('share draft persists participants across reload and confirms revocation', async ({ inbox: p, stack }) => {
  await p.keyboard.press('c')
  await p.getByPlaceholder('Subject').fill('Share journey')
  await body(p).press('Control+s')
  const dialog = p.getByRole('dialog', { name: 'Share Draft & Conversation' })
  const participant = dialog.getByRole('textbox')
  await participant.fill('invalid')
  await expect(dialog.getByRole('button', { name: 'Share', exact: true })).toBeDisabled()
  await participant.fill('Ada <ada@example.org>')
  await dialog.getByRole('button', { name: 'Share', exact: true }).click()
  await expect(p.getByText('Draft and conversation shared.', { exact: true })).toBeVisible()
  const toggle = p.getByRole('button', { name: 'Share Draft', exact: true })
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const readShare = async () => {
    const draft = (await stack.api('/drafts')).find((d) => d.subject === 'Share journey')
    const thread = await stack.api('/threads/' + encodeURIComponent(draft.threadId ?? 'draft:' + draft.id))
    return thread.meta.draftShares.find((s) => s.draftId === draft.id)
  }
  await expect.poll(async () => (await readShare()).participants).toEqual([{ name: 'Ada', email: 'ada@example.org' }])
  await p.reload()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await body(p).press('Control+s')
  await expect(dialog).toHaveCount(0)
  await toggle.click()
  const confirm = p.getByRole('alertdialog', { name: 'Stop sharing this draft & conversation?' })
  await expect(confirm).toContainText('Added participants will lose access')
  await confirm.getByText('Cancel', { exact: true }).click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const unshare = '**/api/*/drafts/unshare'
  await p.route(unshare, (r) => r.fulfill({ status: 503, body: 'private service error' }))
  await toggle.click()
  await confirm.getByText('Stop sharing', { exact: true }).click()
  const failure = p.locator('.Notification-content.error')
  await expect(failure).toContainText('Sorry! Something went wrong.')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  expect((await readShare()).status).toBe('team-shared')
  await p.unroute(unshare)
  await failure.getByRole('button', { name: 'Retry' }).click()
  await expect(p.getByText('Stopped sharing draft.', { exact: true })).toBeVisible()
  await expect.poll(async () => (await readShare()).status).toBe('private')
  await p.reload()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
})

test('share draft reloads a competing share and keeps its original participants', async ({ inbox: p, stack }) => {
  const threadId = await rowId(focus(p))
  await p.keyboard.press('Enter')
  await expect(p.locator('.ThreadPane-header')).toBeVisible()
  await p.keyboard.press('r')
  await body(p).fill('Shared reply')
  await body(p).press('Control+s')
  const dialog = p.getByRole('dialog', { name: 'Share Draft & Conversation' })
  await dialog.getByRole('textbox').fill('second@example.org')
  await p.route('**/api/*/drafts/share', async (r) => {
    const data = { ...r.request().postDataJSON(), add: [{ email: 'first@example.org' }] }
    expect((await p.request.post(r.request().url(), { data })).ok()).toBe(true)
    await r.continue()
  })
  await dialog.getByRole('button', { name: 'Share', exact: true }).click()
  const conflict = p.getByRole('alertdialog', { name: 'Conversation is already shared' })
  await expect(conflict).toBeVisible()
  await conflict.getByText('OK', { exact: true }).click()
  const toggle = p.getByRole('button', { name: 'Share Draft', exact: true })
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const thread = await stack.api('/threads/' + threadId)
  expect(thread.meta.draftShares.find((s) => s.status === 'team-shared').participants).toEqual([{ email: 'first@example.org' }])
  await toggle.click()
  await expect(p.getByText('Stopped sharing draft.', { exact: true })).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
})

test('share draft saves an empty new draft before sharing and Escape preserves it', async ({ inbox: p, stack }) => {
  await p.keyboard.press('c')
  const toggle = p.getByRole('button', { name: 'Share Draft', exact: true })
  await toggle.click()
  const editorURL = p.url()
  await p.getByRole('dialog').getByRole('button', { name: 'Share', exact: true }).click()
  await expect(p.getByText('Draft and conversation shared.', { exact: true })).toBeVisible()
  await body(p).press('Escape')
  await expect(rows(p).first()).toBeVisible()
  const id = decodeURIComponent(new URL(editorURL).pathname.split('/').at(-1))
  expect((await stack.api('/drafts')).some((d) => d.id === id)).toBe(true)
  await p.goto(editorURL)
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
})
