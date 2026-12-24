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
import { cssModules } from './tsdown.css-modules.ts'

const ID = '@monozx/dsh-sidechat-enhancements'

export default defineConfig({
  entry: { client: 'src/client/index.ts' },
  outDir: 'lib',
  format: ['cjs'],
  platform: 'browser',
  clean: false,
  dts: false,
  sourcemap: false,
  outExtensions: () => ({ js: '.js' }),
  deps: { neverBundle: [/^react(\/|$)/, /^react-dom(\/|$)/, '@deepseek-ai/dsh-client-ui-primitives/client'] },
  plugins: [cssModules({ id: ID })],
})
