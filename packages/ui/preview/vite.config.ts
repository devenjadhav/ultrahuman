import { fileURLToPath } from 'node:url'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
const root = fileURLToPath(new URL('.', import.meta.url))
export default defineConfig({
  root,
  esbuild: { jsx: 'automatic' },
  server: {
    port: 5174,
    strictPort: true,
    fs: { allow: [searchForWorkspaceRoot(root)] },
  },
})
