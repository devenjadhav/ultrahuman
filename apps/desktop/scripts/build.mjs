import { build } from 'esbuild'
import { cp, mkdir } from 'node:fs/promises'

await mkdir('dist', { recursive: true })
await Promise.all([
  build({
    entryPoints: ['src/main.ts', 'src/preload.ts', 'src/chrome-preload.ts'],
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    bundle: true,
    external: ['electron', 'electron-updater'],
    outdir: 'dist',
    outExtension: { '.js': '.cjs' },
  }),
  build({
    entryPoints: ['src/chrome.ts', 'src/placeholder.ts'],
    bundle: true,
    outdir: 'dist',
    target: 'es2022',
  }),
  cp('pages', 'dist', { recursive: true }),
])
