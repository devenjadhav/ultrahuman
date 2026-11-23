import type {
  Account,
  Draft,
  EmailAddress,
  Message,
  Snippet,
} from '@ultrahuman/core'
import {
  buildForwardHeader,
  buildReplyQuote,
  buildReplyRecipients,
  sanitizeEmailHtml,
  textToHtml,
} from '@ultrahuman/mail-render'

export const fields = ['to', 'cc', 'bcc'] as const
export type Field = (typeof fields)[number]
export type Signatures = Record<string, string>
export function inlineHtml(html: string, blockRemoteImages = true) {
  const template = document.createElement('template')
  template.innerHTML = sanitizeEmailHtml(html, { blockRemoteImages }).html
  const wrapper = template.content.firstElementChild!
  wrapper.querySelectorAll('style').forEach((node) => node.remove())
  return wrapper.innerHTML
}
export function parseAddress(value: string): EmailAddress {
  const token = value.normalize('NFKC').trim()
  const match = /^(.*?)\s*<([^<>]+)>$/.exec(token)
  const name = match?.[1]?.replace(/^"|"$/g, '').replace(/\\"/g, '"').trim()
  return {
    email: (match?.[2] ?? token).replace(/^mailto:/i, '').trim(),
    ...(name ? { name } : {}),
  }
}
export function parseRecipients(value: string) {
  return (
    value.normalize('NFKC').match(/(?:[^,;\n"\\]|"(?:\\.|[^"\\])*"|\\.)+/g) ??
    []
  )
    .map(parseAddress)
    .filter((a) => a.email)
}
export function validAddress(address: EmailAddress) {
  return /^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(address.email)
}
export function subjectFor(kind: Draft['kind'], subject = '') {
  if (kind === 'new') return ''
  const prefix = kind === 'forward' ? 'Fwd' : 'Re'
  return new RegExp('^' + prefix + ':', 'i').test(subject)
    ? subject
    : prefix + ': ' + subject
}
export function signatureBlock(html?: string) {
  return html
    ? '<div class="sh-signature">' + inlineHtml(html, false) + '</div>'
    : ''
}
export function replaceSignature(body: string, signature?: string) {
  const template = document.createElement('template')
  template.innerHTML = body
  template.content.querySelector('.sh-signature')?.remove()
  return template.innerHTML + signatureBlock(signature)
}
export function createDraft(
  id: string,
  kind: Draft['kind'],
  account: Account,
  message?: Message,
  signatures: Signatures = {},
): Draft {
  const from = account.aliases.find((a) => a.isDefault) ?? {
    email: account.email,
    name: account.displayName,
  }
  const recipients =
    message && (kind === 'reply' || kind === 'replyAll')
      ? buildReplyRecipients(message, kind, [
          account.email,
          ...account.aliases.map((a) => a.email),
        ])
      : { to: [], cc: [] }
  const quote =
    !message || kind === 'new'
      ? ''
      : kind === 'forward'
        ? buildForwardHeader(message) +
          '<br><br>' +
          (message.bodyHtml
            ? inlineHtml(message.bodyHtml, false)
            : textToHtml(message.bodyText ?? ''))
        : buildReplyQuote(message)
  return {
    id,
    accountId: account.id,
    kind,
    threadId: kind === 'new' ? undefined : message?.threadId,
    inReplyToMessageId: kind === 'new' ? undefined : message?.id,
    from,
    ...recipients,
    bcc: [],
    subject: subjectFor(kind, message?.subject),
    attachments: [],
    updatedAt: Date.now(),
    bodyHtml:
      '<div><br></div>' +
      signatureBlock(signatures[from.email] ?? account.signatureHtml) +
      (quote ? '<div class="sh-quoted-content">' + quote + '</div>' : ''),
  }
}
export function splitQuote(html: string) {
  const template = document.createElement('template')
  template.innerHTML = html
  const quote = template.content.querySelector('.sh-quoted-content')
  quote?.remove()
  return { body: template.innerHTML, quote: quote?.outerHTML ?? '' }
}
export function inlineTrigger(beforeCaret: string) {
  const match = /(?:^|\s)([;:])([^;:\s]*)$/.exec(beforeCaret)
  return match ? { emoji: match[1] === ':', query: match[2]! } : null
}
export function snippetQuery(beforeCaret: string) {
  const found = inlineTrigger(beforeCaret)
  return found && !found.emoji ? found.query : null
}
export function matchingSnippets(snippets: Snippet[], query: string) {
  const q = query.toLowerCase()
  return snippets.filter((s) =>
    [s.name, s.shortcut ?? ''].some((v) => v.toLowerCase().includes(q)),
  )
}
export function expandVariables(html: string, draft: Draft) {
  const safe = document.createElement('template')
  safe.innerHTML = inlineHtml(html)
  const values: Record<string, string> = {}
  for (const [prefix, person] of [
    ['', draft.to[0]],
    ['sender_', draft.from],
  ] as const) {
    if (!person?.name) continue
    const [first, ...last] = person.name.trim().split(/\s+/)
    Object.assign(values, {
      [prefix + 'first_name']: first,
      [prefix + 'last_name']: last.join(' '),
      [prefix + 'full_name']: person.name,
    })
  }
  const iter = document.createTreeWalker(safe.content, NodeFilter.SHOW_TEXT)
  while (iter.nextNode())
    iter.currentNode.textContent = iter.currentNode.textContent!.replace(
      /\{(\w+)\}/g,
      (m, k) => values[k] ?? m,
    )
  return safe.innerHTML
}
export type Header = { expanded: boolean; details: boolean }
export function expandHeader(previous: Header): Header {
  return { expanded: true, details: !previous.expanded || !previous.details }
}

const subjectReplacements: Record<string, string> = {
  '-->': '→',
  '->': '→',
  '—>': '→',
  '==>': '⇒',
  '=>': '⇒',
  '--': '—',
  '<=': '⇐',
  '<-': '←',
  '<—': '←',
  '<~': '↜',
  '~>': '↝',
  '~~>': '↝',
  '>=': '≥',
  '=<': '≤',
  '<->': '⭤',
  '←>': '⭤',
  '...': '…',
}
export function typographicSubject(value: string, end: number) {
  const before = value.slice(0, end)
  const match =
    /(?:^|[\w\s])(-->|->|—>|==>|=>|--|<=|<-|<—|<~|~~?>|>=|=<|<->|←>|\.\.\.)$/.exec(
      before,
    )
  if (!match) return null
  const token = match[1]!,
    replaceAt = end - token.length
  return {
    value:
      value.slice(0, replaceAt) + subjectReplacements[token] + value.slice(end),
    caret: replaceAt + 1,
  }
}
