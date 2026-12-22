import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'
// Node 25+ defines its own localStorage, which hides the one from jsdom.
export default mergeConfig(viteConfig, defineConfig({
  test: { execArgv: ['--no-experimental-webstorage'] },
}))
