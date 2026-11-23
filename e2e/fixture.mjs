import { test as base, expect } from '@playwright/test'
export { expect }
export const test = base.extend({
  fakeURL: async ({}, use) => use(JSON.parse(process.env.E2E_STACK).fake),
  stack: async ({}, use, info) => {
    const stack = JSON.parse(process.env.E2E_STACK)
    const control = async (path, method = 'GET') => {
      const r = await fetch(stack.control + path, {
        method,
        headers: { authorization: stack.token },
      })
      if (!r.ok) throw Error(await r.text())
      return r.text()
    }
    stack.account = await control('/reset', 'POST')
    stack.logs = () => control('/logs')
    stack.fault = () => control('/fault', 'POST')
    stack.api = (path) => json(stack.server + '/api/' + stack.account + path)
    stack.provider = (path, init = {}) =>
      json(stack.gmail + '/gmail/v1/users/me/' + path, {
        ...init,
        headers: {
          authorization: 'Bearer e2e',
          'content-type': 'application/json',
        },
      })
    await use(stack)
    if (info.status !== info.expectedStatus)
      await info.attach('stack.log', {
        body: await control('/logs'),
        contentType: 'text/plain',
      })
  },
  inbox: async ({ page, stack }, use) => {
    await page.goto(new URL('/0/inbox', stack.web).href)
    await expect(rows(page).first()).toBeVisible()
    await use(page)
  },
})
async function json(url, init) {
  const res = await fetch(url, init)
  if (!res.ok) throw Error(res.status + ' ' + (await res.text()))
  return res.json()
}
export const rows = (page) => page.locator('.ThreadListItem:visible')
export const focus = (page) => rows(page).and(page.locator('.isHighlighted'))
export const rowId = async (row) =>
  (await row.getAttribute('id')).replace('ThreadListItem-', '')
export async function hasLabel(stack, id, label) {
  const thread = await stack.provider('threads/' + id)
  return thread.messages.some((m) => m.labelIds.includes(label))
}
