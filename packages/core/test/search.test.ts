import { createRequire } from 'node:module'
const { DatabaseSync } = createRequire(import.meta.url)(
  'node:sqlite',
) as typeof import('node:sqlite')
import { afterAll, expect, it } from 'vitest'
import {
  parse,
  serialize,
  toFts5,
  explain,
  normalizeDateToken,
} from '@ultrahuman/core/search'
const db = new DatabaseSync(':memory:')
db.exec(`CREATE TABLE threads(id TEXT,account TEXT,json TEXT,sort INTEGER,unread INTEGER,has_attachments INTEGER);
 CREATE TABLE messages(thread_id TEXT,account TEXT,json TEXT);
 CREATE TABLE labels(id TEXT,account TEXT,json TEXT);
 CREATE VIRTUAL TABLE thread_search USING fts5(subject,content,"from","to",cc,bcc,attachments,labels,list,rfc822msgid,tokenize='porter');`)
function fixture(
  id: string,
  date: string,
  labels: string[],
  text: string[],
  size: number,
) {
  db.prepare('INSERT INTO threads VALUES (?,?,?,?,?,?)').run(
    id,
    'test',
    JSON.stringify({
      labelIds: labels,
      meta: id === '2' ? { snoozedUntil: 1 } : {},
    }),
    Date.parse(date),
    Number(labels.includes('UNREAD')),
    Number(size > 0),
  )
  db.prepare('INSERT INTO messages VALUES (?,?,?)').run(
    id,
    'test',
    JSON.stringify({ sizeEstimate: size }),
  )
  db.prepare('INSERT INTO thread_search VALUES (?,?,?,?,?,?,?,?,?,?)').run(
    ...text,
    labels.join(' '),
    'list',
    'msg' + id,
  )
}
fixture(
  '1',
  '2026-11-22',
  ['INBOX', 'UNREAD', 'IMPORTANT', 'Label_1'],
  [
    'weekly review',
    'https://docs.google.com/document/d/123',
    'anna',
    'chris',
    'jo',
    'bert',
    'report.pdf',
  ],
  2048,
)
fixture(
  '2',
  '2025-11-01',
  ['STARRED'],
  ['weekly', 'the quarterly review', 'bob', 'anna', '', '', ''],
  0,
)
fixture(
  '3',
  '2026-11-22',
  ['TRASH'],
  ['weekly review', 'trashed', '', '', '', '', ''],
  0,
)
db.prepare('INSERT INTO labels VALUES (?,?,?)').run(
  'Label_1',
  'test',
  JSON.stringify({ name: 'Project Blue' }),
)
afterAll(() => db.close())
function run(query: string) {
  const { match, where } = toFts5(parse(query), new Date('2026-11-23T00:00Z'))
  const sql = [
    'SELECT t.id FROM threads t',
    match ? 'JOIN thread_search ON thread_search.rowid=t.rowid' : '',
    'WHERE t.account=?',
    match ? 'AND thread_search MATCH ?' : '',
    ...where.map((p) => 'AND ' + p.sql),
    'ORDER BY t.id',
  ].join(' ')
  return db
    .prepare(sql)
    .all('test', ...(match ? [match] : []), ...where.flatMap((p) => p.params))
    .map((r) => r.id)
    .join(',')
}
it.each([
  ['', '1,2'],
  ['in:anywhere weekly', '1,2,3'],
  ['in:trash', '3'],
  ['weekly', '1,2'],
  ['"weekly review"', '1'],
  ['from:anna', '1'],
  ['to:anna', '2'],
  ['to:jo', '1'],
  ['from:{anna bob}', '1,2'],
  ['from:(anna or bob)', '1,2'],
  ['NOT is:read', '1'],
  ['weekly AND !from:anna', '2'],
  ['"weekly review', '1'],
  ['cc:jo bcc:bert', '1'],
  ['subject:weekly filename:report.pdf', '1'],
  ['before:2026/1/1', '2'],
  ['after:2026-11-20', '1'],
  ['newer_than:2d', '1'],
  ['older_than:3m', '2'],
  ['older_than:1y', '2'],
  ['larger:1k', '1'],
  ['smaller:200', '2'],
  ['is:unread', '1'],
  ['is:read', '2'],
  ['is:starred', '2'],
  ['is:important', '1'],
  ['is:snoozed', '2'],
  ['in:inbox', '1'],
  ['label:"Project Blue"', '1'],
  ['has:attachment', '1'],
  ['has:link', '1'],
  ['has:document', '1'],
  ['has:drive', '1'],
  ['has:spreadsheet OR has:presentation OR has:youtube', ''],
  ['-from:anna', '2'],
  ['weekly -is:unread', '2'],
  ['(from:anna OR is:starred) subject:weekly', '1,2'],
  ['-(from:anna OR is:starred)', ''],
  ['weekly AROUND 1 review', '1'],
  ['" OR 1=1 --"', ''],
  ['is:read OR subject:"weekly review"', '1,2'],
  ['before:2026/2/30', ''],
])('executes %s', (input, ids) => expect(run(input)).toBe(ids))
it.each([
  '(from:anna OR is:read) -label:"Project Blue"',
  '"a \\" quote" OR two',
  'one AROUND 3 "two words"',
  '-(foo OR bar)',
  'foo-bar -has:attachment',
])('round trips %s', (q) =>
  expect(parse(serialize(parse(q)))).toEqual(parse(q)),
)
it.each(['(abc', 'foo)', '-', 'from:', 'cat AROUND x dog', 'hello OR'])(
  'rejects malformed %s',
  (q) => expect(() => parse(q)).toThrow(SyntaxError),
)
it('normalizes date boundaries and produces chips from top-level expressions', () => {
  expect(normalizeDateToken('2024/2/29')).toBe('2024-02-29')
  expect(normalizeDateToken('2025/2/29')).toBeNull()
  expect(explain(parse('from:anna -is:read')).map((c) => c.label)).toEqual([
    'from:anna',
    '-is:read',
  ])
})
