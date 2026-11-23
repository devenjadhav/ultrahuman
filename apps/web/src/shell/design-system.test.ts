import { expect, it } from 'vitest'

// Theme-specific descendant rules are legitimate. Global theme definitions and
// font registration belong to the kit, including in standalone preview entries.
it('keeps tokens, font faces and theme definitions in the shared UI package', () => {
  const files = import.meta.glob<string>(
    '../{components,commands}/**/*.{ts,tsx,css,js,jsx,mjs}',
    {
      eager: true,
      query: '?raw',
      import: 'default',
    },
  )
  expect(Object.keys(files).length).toBeGreaterThan(0)
  for (const [path, source] of Object.entries(files)) {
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
})
