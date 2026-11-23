// Opt-in Node preload for sync-engine revisions that hardcode Google origins.
const target = new URL(
  process.env.GMAIL_API_BASE_URL ?? 'http://127.0.0.1:7788',
)
if (
  target.protocol !== 'http:' ||
  !['127.0.0.1', '[::1]', 'localhost'].includes(target.hostname)
) {
  throw Error('The Gmail mock preload requires an HTTP loopback origin')
}
const routes = new Map([
  ['https://gmail.googleapis.com', /^\/(?:gmail\/v1\/|batch\/gmail\/v1$)/],
  [
    'https://www.googleapis.com',
    /^\/(?:gmail\/v1\/|batch\/gmail\/v1$|oauth2\/v[23]\/userinfo$)/,
  ],
  [
    'https://people.googleapis.com',
    /^\/v1\/(?:people\/me\/connections|otherContacts)$/,
  ],
  ['https://oauth2.googleapis.com', /^\/token$/],
])
const nativeFetch = globalThis.fetch
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input)
  if (!routes.get(url.origin)?.test(url.pathname))
    return nativeFetch(input, init)
  const local = new URL(url.pathname + url.search, target)
  return nativeFetch(
    input instanceof Request ? new Request(local, input) : local,
    init,
  )
}
