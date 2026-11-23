import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const server = await createServer({
  configFile: fileURLToPath(
    new URL('../preview/vite.config.ts', import.meta.url),
  ),
  server: { port: 5175, strictPort: false },
})
await server.listen()
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  })
  const dir = fileURLToPath(new URL('../.screenshots/', import.meta.url))
  await mkdir(dir, { recursive: true })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const theme of ['all', 'snow', 'carbon', 'light', 'dark']) {
    await page.goto(
      server.resolvedUrls.local[0] + (theme === 'all' ? '' : '?theme=' + theme),
      { waitUntil: 'networkidle' },
    )
    await Promise.all(
      page
        .frames()
        .map((frame) =>
          frame.evaluate(() => document.fonts.ready.then(() => true)),
        ),
    )
    if (theme !== 'all') {
      const height = await page
        .locator('.samples')
        .evaluate((el) => Math.ceil(el.getBoundingClientRect().height))
      await page.setViewportSize({ width: 1600, height })
    }
    await page.screenshot({
      path: dir + theme + '.png',
      fullPage: true,
      animations: 'disabled',
    })
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser?.close()
  await server.close()
}
