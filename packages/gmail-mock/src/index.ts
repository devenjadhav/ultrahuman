import { createServer, STATUS_CODES } from 'node:http'
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { api, object } from './api.ts'
import { ApiError, fail } from './query.ts'
import { seedMailbox, type SeedOptions } from './seed/index.ts'
import type { Box } from './model.ts'
export { seedMailbox }
export interface MockOptions extends SeedOptions {
  port?: number
  historyRetention?: number
  persist?: string
  regenerate?: boolean
  liveSeconds?: number
}
type Response = {
  status: number
  body?: string
  headers?: Record<string, string>
}
const errorInfo: Record<number, [string, string]> = {
  400: ['INVALID_ARGUMENT', 'invalidArgument'],
  401: ['UNAUTHENTICATED', 'authError'],
  404: ['NOT_FOUND', 'notFound'],
  409: ['ALREADY_EXISTS', 'duplicate'],
  429: ['RESOURCE_EXHAUSTED', 'rateLimitExceeded'],
  500: ['INTERNAL', 'backendError'],
  503: ['UNAVAILABLE', 'backendError'],
}
function errorResponse(err: unknown): Response {
  const code = err instanceof ApiError ? err.code : 500,
    message = err instanceof Error ? err.message : 'Internal error'
  const [status, reason] = errorInfo[code]!
  return {
    status: code,
    body: JSON.stringify({
      error: {
        code,
        message,
        status,
        errors: [{ message, domain: 'global', reason }],
      },
    }),
    headers: code === 429 ? { 'Retry-After': '1' } : {},
  }
}
function sections(text: string) {
  const i = text.indexOf('\n\n')
  return i < 0
    ? ([text, ''] as const)
    : ([text.slice(0, i), text.slice(i + 2)] as const)
}
function partHeaders(lines: string) {
  const headers = new Headers()
  for (const line of lines.split('\n')) {
    const i = line.indexOf(':')
    if (i > 0) headers.set(line.slice(0, i), line.slice(i + 1).trim())
  }
  return headers
}
export function createGmailMock(options: MockOptions = {}) {
  const clock = () =>
    options.now === undefined ? Date.now() : Number(options.now)
  const seedOptions = { ...options, now: clock() }
  const makeSeed = () => seedMailbox(seedOptions)
  const retention = options.historyRetention ?? 2000
  if (!Number.isSafeInteger(retention) || retention < 0)
    throw new RangeError('Invalid historyRetention')
  let box: Box =
    options.persist && existsSync(options.persist) && !options.regenerate
      ? JSON.parse(readFileSync(options.persist, 'utf8'))
      : makeSeed()
  let route = api(box, clock)
  function save() {
    if (box.history.length > retention)
      box.floor = box.history
        .splice(0, box.history.length - retention)
        .at(-1)!.id
    if (options.persist) {
      writeFileSync(options.persist + '.tmp', JSON.stringify(box))
      renameSync(options.persist + '.tmp', options.persist)
    }
  }
  const buckets = new Map<string, { start: number; used: number }>()
  async function dispatch(
    method: string,
    path: string,
    h: Headers,
    raw: string,
    nested = false,
  ): Promise<Response> {
    try {
      const u = new URL(path, 'http://mock.local')
      if (u.pathname === '/token' && method === 'POST') {
        const form = h.get('content-type')?.includes('json')
          ? object(JSON.parse(raw))
          : Object.fromEntries(new URLSearchParams(raw))
        const exchange = form.grant_type === 'authorization_code' && !!form.code
        if (!form.refresh_token && !exchange)
          fail(400, 'Missing refresh_token or authorization code')
        return {
          status: 200,
          body: JSON.stringify({
            access_token: 'mock-access-token',
            refresh_token: exchange ? 'mock-refresh-token' : undefined,
            token_type: 'Bearer',
            expires_in: 3600,
          }),
        }
      }
      if (!/^Bearer\s+\S+$/i.test(h.get('authorization') ?? ''))
        fail(401, 'Login Required')
      const latency = Number(h.get('x-mock-latency-ms'))
      if (latency > 0)
        await new Promise((r) => setTimeout(r, Math.min(latency, 30000)))
      const fault = Number(h.get('x-mock-status'))
      if ([429, 500, 503].includes(fault)) fail(fault, 'Injected mock failure')
      if (h.has('x-mock-rate-limit')) {
        const key = h.get('x-mock-bucket') ?? 'default'
        let bucket = buckets.get(key)
        if (!bucket || Date.now() - bucket.start >= 1000)
          buckets.set(key, (bucket = { start: Date.now(), used: 0 }))
        if (++bucket.used > Number(h.get('x-mock-rate-limit')))
          fail(429, 'Rate limit exceeded')
      }
      if (u.pathname === '/batch/gmail/v1' && method === 'POST' && !nested) {
        const match = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(
          h.get('content-type') ?? '',
        )
        const boundary = match?.[1] ?? match?.[2]
        if (!boundary) return fail(400, 'Missing multipart boundary')
        const parts = raw
          .replaceAll('\r\n', '\n')
          .split(
            new RegExp(
              '^--' +
                boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
                '(--)?[ \\t]*(?:\\n|$)',
              'gm',
            ),
          )
        if (parts.length < 5 || parts.length > 203) fail(400, 'Invalid batch')
        const out = 'response_' + randomUUID(),
          results: string[] = []
        for (let i = 2; i < parts.length - 1; i += 2) {
          const [mime, request] = sections(parts[i]!.replace(/\n$/, ''))
          const cid = partHeaders(mime).get('content-id')
          const [head, body] = sections(request)
          const [line, ...rest] = head.split('\n')
          const [verb, target] = line!.split(' ')
          const inner = new Headers({ authorization: h.get('authorization')! })
          partHeaders(rest.join('\n')).forEach((v, k) => inner.set(k, v))
          const response = target?.startsWith('/gmail/v1/')
            ? await dispatch(verb!, target, inner, body, true)
            : errorResponse(new ApiError(400, 'Invalid nested request'))
          results.push(
            [
              '--' + out,
              'Content-Type: application/http',
              ...(cid
                ? ['Content-ID: <response-' + cid.replace(/^<|>$/g, '') + '>']
                : []),
              '',
              'HTTP/1.1 ' +
                response.status +
                ' ' +
                STATUS_CODES[response.status],
              ...(response.body
                ? ['Content-Type: application/json; charset=UTF-8']
                : []),
              ...Object.entries(response.headers ?? {}).map(
                ([k, v]) => k + ': ' + v,
              ),
              '',
              response.body ?? '',
            ].join('\r\n'),
          )
        }
        return {
          status: 200,
          headers: { 'Content-Type': 'multipart/mixed; boundary=' + out },
          body: results.join('\r\n') + '\r\n--' + out + '--\r\n',
        }
      }
      let body = {}
      if (raw) {
        try {
          body = object(JSON.parse(raw))
        } catch {
          return fail(400, 'Invalid JSON body')
        }
      }
      if (method === 'POST' && u.pathname === '/admin/reset') {
        box = makeSeed()
        route = api(box, clock)
        buckets.clear()
        save()
        return { status: 204 }
      }
      const result = route(method, u, body)
      if (method !== 'GET') save()
      return result === undefined
        ? { status: 204 }
        : { status: 200, body: JSON.stringify(result) }
    } catch (err) {
      return errorResponse(err)
    }
  }
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(Buffer.from(chunk))
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers))
      if (v) headers.set(k, Array.isArray(v) ? v.join(',') : v)
    const response = await dispatch(
      req.method!,
      req.url!,
      headers,
      Buffer.concat(chunks).toString(),
    )
    res.writeHead(response.status, {
      ...(response.body
        ? { 'Content-Type': 'application/json; charset=UTF-8' }
        : {}),
      ...response.headers,
    })
    res.end(response.body)
  })
  let timer: NodeJS.Timeout | undefined
  const mock = {
    server,
    get baseUrl() {
      const addr = server.address()
      if (!addr || typeof addr === 'string')
        throw Error('Mock is not listening')
      return 'http://127.0.0.1:' + addr.port
    },
    async listen(
      port = options.port ?? Number(process.env.GMAIL_MOCK_PORT ?? 7788),
    ) {
      save()
      await new Promise<void>((ok, no) => {
        server.once('error', no)
        server.listen(port, '127.0.0.1', () => {
          server.off('error', no)
          ok()
        })
      })
      if (options.liveSeconds && options.liveSeconds > 0)
        timer = setInterval(() => {
          const raw = Buffer.from(
            [
              'From: Mira Chen <mira.chen@example.org>',
              'To: ' + box.user,
              'Subject: Studio update ' + box.seq,
              'Date: ' + new Date(clock()).toUTCString(),
              'Message-ID: <live-' + box.seq + '@mock>',
              '',
              'The latest review notes are ready for you.',
            ].join('\r\n'),
          ).toString('base64url')
          route('POST', new URL('http://mock/gmail/v1/users/me/messages'), {
            raw,
            labelIds: ['INBOX', 'UNREAD'],
          })
          save()
        }, options.liveSeconds * 1000)
      return mock
    },
    async close() {
      clearInterval(timer)
      await new Promise<void>((ok, no) =>
        server.close((err) => (err ? no(err) : ok())),
      )
    },
  }
  return mock
}
