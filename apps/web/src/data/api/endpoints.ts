import type { ListId } from '@ultrahuman/core'
const e = encodeURIComponent
const account = (id: string) => '/api/' + e(id)
export const endpoints = {
  accounts: '/api/accounts',
  events: '/events',
  list: (a: string, l: ListId, c?: string) =>
    account(a) + '/lists/' + e(l) + (c ? '?cursor=' + e(c) : ''),
  thread: (a: string, id: string) => account(a) + '/threads/' + e(id),
  search: (a: string, q: string, c?: string) =>
    account(a) +
    '/search?' +
    new URLSearchParams({ q, ...(c ? { cursor: c } : {}) }),
  modifiers: (a: string) => account(a) + '/modifiers',
  status: (id: string) => '/api/modifiers/' + e(id),
  sync: (a: string) => account(a) + '/sync',
  labels: (a: string) => account(a) + '/labels',
  splits: (a: string) => account(a) + '/splits',
  snippets: (a: string) => account(a) + '/snippets',
  contacts: (a: string, q: string) => account(a) + '/contacts?q=' + e(q),
  drafts: (a: string) => account(a) + '/drafts',
  attachment: (a: string, m: string, id: string) =>
    account(a) + '/attachments/' + e(m) + '/' + e(id),
}
