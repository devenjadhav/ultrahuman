import type { Compose, DeepLink } from './native-api'
export function emptyCompose(): Compose {
  return { type: 'compose', to: [], cc: [], bcc: [], body: '', subject: '' }
}
export function parseLink(raw: string): DeepLink | null {
  try {
    const u = new URL(raw)
    // RFC 6068 treats a literal plus as a plus, including inside hfields.
    const q = new URLSearchParams(u.search.replaceAll('+', '%2B'))
    const accountId = q.get('accountId') || undefined
    if (u.protocol === 'ultrahuman:' && u.host === 'add-account' && (u.pathname === '' || u.pathname === '/'))
      return { type: 'add-account', accountId }
    if (u.protocol === 'ultrahuman:' && u.host === 'thread') {
      const parts = u.pathname.slice(1).split('/').map(decodeURIComponent)
      if (parts.length > 2 || parts.some((p) => !p)) return null
      return { type: 'thread', accountId: parts.length === 2 ? parts[0] : accountId, threadId: parts.at(-1)! }
    }
    const mail = u.protocol === 'mailto:'
    if (!mail && !(u.protocol === 'ultrahuman:' && u.host === 'compose')) return null
    const compose = emptyCompose()
    if (accountId) compose.accountId = accountId
    if (mail && u.pathname) compose.to.push(...u.pathname.split(',').map(decodeURIComponent))
    for (const [header, value] of q) {
      const h = header.toLowerCase()
      if (h === 'to' || h === 'cc' || h === 'bcc')
        compose[h].push(
          ...value
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean),
        )
      if (h === 'subject' || h === 'body') compose[h] = value
    }
    if ([...compose.to, ...compose.cc, ...compose.bcc, compose.subject].some((v) => /[\r\n]/.test(v)))
      return null
    return compose
  } catch {
    return null
  }
}
export function externalAllowed(value: string) {
  try {
    return ['https:', 'http:', 'ftp:', 'tel:', 'mailto:', 'ultrahuman:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}
