/** Host half: refreshes default-titled side chats after their first user message. */
import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts'],
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  clean: true,
  dts: false,
  sourcemap: false,
  outExtensions: () => ({ js: '.js' }),
})
