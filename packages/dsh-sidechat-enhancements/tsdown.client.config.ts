/**
 * Client half: bundle the browser plugin into the Harness closure-factory artifact.
 *
 * The Web runtime loads `lib/client.js`, a script that registers a lazy factory
 * with `window.__ModuleLoader__.load({ id, factory, meta })`; `factory(require)`
 * resolves every external from the browser module table. CSS Modules are
 * compiled by `tsdown.css-modules.ts` into hashed classes plus the registration's
 * stylesheet metadata, which the renderer installs once per package and path.
 */
import { defineConfig } from 'tsdown'
import { wrappedEntry } from '@monozx/dsh-compat/build'
import { cssModules } from './tsdown.css-modules.ts'

const ID = '@monozx/dsh-sidechat-enhancements'
const ENTRY = wrappedEntry('src/client/index.ts', { target: 'client', root: import.meta.dirname })
const DEV_TOOLS = process.argv.includes('--watch') || process.env.DSH_SIDECHAT_DEV === '1'

export default defineConfig({
  entry: { client: ENTRY },
  outDir: 'lib',
  format: ['cjs'],
  platform: 'browser',
  clean: false,
  dts: false,
  sourcemap: false,
  outExtensions: () => ({ js: '.js' }),
  env: { NODE_ENV: DEV_TOOLS ? 'development' : 'production' },
  deps: {
    // Workspace libraries are private to this plugin bundle. The Web module
    // loader only provides DSH/React externals, so keep every @monozx helper
    // inside client.js instead of emitting require("@monozx/...").
    alwaysBundle: [
      '@monozx/dsh-compat',
      '@monozx/dsh-notices',
      '@monozx/dsh-notices/ui',
      '@monozx/dsh-release',
    ],
    neverBundle: [/^react(\/|$)/, /^react-dom(\/|$)/, '@deepseek-ai/dsh-client-ui-primitives/client'],
  },
  plugins: [cssModules({ id: ID })],
})
