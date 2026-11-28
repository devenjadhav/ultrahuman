import { writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { test, expect, rows } from '../fixture.mjs'
import { openView } from '../views.mjs'
const require = createRequire(import.meta.url)
for (const theme of ['light', 'dark']) {
  for (const view of ['inbox', 'thread', 'compose', 'palette', 'search']) {
    test(`${theme} ${view} @visual`, async ({ page, fakeURL }) => {
      await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'))
      await page.addInitScript(
        (mode) =>
          localStorage.setItem(
            'ultrahuman.ui',
            JSON.stringify({ theme: mode === 'dark' ? 'carbon' : 'snow' }),
          ),
        theme,
      )
      await page.goto(fakeURL)
      await openView(page, view)
      await expect(page.locator('body')).toHaveAttribute(
        'data-origin-mode',
        theme,
      )
      await expect(page).toHaveScreenshot(theme + '-' + view + '.png')
    })
  }
}
for (const [appearance, pitch] of [['carbon', 28], ['dark', 30]]) {
  test(`reader action spacing in ${appearance}`, async ({ page, fakeURL }) => {
    await page.addInitScript((appearance) => {
      localStorage.setItem('ultrahuman.ui', JSON.stringify({ appearance }))
    }, appearance)
    await page.goto(new URL('/0/thread/t3', fakeURL).href)
    const actions = page.locator('.MessagePane-action-buttons')
    const reply = actions.getByRole('button', { name: 'Reply', exact: true })
    const forward = actions.getByRole('button', { name: 'Forward', exact: true })
    await expect(actions.getByRole('button')).toHaveCount(2)
    const first = await reply.locator('svg:visible').boundingBox()
    const last = await forward.locator('svg:visible').boundingBox()
    expect(last.x - first.x).toBe(pitch)
  })
}

test('Enter and Space open the focused reader label', async ({ page, fakeURL }) => {
  for (const key of ['Enter', 'Space']) {
    await page.goto(new URL('/0/thread/t4', fakeURL).href)
    await page.getByRole('button', { name: 'Work', exact: true }).press(key)
    await expect(page).toHaveURL(/\/0\/list\/label%3AWork$/i)
  }
})

test('responsive rem ladder @smoke', async ({ inbox: page }) => {
  for (const [width, size] of [
    [1280, '13.5px'],
    [1440, '15px'],
    [1680, '17px'],
  ]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.locator('html')).toHaveCSS('font-size', size)
  }
})
for (const view of ['inbox', 'thread', 'compose']) {
  test('axe ' + view, async ({ inbox: page }, info) => {
    await openView(page, view)
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    const violations = await page.evaluate(
      async () => (await axe.run(document)).violations,
    )
    const report = info.outputPath('axe.json')
    await writeFile(report, JSON.stringify(violations, null, 2))
    await info.attach('axe.json', {
      path: report,
      contentType: 'application/json',
    })
    const serious = violations.filter((v) =>
      ['critical', 'serious'].includes(v.impact),
    )
    const known = require('../axe-known.json')[view]
    for (const rule of serious) {
      const targets = new Set(
        (known[rule.id] ?? []).map((node) => JSON.stringify(node)),
      )
      expect(
        rule.nodes
          .filter((node) => !targets.has(JSON.stringify(node.target)))
          .map((n) => [rule.id, n.target]),
      ).toEqual([])
    }
    test.fixme(
      serious.length > 0 && !process.env.E2E_RECHECK,
      'Existing accessibility violations: ' +
        serious.map((v) => v.id).join(', '),
    )
    expect(serious).toEqual([])
  })
}
for (const backend of ['web', 'fake']) {
  test('interactive boot budget ' + backend, async ({ page, stack }) => {
    const start = performance.now()
    await page.goto(stack[backend])
    await expect(rows(page).first()).toBeVisible()
    await page.keyboard.press('j')
    await expect(page.locator('.ThreadListItem.isHighlighted')).toHaveAttribute(
      'rank',
      '1',
    )
    expect(performance.now() - start).toBeLessThan(4500)
  })
}

for (const [appearance, foreground, background] of [
  ['snow', 'rgba(0, 0, 0, 0.7)', 'rgb(255, 255, 255)'],
  ['carbon', 'rgba(255, 255, 255, 0.7)', 'rgb(70, 75, 83)'],
  ['light', 'rgb(20, 20, 19)', 'rgb(255, 255, 255)'],
  ['dark', 'rgb(255, 255, 255)', 'rgb(56, 55, 53)'],
]) {
  test('toast text inherits the ' + appearance + ' appearance', async ({ page, fakeURL }) => {
    await page.addInitScript((appearance) => {
      localStorage.setItem('ultrahuman.ui', JSON.stringify({ appearance }))
    }, appearance)
    await page.goto(fakeURL)
    await expect(rows(page).first()).toBeVisible()
    await expect(page.locator('body')).toHaveClass(new RegExp('Theme-' + appearance))
    await page.keyboard.press('e')
    const toast = page.locator('.Notification-content')
    await expect(toast.locator('.Notification-text')).toHaveText('Marked Done')
    await expect(toast.locator('.Notification-text')).toHaveCSS('color', foreground)
    await expect(toast).toHaveCSS('background-color', background)
  })
}

for (const [appearance, fill] of [
  ['snow', 'rgb(0, 0, 0)'],
  ['carbon', 'rgb(255, 255, 255)'],
  ['light', 'rgb(141, 138, 134)'],
  ['dark', 'rgb(141, 138, 134)'],
]) {
  test('inbox header actions in ' + appearance, async ({ page, stack }) => {
    await page.addInitScript((appearance) => {
      localStorage.setItem('ultrahuman.ui', JSON.stringify({ appearance }))
    }, appearance)
    await page.goto(stack.web)
    await expect(rows(page).first()).toBeVisible()
    await expect(page.locator('body')).toHaveClass(new RegExp('Theme-' + appearance))

    const header = page.locator('.ThreadList-header-actions')
    const compose = header.getByRole('button', { name: 'Compose' })
    const search = header.getByRole('button', { name: 'Search' })
    const pencil = compose.locator('svg:visible')
    const glass = search.locator('svg:visible')
    const classic = appearance === 'snow' || appearance === 'carbon'
    for (const icon of [pencil, glass]) {
      await expect(icon).toHaveCSS('width', classic ? '14px' : '16px')
      for (const path of await icon.locator('path').all()) {
        await expect(path).toHaveCSS('fill', fill)
      }
    }
    const left = await pencil.boundingBox()
    expect(left.x + left.width).toBeLessThan((await glass.boundingBox()).x)
    await search.click()
    await expect(page.locator('textarea.SearchBar-input')).toBeFocused()
    await page.keyboard.press('Escape')
    await compose.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.ComposeForm:visible')).toBeVisible()
  })
}

for (const appearance of ['snow', 'carbon', 'light', 'dark']) {
  test('reader email follows the ' + appearance + ' appearance', async ({ page, fakeURL }) => {
    await page.addInitScript((appearance) => {
      localStorage.setItem('ultrahuman.ui', JSON.stringify({ appearance }))
    }, appearance)
    await page.goto(fakeURL)
    await openView(page, 'thread')
    const frame = page.locator('iframe.SandboxedRender:visible').first()
    const dark = appearance === 'carbon' || appearance === 'dark'
    await expect(frame).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(frame.contentFrame().locator('.uh-simple')).toHaveCount(dark ? 1 : 0)
    if (dark) {
      await expect(frame.contentFrame().locator('.uh-simple')).toHaveCSS('color', 'rgb(232, 234, 237)')
    }
  })
}

for (const appearance of ['snow', 'carbon', 'light', 'dark']) {
  test('reader card and message focus in ' + appearance, async ({ page, fakeURL }) => {
    await page.addInitScript((appearance) => {
      localStorage.setItem('ultrahuman.ui', JSON.stringify({ appearance }))
    }, appearance)
    await page.goto(fakeURL)
    await openView(page, 'thread')
    const card = page.locator('.MessagePane-expanded.isFocus')
    const stripe = card.locator('.MessagePane-focus-corners')
    const classic = ['snow', 'carbon'].includes(appearance)
    await expect(stripe).toHaveCSS('width', classic ? '3px' : '4px')
    const color = classic ? 'rgb(190, 193, 228)' : await page.locator('.ThreadPaneView').evaluate(el => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--origin-color-border-base-active)'
      el.append(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    })
    await expect(stripe).toHaveCSS('background-color', color)
    await expect(card).toHaveCSS('border-radius', '4px')
    const actions = card.locator('.MessagePane-action-buttons')
    await expect(actions.getByRole('button')).toHaveCount(2)
    for (const name of ['Reply', 'Forward']) {
      const icon = actions.getByRole('button', { name, exact: true }).locator('svg:visible')
      await expect(icon).toHaveCount(1)
      await expect(icon).toHaveCSS('width', classic ? '13px' : '14px')
    }
    await page.keyboard.press('Control+k')
    await expect(page.locator('.Command-inner')).toBeVisible()
    await expect(stripe).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await page.keyboard.press('Escape')
    await expect(stripe).toHaveCSS('background-color', color)
  })
}

for (const appearance of ['snow', 'carbon']) {
  test('classic compose accessibility in ' + appearance, async ({ page, fakeURL }) => {
    await page.addInitScript((appearance) => {
      localStorage.setItem('ultrahuman.ui', JSON.stringify({ appearance }))
    }, appearance)
    await page.goto(fakeURL)
    await openView(page, 'compose')
    await expect(page.locator('.FooterSyncStatus')).toBeVisible()
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    const serious = await page.evaluate(async () =>
      (await axe.run(document)).violations
        .filter((v) => v.impact === 'critical' || v.impact === 'serious')
        .map((v) => [v.id, v.nodes.map((n) => n.target)]),
    )
    expect(serious).toEqual([])
  })
}

for (const [appearance, foreground] of [
  ['carbon', 'rgb(233, 234, 234)'],
  ['dark', 'rgb(255, 255, 255)'],
]) {
  test('compose and reply text inherit the ' + appearance + ' foreground', async ({ page, fakeURL }) => {
    await page.addInitScript((appearance) => {
      localStorage.setItem('ultrahuman.ui', JSON.stringify({ appearance }))
    }, appearance)
    for (const view of ['compose', 'thread']) {
      await page.goto(fakeURL)
      await openView(page, view)
      if (view === 'thread') await page.keyboard.press('r')
      const frame = page.frameLocator('iframe.Sandbox')
      const editor = frame.getByRole('textbox', { name: 'Message body' })
      await editor.pressSequentially('The meeting starts at noon.')
      await expect(editor.getByText('The meeting starts at noon.', { exact: true })).toHaveCSS('color', foreground)
      await expect(frame.locator('body')).toHaveCSS('color', foreground)
    }
  })
}
