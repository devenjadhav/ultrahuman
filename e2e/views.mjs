import { expect, rows } from './fixture.mjs'
export async function openView(page, view) {
  await expect(rows(page).first()).toBeVisible()
  const surfaces = {
    thread: ['Enter', 'iframe.SandboxedRender:visible'],
    compose: ['c', 'iframe.Sandbox:visible'],
    palette: ['Control+k', '.Command-inner'],
    search: ['/', 'textarea.SearchBar-input'],
  }
  if (view === 'inbox') return
  const [key, selector] = surfaces[view]
  await page.keyboard.press(key)
  await expect(page.locator(selector).first()).toBeVisible()
  if (view === 'search') {
    await page.locator(selector).fill('Coffee')
    await page.locator(selector).press('Enter')
    await expect(
      rows(page).first().locator('.Snippet-highlight').first(),
    ).toHaveText(/Coffee/i)
  }
  if (view === 'thread')
    await expect(
      page.locator(selector).last().contentFrame().locator('body'),
    ).toHaveText(/\S/)
}
