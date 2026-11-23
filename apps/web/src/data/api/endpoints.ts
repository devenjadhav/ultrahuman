import type { ListId } from '@ultrahuman/core'
const e = encodeURIComponent
const account = (id: string) => '/api/' + e(id)
export const endpoints = {
  health: '/api/health',
  oauthStart: '/api/accounts/google/start',
  oauthCallback: '/oauth2/callback',
  accounts: '/api/accounts',
  events: '/events',
  list: (a: string, l: ListId, c?: string) =>
    account(a) + '/lists/' + e(l) + (c ? '?cursor=' + e(c) : ''),
  thread: (a: string, id: string) => account(a) + '/threads/' + e(id),
  search: (a: string, q: string, c?: string, remote = true) =>
    account(a) +
    '/search?' +
    new URLSearchParams({
      q,
      ...(remote ? { remote: '1' } : {}),
      ...(c ? { cursor: c } : {}),
    }),
  settings: (a: string) => account(a) + '/settings',
  history: (a: string) => account(a) + '/search/history',
  undoBulk: (a: string, id: string) => account(a) + '/bulk/' + e(id) + '/undo',
  senderRules: (a: string) => account(a) + '/sender-rules',
  bulk: (a: string) => account(a) + '/bulk',
  uploads: (
    a: string,
    params?: { filename: string; mimeType?: string; contentId?: string },
  ) =>
    account(a) +
    '/attachments' +
    (params
      ? '?' +
        new URLSearchParams(
          Object.entries(params).filter(
            (entry): entry is [string, string] => entry[1] !== undefined,
          ),
        )
      : ''),
  importContacts: (a: string) => account(a) + '/contacts/import',
  contact: (a: string, email: string) => account(a) + '/contacts/' + e(email),
  contactThreads: (a: string, email: string, cursor?: string) =>
    account(a) +
    '/contacts/' +
    e(email) +
    '/threads?' +
    new URLSearchParams({ limit: '5', ...(cursor ? { cursor } : {}) }),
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
