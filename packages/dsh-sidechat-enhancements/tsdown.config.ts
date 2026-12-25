/** Host half: refreshes default-titled side chats after their first user message. */
import { defineConfig } from 'tsdown'
import { wrappedEntry } from '@monozx/dsh-compat/build'

export default defineConfig({
  entry: [wrappedEntry('src/index.ts', { target: 'host', root: import.meta.dirname })],
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  clean: true,
  dts: false,
  sourcemap: false,
  outExtensions: () => ({ js: '.js' }),
  deps: { alwaysBundle: ['@monozx/dsh-runtime-checks', '@monozx/dsh-compat'] },
})
