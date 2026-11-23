const fields = [
  'from',
  'to',
  'cc',
  'bcc',
  'subject',
  'label',
  'category',
  'in',
  'is',
  'has',
  'filename',
  'before',
  'after',
  'older_than',
  'newer_than',
  'larger',
  'smaller',
  'list',
  'rfc822msgid',
] as const
export type Field = (typeof fields)[number]
export type Ast =
  | { type: 'term'; value: string; quoted: boolean }
  | { type: 'field'; field: Field; value: string }
  | { type: 'not'; child: Ast }
  | { type: 'and' | 'or'; children: Ast[] }
  | { type: 'around'; left: Ast; right: Ast; distance: number }
export interface Token {
  kind: 'word' | 'phrase' | '(' | ')' | '{' | '}' | '-'
  value: string
}
export function tokenize(input: string): Token[] {
  input = input.replace(/[“”]/g, '"')
  const tokens: Token[] = []
  for (let i = 0; i < input.length;) {
    const ch = input[i++]!
    if (/[\s,;]/.test(ch)) continue
    if (
      ch === '(' ||
      ch === ')' ||
      ch === '{' ||
      ch === '}' ||
      ch === '-' ||
      ch === '!'
    ) {
      tokens.push({ kind: ch === '!' ? '-' : ch, value: ch })
      continue
    }
    if (ch === '"') {
      let value = ''
      while (i < input.length) {
        const c = input[i++]!
        if (c === '"') break
        value += c === '\\' && i < input.length ? input[i++]! : c
      }
      tokens.push({ kind: 'phrase', value })
      continue
    }
    const start = i - 1
    while (i < input.length && !/[\s(),;{}"]/.test(input[i]!)) i++
    tokens.push({ kind: 'word', value: input.slice(start, i) })
  }
  return tokens
}
function group(type: 'and' | 'or', children: Ast[]): Ast {
  const flat = children.flatMap((child) =>
    child.type === type ? child.children : [child],
  )
  return flat.length === 1 ? flat[0]! : { type, children: flat }
}
export function parse(query: string): Ast {
  const tokens = tokenize(query)
  let pos = 0
  const operator = (s: string) =>
    tokens[pos]?.kind === 'word' && tokens[pos]?.value.toUpperCase() === s
  function atom(): Ast {
    const t = tokens[pos++]
    if (!t || t.kind === ')' || t.kind === '}')
      throw new SyntaxError('Expected search term')
    if (
      t.kind === '-' ||
      (t.kind === 'word' && t.value.toUpperCase() === 'NOT')
    )
      return { type: 'not', child: atom() }
    if (t.kind === '(') {
      const child = disjunction()
      if (tokens[pos++]?.kind !== ')')
        throw new SyntaxError('Expected closing parenthesis')
      return child
    }
    if (t.kind === '{') {
      const children: Ast[] = []
      while (tokens[pos] && tokens[pos]?.kind !== '}') {
        if (children.length && operator('OR')) pos++
        let item = proximity()
        while (operator('AND')) {
          pos++
          item = group('and', [item, proximity()])
        }
        children.push(item)
      }
      if (tokens[pos++]?.kind !== '}' || !children.length)
        throw new SyntaxError('Expected nonempty brace group')
      return group('or', children)
    }
    if (t.kind === 'word') {
      if (['AND', 'OR', 'AROUND'].includes(t.value.toUpperCase()))
        throw new SyntaxError('Expected search term')
      if (t.value.startsWith('+') && t.value.length > 1)
        return { type: 'term', value: t.value.slice(1), quoted: true }
      const m = /^([\w]+):(.*)$/.exec(t.value)
      const field = m?.[1]?.toLowerCase() as Field
      if (m && fields.includes(field)) {
        if (!m[2] && (tokens[pos]?.kind === '(' || tokens[pos]?.kind === '{')) {
          const distribute = (node: Ast): Ast => {
            if (node.type === 'term')
              return { type: 'field', field, value: node.value }
            if (node.type === 'and' || node.type === 'or')
              return { ...node, children: node.children.map(distribute) }
            if (node.type === 'not')
              return { ...node, child: distribute(node.child) }
            return node
          }
          return distribute(atom())
        }
        const value =
          m[2] ||
          (['word', 'phrase'].includes(tokens[pos]?.kind ?? '')
            ? tokens[pos++]!.value
            : '')
        if (!value) throw new SyntaxError('Missing ' + field + ' value')
        return { type: 'field', field, value }
      }
    }
    return { type: 'term', value: t.value, quoted: t.kind === 'phrase' }
  }
  function proximity(): Ast {
    let left = atom()
    while (operator('AROUND')) {
      pos++
      const distance = tokens[pos++]
      if (distance?.kind !== 'word' || !/^\d{1,6}$/.test(distance.value))
        throw new SyntaxError('Expected AROUND distance')
      left = { type: 'around', left, right: atom(), distance: +distance.value }
    }
    return left
  }
  function conjunction(): Ast {
    const children = [proximity()]
    while (
      pos < tokens.length &&
      tokens[pos]?.kind !== ')' &&
      tokens[pos]?.kind !== '}' &&
      !operator('OR')
    ) {
      if (operator('AND')) pos++
      children.push(proximity())
    }
    return group('and', children)
  }
  function disjunction(): Ast {
    const children = [conjunction()]
    while (operator('OR')) {
      pos++
      children.push(conjunction())
    }
    return group('or', children)
  }
  if (!tokens.length) return { type: 'and', children: [] }
  const ast = disjunction()
  if (pos !== tokens.length)
    throw new SyntaxError('Unexpected closing parenthesis')
  return ast
}
export const parseSearch = parse
function quote(value: string, force = false) {
  return force || !value || /[\s(),;{}"\\]/.test(value) || value.startsWith('-')
    ? '"' + value.replace(/["\\]/g, '\\$&') + '"'
    : value
}
export function serialize(ast: Ast, parent = 0): string {
  switch (ast.type) {
    case 'term':
      return quote(ast.value, ast.quoted)
    case 'field':
      return ast.field + ':' + quote(ast.value)
    case 'not':
      return '-' + serialize(ast.child, 4)
    default: {
      const rank = ast.type === 'or' ? 1 : ast.type === 'and' ? 2 : 3
      const value =
        ast.type === 'around'
          ? serialize(ast.left, rank) +
            ' AROUND ' +
            ast.distance +
            ' ' +
            serialize(ast.right, rank + 1)
          : ast.children
              .map((c) => serialize(c, rank))
              .join(ast.type === 'or' ? ' OR ' : ' ')
      return rank < parent ? '(' + value + ')' : value
    }
  }
}
export function explain(ast: Ast): { label: string; node: Ast }[] {
  return (ast.type === 'and' ? ast.children : [ast]).map((node) => ({
    label: serialize(node),
    node,
  }))
}
export function normalizeDateToken(value: string): string | null {
  const parts = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(value)
  if (!parts) return null
  const date = new Date(Date.UTC(+parts[1]!, +parts[2]! - 1, +parts[3]!))
  return date.getUTCFullYear() === +parts[1]! &&
    date.getUTCMonth() + 1 === +parts[2]! &&
    date.getUTCDate() === +parts[3]!
    ? date.toISOString().slice(0, 10)
    : null
}
export interface SqlPredicate {
  sql: string
  params: (string | number)[]
}
export interface SearchPlan {
  match: string
  where: SqlPredicate[]
}
const fts = (s: string) => '"' + s.replaceAll('"', '""') + '"'
const columns: Partial<Record<Field, string>> = {
  from: 'from',
  to: 'to',
  cc: 'cc',
  bcc: 'bcc',
  subject: 'subject',
  filename: 'attachments',
  list: 'list',
  rfc822msgid: 'rfc822msgid',
}
const predicate = (
  sql: string,
  ...params: (number | string)[]
): SearchPlan => ({
  match: '',
  where: [{ sql, params }],
})
const fulltext = (match: string): SearchPlan => ({ match, where: [] })
function asPredicate(p: SearchPlan): SqlPredicate {
  const predicates = [...p.where]
  if (p.match)
    predicates.push({
      sql: 't.rowid IN (SELECT rowid FROM thread_search WHERE thread_search MATCH ?)',
      params: [p.match],
    })
  return {
    sql: predicates.length
      ? '(' + predicates.map((w) => w.sql).join(' AND ') + ')'
      : '1',
    params: predicates.flatMap((w) => w.params),
  }
}
function fieldPlan(field: Field, value: string, now: Date): SearchPlan {
  const col = columns[field],
    v = value.toLowerCase()
  if (field === 'to') return fulltext('{to cc bcc} : ' + fts(value))
  if (col) return fulltext(fts(col) + ' : ' + fts(value))
  const label = (id: string) =>
    predicate(
      "EXISTS (SELECT 1 FROM json_each(t.json,'$.labelIds') WHERE value = ? COLLATE NOCASE)",
      id,
    )
  if (field === 'category') return label('CATEGORY_' + value.toUpperCase())
  if (field === 'label')
    return predicate(
      `EXISTS (
    SELECT 1 FROM json_each(t.json,'$.labelIds') AS member
    LEFT JOIN labels AS l ON l.account=t.account AND l.id=member.value
    WHERE member.value = ? COLLATE NOCASE OR json_extract(l.json,'$.name') = ? COLLATE NOCASE
  )`,
      value,
      value,
    )
  if (field === 'in' || field === 'is') {
    if (v === 'read' || v === 'unread')
      return predicate(v === 'read' ? 't.unread = 0' : 't.unread > 0')
    if (v === 'snoozed')
      return predicate("json_extract(t.json,'$.meta.snoozedUntil') IS NOT NULL")
    if (v === 'anywhere' || v === 'all') return predicate('1')
    if (v === 'done') return predicate("json_extract(t.json,'$.meta.isDone')")
    if (v === 'scheduled')
      return predicate(
        "json_extract(t.json,'$.meta.scheduledSendAt') IS NOT NULL",
      )
    if (v === 'reminders')
      return predicate("json_extract(t.json,'$.meta.reminder.at') IS NOT NULL")
    if (v === 'other')
      return predicate(
        "json_extract(t.json,'$.isInInbox') AND NOT EXISTS(SELECT 1 FROM json_each(t.json,'$.labelIds') WHERE value='IMPORTANT')",
      )
    return label(v === 'drafts' ? 'DRAFT' : v.toUpperCase())
  }
  if (field === 'has') {
    if (v === 'attachment') return predicate('t.has_attachments = 1')
    const patterns: Record<string, string[]> = {
      drive: ['drive.google.com', 'docs.google.com'],
      document: ['docs.google.com/document'],
      spreadsheet: ['docs.google.com/spreadsheets'],
      presentation: ['docs.google.com/presentation'],
      youtube: ['youtube.com', 'youtu.be'],
      link: ['http', 'https', 'www'],
    }
    const phrases = Object.hasOwn(patterns, v) ? patterns[v] : undefined
    return phrases
      ? fulltext('content : (' + phrases.map(fts).join(' OR ') + ')')
      : predicate('0')
  }
  if (field === 'larger' || field === 'smaller') {
    const m = /^(\d+(?:\.\d+)?)\s*([kmg]?)b?$/.exec(v)
    if (!m) return predicate('0')
    const bytes = Number(m[1]) * 1024 ** ' kmg'.indexOf(m[2] || ' ')
    return predicate(
      "EXISTS (SELECT 1 FROM messages m WHERE m.thread_id=t.id AND m.account=t.account AND json_extract(m.json,'$.sizeEstimate') " +
        (field === 'larger' ? '>' : '<') +
        ' ?)',
      bytes,
    )
  }
  let boundary: number
  if (field === 'before' || field === 'after') {
    const day = normalizeDateToken(value)
    if (!day && !/^\d{9,10}$/.test(value)) return predicate('0')
    boundary = day ? Date.parse(day) : Number(value) * 1000
  } else {
    const m = /^(\d+)([dmy])$/.exec(v)
    if (!m) return predicate('0')
    boundary = +now - Number(m[1]) * { d: 1, m: 30, y: 365 }[m[2]!]! * 86400000
  }
  return predicate(
    't.sort ' +
      (field === 'before' || field === 'older_than' ? '<' : '>=') +
      ' ?',
    boundary,
  )
}
function compile(ast: Ast, now: Date): SearchPlan {
  switch (ast.type) {
    case 'term':
      return fulltext(fts(ast.value))
    case 'field':
      return fieldPlan(ast.field, ast.value, now)
    case 'around':
      if (
        ast.left.type !== 'term' ||
        ast.right.type !== 'term' ||
        !Number.isSafeInteger(ast.distance) ||
        ast.distance < 0
      )
        throw new SyntaxError(
          'AROUND requires two text terms and a nonnegative distance',
        )
      return fulltext(
        'NEAR(' +
          fts(ast.left.value) +
          ' ' +
          fts(ast.right.value) +
          ', ' +
          ast.distance +
          ')',
      )
    case 'not': {
      const p = asPredicate(compile(ast.child, now))
      return predicate('NOT ' + p.sql, ...p.params)
    }
    case 'and':
    case 'or': {
      const plans = ast.children.map((c) => compile(c, now))
      const match = plans
        .filter((p) => p.match)
        .map((p) => '(' + p.match + ')')
        .join(ast.type === 'and' ? ' AND ' : ' OR ')
      if (ast.type === 'and' || plans.every((p) => !p.where.length))
        return { match, where: plans.flatMap((p) => p.where) }
      const parts = plans.map(asPredicate)
      return predicate(
        '(' + parts.map((p) => p.sql).join(' OR ') + ')',
        ...parts.flatMap((p) => p.params),
      )
    }
  }
}

function includesMailboxSelector(ast: Ast): boolean {
  switch (ast.type) {
    case 'field':
      return (
        ['in', 'is', 'label'].includes(ast.field) &&
        [
          'trash',
          'spam',
          'snippets',
          'sh_snippets',
          'all',
          'anywhere',
        ].includes(ast.value.toLowerCase())
      )
    case 'not':
      return includesMailboxSelector(ast.child)
    case 'and':
    case 'or':
      return ast.children.some(includesMailboxSelector)
    default:
      return false
  }
}
export function toFts5(ast: Ast, now = new Date()): SearchPlan {
  const plan = compile(ast, now)
  if (!includesMailboxSelector(ast))
    plan.where.push({
      sql: "NOT EXISTS (SELECT 1 FROM json_each(t.json,'$.labelIds') WHERE value IN ('TRASH','SPAM','SH_SNIPPETS'))",
      params: [],
    })
  return plan
}
