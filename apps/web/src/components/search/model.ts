import type { Contact, Label, ListId, SplitRule } from '@ultrahuman/core'
import { parse, explain, serialize, type Ast } from '@ultrahuman/core/search'

export function queryChips(q: string) {
  try {
    return explain(parse(q))
  } catch {
    return []
  }
}
export function chipsToQuery(chips: ReturnType<typeof queryChips>) {
  return serialize({ type: 'and', children: chips.map((c) => c.node) })
}
const contactFields = ['from', 'to', 'cc', 'bcc', 'deliveredto', 'replyto']
const operators = [
  'in',
  'is',
  'label',
  'has',
  'from',
  'to',
  'cc',
  'bcc',
  'deliveredto',
  'replyto',
  'filename',
  'subject',
  'category',
  'list',
  'rfc822msgid',
  'before',
  'after',
]
export const quoteLabel = (s: string) =>
  /[!(){}\s"-]/.test(s) ? JSON.stringify(s) : s
/** Resolve a split's catalog rule to the editable prefix used by the search bar. */
export function splitScope(
  rule: SplitRule,
  labels: Label[],
  siblings: SplitRule[] = [],
): string {
  switch (rule.kind) {
    case 'query':
      return rule.query
    case 'all':
      return 'in:inbox'
    case 'important':
      return 'is:important'
    case 'other':
      return [
        'in:inbox',
        ...siblings
          .filter((r) => r.kind !== 'other')
          .map((r) => '-(' + splitScope(r, labels) + ')'),
      ].join(' ')
    case 'label':
      return group(
        rule.labelIds.map(
          (id) =>
            'label:' + quoteLabel(labels.find((l) => l.id === id)?.name ?? id),
        ),
        'OR',
      )
    case 'from':
      return group(
        [...rule.addresses, ...rule.domains].map((s) => 'from:' + s),
        'OR',
      )
    case 'and':
    case 'or':
      return group(
        rule.rules.map((r) => splitScope(r, labels, siblings)),
        rule.kind.toUpperCase(),
      )
    case 'not':
      return '-(' + splitScope(rule.rule, labels, siblings) + ')'
  }
}
function group(values: string[], op: string) {
  return values.length > 1
    ? '(' + values.join(op === 'OR' ? ' OR ' : ' ') + ')'
    : (values[0] ?? '')
}
export function scopeQuery(
  list: ListId,
  label?: string,
  splitQuery?: string,
  filter?: 'starred' | 'important' | 'unread',
) {
  let scope = ''
  if (list.startsWith('split:')) scope = splitQuery ?? ''
  else if (list === 'done') scope = '-in:inbox'
  else if (list === 'starred') scope = 'is:starred'
  else if (!['inbox', 'important', 'other'].includes(list))
    scope = 'in:' + quoteLabel(label ?? list.replace(/^label:/, ''))
  const q = [scope, filter && 'is:' + filter].filter(Boolean).join(' ')
  return q ? q + ' ' : ''
}
export function activeToken(q: string) {
  const raw =
    q.match(/(?:^|\s)(-?(?:[\w]+:\s*)?(?:"[^"]*|[^\s"]*))$/)?.[1] ?? ''
  const [, negative = '', field = '', value = ''] =
    /^(-?)(?:(\w+):\s*)?(.*)$/.exec(raw) ?? []
  return {
    prefix: q.slice(0, q.length - raw.length) + negative,
    field: field.toLowerCase(),
    value: value.replace(/^"/, ''),
    raw,
  }
}
export interface Suggestion {
  label: string
  replacement: string
  more?: boolean
  contact?: Contact
  ai?: boolean
}
export function suggestions(
  q: string,
  contacts: Contact[],
  labels: Label[],
): Suggestion[] {
  const { field, value, raw } = activeToken(q)
  if (!raw) return []
  const v = value.toLowerCase()
  const syntax: Suggestion[] = []
  const add = (replacement: string, more = false) =>
    syntax.push({ label: replacement, replacement, more })
  const labelValues = [
    ...new Set([
      'sent',
      'inbox',
      'unread',
      'spam',
      'trash',
      'starred',
      'read',
      'all',
      'draft',
      'important',
      ...labels.map((l) =>
        l.type === 'system' ? l.name.toLowerCase() : l.name,
      ),
    ]),
  ]
  if (!field) {
    const op = operators.find((x) => x.startsWith(v))
    if (op) add(op === 'has' ? 'has:attachment' : op + ':', op !== 'has')
    if ('attachment'.startsWith(v)) add('has:attachment')
  }
  if (contactFields.includes(field) && 'me'.startsWith(v)) add(field + ':me')
  const pick =
    (!field || contactFields.includes(field)) && v
      ? contacts
          .filter((c) =>
            [c.name, c.email].some((s) => s?.toLowerCase().includes(v)),
          )
          .map((contact) => ({
            label: contact.name || contact.email,
            replacement: (field ? field + ':' : '') + contact.email,
            contact,
          }))
      : []
  const options =
    field === 'is'
      ? ['unread', 'starred', 'read', 'important']
      : field === 'has'
        ? ['attachment']
        : field === 'category'
          ? ['personal', 'social', 'promotions', 'forums', 'updates']
          : field === 'label' ||
              field === 'in' ||
              (!field && !pick.length && !syntax.length)
            ? !v
              ? ['sent']
              : labelValues
            : []
  options
    .filter((s) => s.toLowerCase().includes(v))
    .forEach((s) => add((field || 'in') + ':' + quoteLabel(s)))
  return [...syntax.slice(0, pick.length >= 3 ? 2 : 5), ...pick].slice(0, 5)
}

export function highlightTerms(text: string, query: string) {
  const words: string[] = []
  function visit(n: Ast) {
    if (n.type === 'term' || (n.type === 'field' && n.field === 'subject'))
      words.push(n.value)
    else if ('children' in n) n.children.forEach(visit)
    else if (n.type === 'around') {
      visit(n.left)
      visit(n.right)
    }
  }
  queryChips(query).forEach((c) => visit(c.node))
  const escaped = words
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!escaped.length) return [{ text, matched: false }]
  const regex = new RegExp(
    '(?<![\\p{L}\\p{N}_])(' + escaped.join('|') + ')(?![\\p{L}\\p{N}_])',
    'giu',
  )
  return text
    .split(regex)
    .map((text, i) => ({ text, matched: i % 2 === 1 }))
    .filter((p) => p.text)
}
