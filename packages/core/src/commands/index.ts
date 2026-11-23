import type { Scope } from '../shortcuts/index.js'
export interface ArgSpec {
  kind: 'time' | 'label' | 'contact' | 'split'
  prompt?: string
}
export interface CommandContext {
  scope: Scope
}
export interface Command<C extends CommandContext = CommandContext> {
  id: string
  title: string
  description?: string
  keys?: string[]
  scope: Scope
  section: string
  when?(ctx: C): boolean
  run(ctx: C, args?: unknown): unknown
  args?: ArgSpec
  hidden?: boolean
  recentWeight?: number
}
export interface Match {
  score: number
  ranges: [number, number][]
}
interface Path {
  score: number
  indices: number[]
}
export function fuzzyScore(query: string, text: string): Match | null {
  const q = query.trim().toLowerCase(),
    t = text.toLowerCase()
  if (!q) return { score: 0, ranges: [] }
  let previous: (Path | undefined)[] = []
  for (let i = 0; i < q.length; i++) {
    const next: (Path | undefined)[] = []
    let best: Path | undefined,
      bestAdjusted = -Infinity
    for (let j = 0; j < t.length; j++) {
      const older = previous[j - 2]
      if (older && older.score + j - 2 > bestAdjusted) {
        best = older
        bestAdjusted = older.score + j - 2
      }
      if (q[i] !== t[j]) continue
      const boundary =
        j === 0 ||
        /[^a-z0-9]/i.test(text[j - 1]!) ||
        (/[a-z]/.test(text[j - 1]!) && /[A-Z]/.test(text[j]!))
      const bonus = 10 + (boundary ? 9 : 0)
      if (i === 0) next[j] = { score: bonus - Math.min(j, 12), indices: [j] }
      else {
        const adjacent = previous[j - 1]
        const gapScore = bestAdjusted - j + 1
        const contiguous = adjacent && adjacent.score + 8 >= gapScore
        const prefix = contiguous ? adjacent : best
        if (prefix)
          next[j] = {
            score: bonus + (contiguous ? prefix.score + 8 : gapScore),
            indices: [...prefix.indices, j],
          }
      }
    }
    previous = next
  }
  const best = previous.reduce<Path | undefined>(
    (a, b) => (b && (!a || b.score > a.score) ? b : a),
    undefined,
  )
  if (!best) return null
  const ranges: [number, number][] = []
  for (const n of best.indices) {
    const last = ranges.at(-1)
    if (last?.[1] === n) last[1]++
    else ranges.push([n, n + 1])
  }
  return {
    score: best.score + (q === t ? 80 : t.startsWith(q) ? 30 : 0),
    ranges,
  }
}
export interface Usage {
  count: number
  last: number
}
export interface Persistence {
  load(): Record<string, Usage>
  save(entries: Record<string, Usage>): void
}
export class RecentCommands {
  private entries: Map<string, Usage>
  constructor(
    private storage?: Persistence,
    private clock = Date.now,
  ) {
    this.entries = new Map(Object.entries(storage?.load() ?? {}))
  }
  record(id: string) {
    this.entries.set(id, {
      count: (this.entries.get(id)?.count ?? 0) + 1,
      last: this.clock(),
    })
    this.storage?.save(Object.fromEntries(this.entries))
  }
  score(id: string) {
    const u = this.entries.get(id)
    return u
      ? Math.min(8, Math.log2(1 + u.count)) * 2 +
          12 / (1 + Math.max(0, this.clock() - u.last) / 86400000)
      : 0
  }
}
export class CommandRegistry<C extends CommandContext = CommandContext> {
  private commands = new Map<string, Command<C>>()
  constructor(readonly recent = new RecentCommands()) {}
  register(command: Command<C>) {
    if (this.commands.has(command.id))
      throw new Error('Duplicate command ' + command.id)
    this.commands.set(command.id, command)
    return () => {
      if (this.get(command.id) === command) this.unregister(command.id)
    }
  }
  unregister(id: string) {
    return this.commands.delete(id)
  }
  get(id: string) {
    return this.commands.get(id)
  }
  list(ctx: C) {
    return [...this.commands.values()].filter(
      (c) =>
        !c.hidden &&
        (c.scope === 'global' || c.scope === ctx.scope) &&
        (!c.when || c.when(ctx)),
    )
  }
  async run(id: string, ctx: C, args?: unknown): Promise<unknown> {
    const command = this.get(id)
    if (
      !command ||
      (command.scope !== 'global' && command.scope !== ctx.scope) ||
      (command.when && !command.when(ctx))
    )
      throw new Error('Command unavailable: ' + id)
    const value = await command.run(ctx, args)
    this.recent.record(id)
    return value
  }
  suggestCommands(query: string, ctx: C) {
    return this.list(ctx)
      .flatMap((command) => {
        const match = fuzzyScore(query, command.title)
        return match
          ? [
              {
                command,
                ranges: match.ranges,
                score:
                  match.score +
                  this.recent.score(command.id) +
                  (command.recentWeight ?? 0),
              },
            ]
          : []
      })
      .sort(
        (a, b) =>
          b.score - a.score || a.command.title.localeCompare(b.command.title),
      )
  }
}
