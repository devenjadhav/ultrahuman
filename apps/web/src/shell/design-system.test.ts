import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { expect, it } from 'vitest'

function* sources(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* sources(path)
    else if (/\.(?:[cm]?[jt]sx?|css|s[ac]ss|html)$/i.test(path)) yield path
  }
}

// Read source off disk so the test sees stylesheets before Vite transforms CSS.
// Theme-specific descendants consume the theme. Only the kit may define its roots.
it('keeps tokens, font faces and theme definitions in the shared UI package', () => {
  for (const directory of ['components', 'commands']) {
    const root = fileURLToPath(new URL('../' + directory, import.meta.url))
    const files = [...sources(root)]
    expect(files.length).toBeGreaterThan(0)
    for (const path of files) {
      const source = readFileSync(path, 'utf8')
      expect(source, path).not.toMatch(
        /['"][^'"\n]*_tokens\.dev\.css(?:\?[^'"\n]*)?['"]|@font-face\s*\{/i,
      )
      expect(source, path).not.toMatch(
        /(?:className\s*=|classList\.(?:add|remove|toggle)\()[^;{}]*?['"]Theme-/,
      )
      expect(source, path).not.toMatch(
        /(?:^|[},])\s*(?:body)?\.Theme-(?:snow|carbon|dark|light)\s*\{/m,
      )
    }
  }
})
