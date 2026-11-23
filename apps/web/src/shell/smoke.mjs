import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const external = process.env.SMOKE_WEB_URL
process.env.VITE_ULTRAHUMAN_FAKE ??= '1'
const server = external ? null : await createServer({server:{host:'127.0.0.1', port:0,strictPort:false},logLevel:'error'})
let browser
try {
  await server?.listen()
  browser = await chromium.launch({executablePath:[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/chromium',chromium.executablePath()].find(p => p && existsSync(p)),args:['--no-sandbox']})
  const page = await browser.newPage({ viewport:{width:1440,height:900} })
  const errors = []
  page.on('pageerror',e => { errors.push(e.message); console.error(e.message) })
  page.setDefaultTimeout(15000)
  await page.goto(external ?? server.resolvedUrls.local[0])
  await page.locator('.ThreadListItem:visible').first().waitFor()
  await mkdir('.smoke',{recursive:true})
  const shot = name => page.screenshot({path:'.smoke/'+(external?'server-':'')+name+'.png'})
  await shot('inbox')
  const key = k => page.keyboard.press(k)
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
  await page.getByRole('combobox',{name:'To',exact:true}).waitFor()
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
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server?.close()
}
