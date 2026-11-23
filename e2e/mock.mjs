import { createGmailMock } from '@ultrahuman/gmail-mock'
const mock = await createGmailMock({
  seed: Number(process.env.E2E_SEED ?? 42),
  threads: 40,
  now: Date.UTC(2026, 0, 15, 12),
}).listen(Number(process.env.E2E_MOCK_PORT ?? 0))
let fault = false
mock.server.prependListener('request', (req, res) => {
  if (fault && req.url.includes('/history')) {
    req.headers['x-mock-status'] = '429'
    fault = false
  }
  res.on('finish', () =>
    console.log(req.method, req.url.split('?')[0], res.statusCode),
  )
})
process.on('message', (msg) => {
  if (msg === 'fault') {
    fault = true
    process.send('armed')
  }
})
process.send(mock.baseUrl)
