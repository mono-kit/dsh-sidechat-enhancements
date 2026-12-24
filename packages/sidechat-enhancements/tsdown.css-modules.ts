/**
 * Minimal CSS Modules support for the client bundle.
 *
 * Official Client packages compile `*.module.css` with lightningcss and expose
 * the stylesheet through the browser module registry's `meta().stylesheets`
 * factory; the renderer installs those styles once per package and path. This
 * plugin reproduces that shape for a standalone plugin repository:
 * - `.module.css` imports become a hashed class map (pattern `[hash]_[local]`),
 * - compiled stylesheet text is attached to the entry registration's `meta`,
 * - the CommonJS output is wrapped in the `__ModuleLoader__.load` handoff.
 */
import { readFile } from 'node:fs/promises'
import { relative, resolve, sep } from 'node:path'
import { transform } from 'lightningcss'
import type { TsdownPlugin } from 'tsdown'

const CSS_VIRTUAL_PREFIX = '\0dsh-css-module:'
const CSS_VIRTUAL_SUFFIX = '.mjs'

/** Compiled stylesheet text plus its package-relative path (the metadata key). */
interface CompiledStylesheet {
  readonly path: string
  readonly text: string
}

/**
 * Build the CSS Modules plugin for one entry.
 * @param options.id - Browser module id carried by the loader handoff.
 * @returns tsdown plugin compiling stylesheets and wrapping the bundle.
 */
export function cssModules(options: { readonly id: string }): TsdownPlugin {
  const styles = new Map<string, CompiledStylesheet>()

  return {
    name: 'dsh-css-modules',
    resolveId(source: string, importer: string | undefined) {
      if (!source.endsWith('.module.css')) return null
      if (importer === undefined) throw new Error(`dsh-css-modules: ${source} has no importer`)
      // Keep the virtual module id package-relative: bundler region comments and
      // Lightning CSS hashes are part of the committed output and must not vary
      // with the checkout directory (for example locally versus on CI).
      const relativeFile = relative(process.cwd(), resolve(importer, '..', source)).split(sep).join('/')
      return CSS_VIRTUAL_PREFIX + relativeFile + CSS_VIRTUAL_SUFFIX
    },
    async load(id: string) {
      if (!id.startsWith(CSS_VIRTUAL_PREFIX)) return null
      const relativeFile = id.slice(CSS_VIRTUAL_PREFIX.length, -CSS_VIRTUAL_SUFFIX.length)
      const file = resolve(process.cwd(), relativeFile)
      const compiled = transform({
        filename: relativeFile,
        code: await readFile(file),
        minify: true,
        cssModules: { pattern: '[hash]_[local]' },
      })
      const classes: Record<string, string> = {}
      for (const [local, exported] of Object.entries(compiled.exports ?? {}).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)) {
        classes[local] = exported.name
      }
      styles.set(id, {
        path: relativeFile,
        text: compiled.code.toString(),
      })
      return { code: `export default ${JSON.stringify(classes)};`, moduleSideEffects: 'no-treeshake' }
    },
    renderChunk(code: string, chunk: { readonly modules: Readonly<Record<string, unknown>> }) {
      const keys = Object.keys(chunk.modules)
      let resources = keys.flatMap(key => {
        const style = styles.get(key)
        return style === undefined ? [] : [style]
      })
      // A single-entry bundle: if the bundler renamed the virtual ids, keep the
      // styles associated with this entry's output instead of dropping them.
      if (resources.length === 0) resources = [...styles.values()]
      const metadata = resources.length === 0
        ? ''
        : `, meta: () => ({ stylesheets: {${resources.map(style =>
          `${JSON.stringify(style.path)}: { text: () => ${JSON.stringify(style.text)} }`).join(',')}} })`
      return {
        code: `window.__ModuleLoader__.load({ id: ${JSON.stringify(options.id)}, factory: (require) => {`
          + ` var module = { exports: {} }; var exports = module.exports;\n${code}\nreturn module.exports; }${metadata} });\n`,
        map: null,
      }
    },
  }
}
