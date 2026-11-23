import { createRequire } from 'node:module'
import { test, expect, rows } from '../fixture.mjs'
import { openView } from '../views.mjs'
const require = createRequire(import.meta.url)
for (const theme of ['light','dark']) {
  for (const view of ['inbox','thread','compose','palette','search']) {
    test(`${theme} ${view} @visual`, async ({ page, stack }) => {
      await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'))
      await page.addInitScript(mode => localStorage.setItem('ultrahuman.ui',
        JSON.stringify({ theme: mode === 'dark' ? 'carbon' : 'snow' })), theme)
      await page.goto(stack.fake)
      await openView(page,view)
      await expect(page.locator('body')).toHaveAttribute('data-origin-mode', theme)
      await expect(page).toHaveScreenshot(theme + '-' + view + '.png')
    })
  }
}
test('responsive rem ladder @smoke', async ({inbox: page}) => {
  for (const [width,size] of [[1280,'13.5px'],[1440,'15px'],[1680,'17px']]) {
    await page.setViewportSize({width,height:900})
    await expect(page.locator('html')).toHaveCSS('font-size',size)
  }
})
for (const view of ['inbox','thread','compose']) {
  test('axe ' + view, async ({inbox: page}, info) => {
    await openView(page,view)
    await page.addScriptTag({path: require.resolve('axe-core/axe.min.js')})
    const violations = await page.evaluate(async () => (await axe.run(document)).violations)
    await info.attach('axe.json',{body:JSON.stringify(violations,null,2),contentType:'application/json'})
    expect(violations.filter(v => ['critical','serious'].includes(v.impact)).map(v => [v.id,v.nodes.map(n=>n.target)])).toEqual([])
  })
}
for (const backend of ['web','fake']) {
  test('interactive boot budget ' + backend, async ({page, stack}) => {
    const start = performance.now()
    await page.goto(stack[backend])
    await expect(rows(page).first()).toBeVisible()
    await page.keyboard.press('j')
    await expect(page.locator('.ThreadListItem.isHighlighted')).toHaveAttribute('rank','1')
    expect(performance.now() - start).toBeLessThan(4500)
  })
}
