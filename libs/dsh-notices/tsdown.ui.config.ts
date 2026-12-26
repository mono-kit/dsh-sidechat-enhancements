/** Browser UI entry for reusable NoticeHost and CompatibilityUpdatePanel. */
import { defineConfig } from 'tsdown'
import { cssInline } from './tsdown.css-inline.ts'

export default defineConfig({
  entry: { index: 'src/ui/index.ts' },
  outDir: 'lib/ui',
  format: ['esm'],
  platform: 'browser',
  clean: false,
  dts: false,
  sourcemap: false,
  outExtensions: () => ({ js: '.js' }),
  deps: {
    neverBundle: [
      /^react(\/|$)/,
      /^react-dom(\/|$)/,
      '@deepseek-ai/dsh-client-ui-primitives/client',
      '@monozx/dsh-compat',
      '@monozx/dsh-release',
    ],
  },
  plugins: [cssInline({ id: 'dsh-notices-ui' })],
})
