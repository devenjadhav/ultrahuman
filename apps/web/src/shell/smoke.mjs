import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const external = process.env.SMOKE_WEB_URL
process.env.VITE_ULTRAHUMAN_FAKE ??= '1'
const server = external
  ? null
  : await createServer({
      server: { host: '127.0.0.1', port: 0, strictPort: false },
      logLevel: 'error',
    })
let browser
try {
  await server?.listen()
  browser = await chromium.launch({
    executablePath: [
      process.env.CHROME_BIN,
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
      chromium.executablePath(),
    ].find((p) => p && existsSync(p)),
    args: ['--no-sandbox'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.setDefaultTimeout(15000)
  await page.goto(external ?? server.resolvedUrls.local[0])
  await page.locator('.ThreadListItem:visible').first().waitFor()
  await mkdir('.smoke', { recursive: true })
  const shot = (name) =>
    page.screenshot({
      path: '.smoke/' + (external ? 'server-' : '') + name + '.png',
    })
  await shot('inbox')
  const key = (k) => page.keyboard.press(k)
  await key('j')
  await key('j')
  await key('Enter')
  await page.locator('.ThreadPane-header').waitFor()
  await page.locator('.MessagePane').first().waitFor()
  if (external) await key('End') // Escape from the final message returns directly to the list.
  await shot('thread')
  await key('Escape')
  await page.locator('.ThreadListItem:visible').first().waitFor()
  await key('c')
  await page.getByRole('combobox', { name: 'To', exact: true }).waitFor()
  await shot('compose')
  await key('Escape')
  await page.locator('.ThreadListItem:visible').first().waitFor()
  await key('Control+k')
  await page.locator('.Command-inner').waitFor()
  await shot('command')
  await key('Escape')
  await key('/')
  await page.locator('textarea.SearchBar-input').waitFor()
  await key('Escape')
  if (!external) {
    await page.goto(new URL('/0/inbox', page.url()).href)
    await page.locator('.ThreadListItem:visible').first().waitFor()
    for (const k of ['h', 'l', 'v']) {
      await key(k)
      await page.locator('.Command-inner').waitFor()
      await key('Escape')
      await page.locator('.Command-inner').waitFor({ state: 'detached' })
    }
    await key('r')
    await page.locator('.MessagePane-inlineCompose .ComposeForm').waitFor()
    await page.locator('.ContactPane').waitFor()
    for (const selector of ['iframe.SandboxedRender', 'iframe.Sandbox']) {
      await page.waitForFunction(async (selector) => {
        const frame = document.querySelector(selector)
        const doc = frame?.contentDocument
        if (!doc?.body) return false
        const expected = getComputedStyle(frame)
          .getPropertyValue('--uh-email-font-family')
          .trim()
          .split(',')[0]
        if (
          !expected ||
          !getComputedStyle(doc.body).fontFamily.startsWith(expected)
        )
          return false
        const faces = await doc.fonts.load('14px ' + expected)
        return (
          faces.length > 0 && faces.every((face) => face.status === 'loaded')
        )
      }, selector)
    }
    await shot('reply')
    await page.goto(new URL('/0/inbox', page.url()).href)
    await page.locator('.ThreadListItem:visible').first().waitFor()
    await key('Shift+c')
    await page
      .locator('html.hasPoppedOutDraft .shell-popout .ComposeForm')
      .waitFor()
    assert.equal(
      await page
        .locator('html')
        .evaluate((el) => getComputedStyle(el).fontSize),
      '11px',
    )
    await shot('popout')
    await page.goto(new URL('/0/inbox', page.url()).href)
    await page.locator('.ThreadListItem:visible').first().waitFor()
    await key('Shift+?')
    await page.locator('.ShortcutsHelp').waitFor()
    await key('Escape')
    await page.locator('.ShortcutsHelp').waitFor({ state: 'detached' })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server?.close()
}
