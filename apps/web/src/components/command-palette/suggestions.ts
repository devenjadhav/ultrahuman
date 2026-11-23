import { fuzzyScore } from '@ultrahuman/core/commands'
import type { AppCommand, CommandContext } from '../../commands/catalog'

// Section 4.4. Memoize suffixes because abbreviations can match many paths.
export function commandScore(text: string, query: string) {
  const normalize = (s: string) => s.toLowerCase().replace(/[\s-]/g, ' ')
  const source = normalize(text),
    q = normalize(query)
  const memo = new Map<number, number>()
  function best(start: number, offset: number): number {
    if (offset >= q.length) return start === text.length ? 1 : 0.99
    const key = start * (q.length + 1) + offset
    const cached = memo.get(key)
    if (cached !== undefined) return cached
    let score = 0
    for (
      let i = source.indexOf(q[offset]!, start);
      i >= 0;
      i = source.indexOf(q[offset]!, i + 1)
    ) {
      let value = best(i + 1, offset + 1)
      if (i !== start) {
        const before = source[i - 1],
          skipped = source.slice(start, i - 1)
        if (before === ' ')
          value *= 0.9 * 0.999 ** (start ? skipped.split(' ').length - 1 : 0)
        else if (/[\\/_+.#"@\[({&]/.test(before ?? ''))
          value *=
            0.8 *
            0.999 **
              (start ? (skipped.match(/[\\/_+.#"@\[({&]/g)?.length ?? 0) : 0)
        else value *= 0.3 * 0.999 ** (start ? i - start : 0)
      }
      if (text[i] !== query[offset]) value *= 0.9999
      if (
        offset + 1 < q.length &&
        ((value < 0.1 && source[i - 1] === q[offset + 1]) ||
          (q[offset + 1] === q[offset] && source[i - 1] !== q[offset]))
      )
        value = Math.max(value, 0.1 * best(i + 1, offset + 2))
      score = Math.max(score, value)
    }
    memo.set(key, score)
    return score
  }
  return best(0, 0)
}
export function suggestions(
  commands: readonly AppCommand[],
  ctx: CommandContext,
  query: string,
) {
  const seen = new Set<string>(),
    q = query.trim(),
    rows = []
  for (const command of commands) {
    if (
      !command.scopes.includes(ctx.region) &&
      !command.scopes.includes('global')
    )
      continue
    if (seen.has(command.id)) continue
    seen.add(command.id)
    if (
      (command.when && !command.when(ctx)) ||
      (ctx.selectionCount > 1 && !command.multiple)
    )
      continue
    let title = command.title
    let score = q ? commandScore(title, q) : (command.defaultScore ?? 0)
    if (q) {
      if (command.operativeWord) {
        score = Math.max(
          score,
          (score + commandScore(command.operativeWord, q)) / 2,
        )
        if (command.operativeWord.toLowerCase() === q.toLowerCase()) score *= 2
      }
      if (!title.toLowerCase().includes(q.toLowerCase()))
        for (const alias of command.aliases ?? []) {
          const s = commandScore(alias, q)
          if (s > score) {
            score = s
            title = command.excludeAliasFromTitle?.includes(alias)
              ? command.title
              : command.title + ' (' + alias + ')'
          }
        }
      if (
        command.keys[0]?.replaceAll('+', ',').toLowerCase() === q.toLowerCase()
      )
        score = 1
      score *=
        command.id === 'GO_TO_SENT' &&
        q.length >= 2 &&
        'sent'.includes(q.toLowerCase())
          ? 1.3
          : (command.scale ?? 1)
      if (title.startsWith('Developer')) score /= 3
      if (score <= 0.0015)
        for (const alias of command.groupIncludeAliases ?? [])
          score = Math.max(score, commandScore(alias, q) / 2)
    }
    if (score > 0.0015)
      rows.push({
        command,
        title,
        score,
        ranges: fuzzyScore(q, title)?.ranges ?? [],
      })
  }
  return rows.sort((a, b) => {
    if (b.command.follow?.includes(a.command.id)) return -1
    if (a.command.follow?.includes(b.command.id)) return 1
    const operative = (c: AppCommand) =>
      Number(
        !!c.operativeWord &&
          q.toLowerCase().includes(c.operativeWord.toLowerCase()),
      )
    return (
      b.score - a.score ||
      operative(b.command) - operative(a.command) ||
      (b.command.defaultScore ?? 0) - (a.command.defaultScore ?? 0)
    )
  })
}
