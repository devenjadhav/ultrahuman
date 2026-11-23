import { parseArgs } from 'node:util'
import { createGmailMock } from './index.ts'
const { values } = parseArgs({
  options: {
    seed: { type: 'string' },
    threads: { type: 'string' },
    user: { type: 'string' },
    persist: { type: 'string' },
    regenerate: { type: 'boolean' },
    live: { type: 'string' },
    retention: { type: 'string' },
  },
})
const num = (v: string | undefined) => (v === undefined ? undefined : Number(v))
const mock = await createGmailMock({
  seed: num(values.seed),
  threads: num(values.threads),
  user: values.user,
  persist: values.persist,
  regenerate: values.regenerate,
  liveSeconds: num(values.live),
  historyRetention: num(values.retention),
}).listen()
console.log(
  'GMAIL_API_BASE_URL=' +
    mock.baseUrl +
    '\nGmail ' +
    mock.baseUrl +
    '/gmail/v1/users/me\nBatch ' +
    mock.baseUrl +
    '/batch/gmail/v1\nPeople ' +
    mock.baseUrl +
    '/v1\nOAuth ' +
    mock.baseUrl +
    '/token',
)
