import { defineConfig } from 'vitest/config'
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    // Node 25+ defines its own localStorage, which hides the one from jsdom.
    execArgv: ['--no-experimental-webstorage'],
  },
})
