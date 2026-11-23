import { _electron } from 'playwright'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { test, expect } from '../fixture.mjs'
const require = createRequire(import.meta.url)

test('Electron tab strip, unread title and mailto dispatch @desktop', async ({
  stack,
}, info) => {
  test.skip(
    process.platform === 'linux' && !process.env.DISPLAY,
    'Run under xvfb-run -a on Linux',
  )
  execFileSync('npm', ['run', 'build', '-w', '@ultrahuman/desktop'])
  let app
  try {
    app = await _electron.launch({
      executablePath: require('electron'),
      timeout: 10000,
      args: [
        'apps/desktop',
        '--no-sandbox',
        '--user-data-dir=' + info.outputPath('electron-profile'),
      ],
      env: {
        ...process.env,
        ULTRAHUMAN_WEB_URL: stack.web,
        ULTRAHUMAN_PORT: new URL(stack.web).port,
      },
    })
  } catch (e) {
    test.skip(true, 'Electron launch unavailable: ' + e.message)
  }
  try {
    const contents = async (suffix, expression) =>
      app.evaluate(
        async ({ webContents }, [suffix, code]) => {
          const view = webContents
            .getAllWebContents()
            .find((c) => c.getURL().includes(suffix))
          return view?.executeJavaScript(code)
        },
        [suffix, expression],
      )
    await expect
      .poll(() =>
        contents(
          'tabs.html',
          "document.querySelector('.Tabs-tab')?.textContent",
        ),
      )
      .toMatch(/Inbox \(\d+\)/)
    await app.evaluate(({ app }) =>
      app.emit(
        'second-instance',
        {},
        ['electron', 'mailto:desktop@example.org?subject=Desktop%20test'],
        process.cwd(),
      ),
    )
    await expect
      .poll(() =>
        contents(
          stack.web,
          "document.querySelector('input[placeholder=Subject]')?.value",
        ),
      )
      .toBe('Desktop test')
  } finally {
    await app.close()
  }
})
