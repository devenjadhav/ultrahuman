import { readFileSync, writeFileSync } from 'node:fs'
const source =
  process.argv[2] ?? '/root/projects/Ultrahuman/docs/spec/tokens.json'
const { themes } = JSON.parse(readFileSync(source, 'utf8'))
const groups = {}
for (const [bucket, declarations] of Object.entries(themes)) {
  if (!/^(origin-|Theme-|body\[|mail-palette|calendar-)/.test(bucket)) continue
  for (const name of Object.keys(declarations)) {
    if (!name.startsWith('--origin-')) continue
    const [family, ...parts] = name.slice(9).split('-')
    const key = parts
      .map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p))
      .join('')
    if (key) (groups[family] ??= {})[key] = `var(${name})`
    else groups[family] = `var(${name})`
  }
}
writeFileSync(
  new URL('../src/tokens.ts', import.meta.url),
  '// Generated from the Origin token declarations.\nexport const tokens = ' +
    JSON.stringify(groups, null, 2) +
    ' as const\n',
)
