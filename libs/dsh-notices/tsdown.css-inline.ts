/** Minimal CSS Modules + style-injection plugin for the standalone UI entry. */
import { readFile } from 'node:fs/promises'
import { relative, resolve, sep } from 'node:path'
import { transform } from 'lightningcss'
import type { TsdownPlugin } from 'tsdown'

const CSS_VIRTUAL_PREFIX = '\0dsh-notices-css:'
const CSS_VIRTUAL_SUFFIX = '.mjs'

interface CompiledStylesheet {
  readonly path: string
  readonly text: string
}

/** Compile imported CSS modules and append one style tag when the UI module loads. */
export function cssInline(options: { readonly id: string }): TsdownPlugin {
  const styles = new Map<string, CompiledStylesheet>()
  return {
    name: 'dsh-notices-css-inline',
    resolveId(source: string, importer: string | undefined) {
      if (!source.endsWith('.module.css')) return null
      if (importer === undefined) throw new Error(`dsh-notices-css-inline: ${source} has no importer`)
      const relativeFile = relative(process.cwd(), resolve(importer, '..', source)).split(sep).join('/')
      return CSS_VIRTUAL_PREFIX + relativeFile + CSS_VIRTUAL_SUFFIX
    },
    async load(id: string) {
      if (!id.startsWith(CSS_VIRTUAL_PREFIX)) return null
      const relativeFile = id.slice(CSS_VIRTUAL_PREFIX.length, -CSS_VIRTUAL_SUFFIX.length)
      const compiled = transform({
        filename: relativeFile,
        code: await readFile(resolve(process.cwd(), relativeFile)),
        minify: true,
        cssModules: { pattern: '[hash]_[local]' },
      })
      const classes: Record<string, string> = {}
      for (const [local, exported] of Object.entries(compiled.exports ?? {}).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)) {
        classes[local] = exported.name
      }
      styles.set(id, { path: relativeFile, text: compiled.code.toString() })
      return { code: `export default ${JSON.stringify(classes)};`, moduleSideEffects: 'no-treeshake' }
    },
    renderChunk(code: string, chunk: { readonly modules: Readonly<Record<string, unknown>> }) {
      const resources = Object.keys(chunk.modules).flatMap(key => {
        const style = styles.get(key)
        return style === undefined ? [] : [style]
      })
      const all = resources.length > 0 ? resources : [...styles.values()]
      if (all.length === 0) return { code, map: null }
      const cssText = all.map(style => style.text).join('\n')
      const injection = `\nif (typeof document !== 'undefined' && !document.getElementById(${JSON.stringify(options.id)})) { const style = document.createElement('style'); style.id = ${JSON.stringify(options.id)}; style.textContent = ${JSON.stringify(cssText)}; document.head.appendChild(style); }\n`
      return { code: code + injection, map: null }
    },
  }
}
