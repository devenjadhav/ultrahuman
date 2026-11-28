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
  accountOrder: '/api/accounts/order',
  account: (a: string) => '/api/accounts/' + e(a),
  authAttempt: (id: string) => '/api/accounts/google/attempts/' + e(id),
  gcal: (a: string, segments: string[], query?: URLSearchParams) =>
    account(a) +
    '/gcal/' +
    segments.map(e).join('/') +
    (query?.size ? '?' + query : ''),
  calendars: (a: string) => account(a) + '/calendars',
  calendar: (a: string, id: string) => account(a) + '/calendars/' + e(id),
  aliases: (a: string) => account(a) + '/aliases',
  alias: (a: string, email: string) => account(a) + '/aliases/' + e(email),
  signature: (a: string, email: string) =>
    account(a) + '/signatures/' + e(email),
  split: (a: string, id: string) => account(a) + '/splits/' + e(id),
  splitOrder: (a: string) => account(a) + '/splits/order',
  splitTemplates: (a: string) => account(a) + '/split-templates',
  snippet: (a: string, id: string) => account(a) + '/snippets/' + e(id),
  autoLabels: (a: string) => account(a) + '/auto-labels',
  autoLabel: (a: string, id: string) => account(a) + '/auto-labels/' + e(id),
  autoArchive: (a: string) => account(a) + '/auto-archive',
  vacation: (a: string) => account(a) + '/out-of-office',
  exportMailbox: (a: string) => account(a) + '/export',
  achievements: (a: string) => account(a) + '/achievements',
  bulkActions: (a: string) => account(a) + '/bulk-actions',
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
  shareDraft: (a: string) => account(a) + '/drafts/share',
  unshareDraft: (a: string) => account(a) + '/drafts/unshare',
  attachment: (a: string, m: string, id: string) =>
    account(a) + '/attachments/' + e(m) + '/' + e(id),
}
