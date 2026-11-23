import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({
  define: { 'import.meta.env.VITE_ULTRAHUMAN_FAKE': JSON.stringify('1') },
  server: { host: '127.0.0.1', port: 0, strictPort: false },
  logLevel: 'error',
})
let browser
try {
  await server.listen()
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    chromium.executablePath(),
  ]
  browser = await chromium.launch({
    executablePath: candidates.find((path) => path && existsSync(path)),
    args: ['--no-sandbox'],
  })
  const page = await browser.newPage()
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0] + 'compose-preview.html')
  const button = (name) => page.getByRole('button', { name, exact: true })
  const body = page.frameLocator('iframe.Sandbox').getByRole('textbox')
  const to = page.getByRole('combobox', { name: 'To', exact: true })
  await to.fill('Jon')
  await page.getByRole('option', { name: /Jon Bell/ }).click()
  await page.getByPlaceholder('Subject').fill('Compose smoke test')
  await body.fill('Selected text')
  await body.press('Control+a')
  await button('Bold').click()
  assert.match(await body.innerHTML(), /<b>Selected text<\/b>/i)
  await body.press('ArrowRight')
  await body.press('End')
  await body.press('Space')
  await body.pressSequentially(';thanks')
  await page.getByRole('option', { name: /Thank you/ }).waitFor()
  await body.press('Enter')
  assert.match(await body.innerText(), /Thanks for your help, Jon!/)
  await body.press('End')
  await body.press('Space')
  await body.pressSequentially(':grinning')
  await page
    .getByRole('listbox', { name: 'Use Emoji' })
    .getByRole('option')
    .first()
    .waitFor()
  await body.press('Enter')
  assert.match(await body.innerText(), /😀/u)
  await button('Expand recipients').click()
  const bcc = page.getByRole('combobox', { name: 'Bcc' })
  await bcc.press('Tab')
  const aliases = page.getByRole('listbox', { name: 'From' })
  await aliases.press('Tab')
  const focused = (element) => element.evaluate((el) => el.matches(':focus'))
  assert(await focused(page.getByPlaceholder('Subject')))
  await page.keyboard.press('Shift+Tab')
  await aliases.press('Shift+Tab')
  assert(await focused(bcc))
  await page.getByRole('combobox', { name: 'From' }).click()
  await page.getByRole('option', { name: /alex@studio.example/ }).click()
  assert.match(await body.innerText(), /Alex Morgan · Studio/)
  await page
    .locator('input[type=file][multiple]')
    .setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('notes'),
    })
  await button('Remove notes.txt').click()
  const frame = page.frames().find((f) => f.parentFrame())
  await frame.evaluate(() => {
    const data = new DataTransfer()
    data.items.add(
      new File(
        [
          Uint8Array.from(
            atob(
              'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a49sAAAAASUVORK5CYII=',
            ),
            (c) => c.charCodeAt(0),
          ),
        ],
        'pixel.png',
        { type: 'image/png' },
      ),
    )
    document
      .querySelector('.Squire')
      .dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      )
  })
  await frame.locator('img[data-cid]').waitFor({ state: 'attached' })
  await body.press('Control+Shift+l')
  await page.getByRole('dialog', { name: 'Send later' }).waitFor()
  await page.getByPlaceholder('Try: 8 am, 3 days, aug 7').fill('3 days')
  await page.getByPlaceholder('Try: 8 am, 3 days, aug 7').press('Enter')
  await button('Schedule').click()
  await button('Undo').click()
  await button('Schedule').waitFor()
  await button('Schedule').click()
  await button('Instant Send').click()
  await button('Compose again').waitFor()
  for (const mode of ['Reply', 'Reply all', 'Forward']) {
    await button(mode).click()
    await button('Show quoted content').click()
    assert.match(
      await body.innerText(),
      mode === 'Forward' ? /Forwarded message/ : /wrote:/,
    )
  }
  await button('Popped out').click()
  await button('Pop in draft').waitFor()
  assert(
    await page
      .locator('html')
      .evaluate((el) => el.classList.contains('hasPoppedOutDraft')),
  )
  await button('Dark theme').click()
  assert(
    await page
      .locator('body')
      .evaluate((el) => el.classList.contains('Theme-dark')),
  )
  await button('Pop in draft').click()
  await button('Pop out draft').waitFor()

  await page.goto(server.resolvedUrls.local[0] + '0/inbox')
  await page.locator('.ThreadListItem').first().waitFor()
  await page.keyboard.press('c')
  await button('Expand recipients').click()
  await to.focus()
  const tabOrder = [
    to,
    page.getByRole('combobox', { name: 'Cc', exact: true }),
    page.getByRole('combobox', { name: 'Bcc', exact: true }),
    page.getByPlaceholder('Subject'),
    body,
    ...[
      'Send',
      'Send later',
      'Remind me',
      'Write with AI',
      'Insert snippet',
      'Attach',
      'Discard draft',
      'Pop out draft',
      'Expand recipients',
    ].map(button),
  ]
  for (const [key, stops] of [
    ['Tab', tabOrder.slice(1)],
    ['Shift+Tab', tabOrder.slice(0, -1).reverse()],
  ]) {
    for (const stop of stops) {
      await page.keyboard.press(key)
      assert(await focused(stop), `${key} to ${stop}`)
    }
  }
  await button('Send later').click()
  const dialog = page.getByRole('dialog', { name: 'Send later' })
  const customDate = dialog.getByRole('textbox')
  await customDate.waitFor()
  assert(await focused(customDate))
  const lastPreset = dialog.getByRole('button').last()
  await page.keyboard.press('Shift+Tab')
  assert(await focused(lastPreset))
  await page.keyboard.press('Tab')
  assert(await focused(customDate))
  await customDate.fill('3 days')
  await customDate.press('Enter')
  await button('Schedule').waitFor()
  assert.match(await button('Send later').innerText(), /^Send: /)
  assert(await focused(body))
  assert.deepEqual(errors, [])
  console.log('Compose preview, keyboard traversal and integrated scheduling passed in Chromium.')
} finally {
  await browser?.close()
  await server.close()
}
