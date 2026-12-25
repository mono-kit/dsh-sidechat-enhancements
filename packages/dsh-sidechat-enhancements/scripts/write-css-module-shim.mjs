/** Write the `tsc`-only CSS module declaration. The editor project does not include it. */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const file = join(import.meta.dirname, '..', '.cache', 'css-module-shim.d.ts')
await mkdir(dirname(file), { recursive: true })
await writeFile(file, `declare module '*.module.css' {
  const classes: Readonly<Record<string, string>>
  export default classes
}
`)
