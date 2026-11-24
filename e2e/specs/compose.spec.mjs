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
