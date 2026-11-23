import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

async function checkPaneResize(page, side, min, max) {
  await page.setViewportSize({ width: 1920, height: 900 })
  const handle = page.getByRole('separator', {
    name: 'Resize ' + side + ' pane',
  })
  assert.equal(await handle.getAttribute('aria-orientation'), 'vertical')
  assert.equal(await handle.getAttribute('aria-valuemin'), String(min))
  assert.equal(await handle.getAttribute('aria-valuemax'), String(max))
  const paneId = await handle.getAttribute('aria-controls')
  const waitForWidth = (width) =>
    page.waitForFunction(
      ({ paneId, width }) => {
        const pane = document.getElementById(paneId)
        const separator = pane.querySelector('[role="separator"]')
        return (
          pane.offsetWidth === width &&
          separator.getAttribute('aria-valuenow') === String(width) &&
          separator.getAttribute('aria-valuetext') === width + ' pixels'
        )
      },
      { paneId, width },
    )

  await waitForWidth(max)
  const smaller = side === 'left' ? 'ArrowLeft' : 'ArrowRight'
  const larger = side === 'left' ? 'ArrowRight' : 'ArrowLeft'
  await handle.press(smaller)
  await waitForWidth(max - 8)
  await handle.press(larger)
  await waitForWidth(max)
  await handle.press(larger)
  assert.equal(await handle.getAttribute('aria-valuenow'), String(max))

  if (side === 'right') await page.setViewportSize({ width: 960, height: 900 })
  const box = await handle.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + (side === 'right' ? 1 : -1) * (max - min + 16), y)
  await page.mouse.up()
  await waitForWidth(min)
  await handle.press(larger)
  await waitForWidth(min + 8)
}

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

    await key('2')
    await page.locator('.SeeYourWeekPage').waitFor()
    await page.getByRole('button', { name: 'Create', exact: true }).waitFor()
    const week = page.url()
    await key('Control+k')
    await page.keyboard.type('Jump to Date')
    await key('Enter')
    await page.keyboard.type('tomorrow')
    await key('Enter')
    await page.waitForURL(
      (url) => url.href !== week && url.pathname.endsWith('/calendar/week'),
    )
    await key('Control+Shift+0')
    await page.waitForURL(week)
    assert.equal(
      await page
        .locator('.SeeYourWeekPage')
        .evaluate((el) => el.getBoundingClientRect().top),
      0,
    )
    await shot('week')
    await key('0')
    await page.locator('.SidebarCalendar').waitFor()
    await key('Escape')
    await page.waitForURL('**/0/inbox')
    await key('Shift+b')
    await page.locator('.CalendarCreateEvent').waitFor()
    await key('Escape')
    await page.locator('.CalendarCreateEvent').waitFor({ state: 'detached' })
    await key('Escape')
    await key('c')
    const body = page.frameLocator('.ComposeForm iframe').getByRole('textbox')
    await body.fill('BeforeAfter')
    await body.press('End')
    for (let i = 0; i < 5; i++) await body.press('ArrowLeft')
    await body.press('Control+Shift+a')
    const sharing = page.getByRole('dialog', { name: 'Share Availability' })
    await sharing.locator('.Availability-grid button').first().click()
    await page.waitForFunction(() => {
      const overlay = document.querySelector(
        '.Overlay:has(.shell-availability)',
      )
      return overlay && getComputedStyle(overlay).opacity === '1'
    })
    await shot('share-availability')
    await sharing.getByRole('button', { name: 'Insert', exact: true }).click()
    await sharing.waitFor({ state: 'detached' })
    assert.match(await body.innerText(), /^Before[\s\S]+After\s*$/)
    await page.goto(new URL('/0/inbox', page.url()).href)
    const gear = page.getByRole('button', { name: 'Settings', exact: true })
    await gear.click()
    await page.getByRole('button', { name: 'Theme', exact: true }).click()
    await page
      .locator('.ThemePicker-Label')
      .filter({ hasText: /^Dark$/ })
      .click()
    await page.locator('body.Theme-dark').waitFor()
    await shot('settings-theme')
    await key('Escape')
    await key('Escape')
    await page.waitForURL('**/0/inbox')
    await key('Alt+Shift+0')
    const accounts = page.getByRole('dialog', { name: 'Add an email account' })
    const connected = page.context().waitForEvent('page')
    await accounts.getByText('Sign in with Google').click()
    const consent = await connected
    await consent.getByRole('button', { name: 'Connect demo account' }).click()
    for (const name of [
      'Next',
      'Continue with this setup',
      'Next',
      'Start tutorial',
    ]) {
      await page
        .locator('.AccountSetup')
        .getByRole('button', { name, exact: true })
        .click()
    }
    await page.waitForURL('**/1/inbox')
    await consent.close()
    await gear.click()
    await page.getByRole('button', { name: 'Sign Out' }).click()
    await page
      .getByRole('dialog', { name: 'Sign Out' })
      .getByRole('button', { name: 'Sign Out' })
      .click()
    await page.waitForURL('**/0/inbox')
    await checkPaneResize(page, 'right', 260, 423)
    await page.getByRole('button', { name: 'Switch folders' }).click()
    await checkPaneResize(page, 'left', 300, 416)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server?.close()
}
