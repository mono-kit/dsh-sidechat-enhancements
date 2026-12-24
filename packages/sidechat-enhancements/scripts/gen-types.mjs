/**
 * Generate `types/` from `types.config.json`.
 *
 * The configured packages are installed into a throwaway project with npm, so
 * dependencies and peer dependencies resolve exactly as they do in
 * node_modules. The reachable declaration files are then copied into
 * `types/node_modules/` with their package.json files, which lets TypeScript
 * resolve the official imports normally — no hand-written shims.
 *
 * Commands:
 *   node scripts/gen-types.mjs          # generate (no-op when the config hash matches)
 *   node scripts/gen-types.mjs --check  # generate to a temp tree and diff against types/
 *   node scripts/gen-types.mjs --force  # regenerate even when up to date
 *
 * Exit codes: 0 success/up to date, 1 check mismatch, 2 setup or install failure.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'

const REPO_ROOT = resolve(import.meta.dirname, '..')
const CONFIG_FILE = join(REPO_ROOT, 'types.config.json')
const TYPES_DIR = join(REPO_ROOT, 'types')
const CACHE_DIR = join(REPO_ROOT, '.cache')
const WORK_DIR = join(CACHE_DIR, 'types-work')
const NPM_CACHE = join(CACHE_DIR, 'npm')
const STAGING = join(CACHE_DIR, 'types-staging')
const MANIFEST = join(TYPES_DIR, 'versions.json')
const GENERATOR_VERSION = 4
const CHECK = process.argv.includes('--check')
const FORCE = process.argv.includes('--force')

/** Hash arbitrary text with SHA-256. */
function sha256(text) {
  return createHash('sha256').update(text).digest('hex')
}

/** Read and validate the root configuration. */
async function readConfig() {
  const config = JSON.parse(await readFile(CONFIG_FILE, 'utf8'))
  if (!Array.isArray(config.packages) || config.packages.length === 0) {
    throw new Error('types.config.json: packages[] must be a non-empty array')
  }
  for (const entry of config.packages) {
    if (typeof entry.package !== 'string' || entry.package === '') throw new Error('types.config.json: package must be a non-empty string')
    if (typeof entry.version !== 'string' || entry.version === '') {
      throw new Error(`types.config.json: ${entry.package}: version is required; latest resolution is not supported`)
    }
    if (!Array.isArray(entry.files) || entry.files.length === 0) {
      throw new Error(`types.config.json: ${entry.package}: files[] must be a non-empty array`)
    }
    for (const file of entry.files) {
      if (typeof file !== 'string' || file === '' || file.startsWith('/') || file.includes('..')) {
        throw new Error(`types.config.json: ${entry.package}: invalid file ${JSON.stringify(file)}`)
      }
    }
  }
  return config
}

/** Recursively copy package.json and declaration files from one directory. */
async function copyDeclarationClosure(source, destination, prefix = '') {
  await mkdir(destination, { recursive: true })
  for (const entry of await readdir(source, { withFileTypes: true })) {
    if (entry.name === '.bin') continue
    const from = join(source, entry.name)
    const to = join(destination, entry.name)
    const path = prefix === '' ? entry.name : `${prefix}/${entry.name}`
    if (entry.isDirectory()) {
      await copyDeclarationClosure(from, to, path)
      continue
    }
    if (!entry.isFile()) continue
    if (entry.name === 'package.json') {
      await cp(from, to)
    } else if (entry.name.endsWith('.d.ts') || entry.name.endsWith('.d.mts')) {
      // Official declarations import each other with `.ts`/`.mts` specifiers
      // that only resolve inside the monorepo build; the vendored copy must use
      // extensionless relative imports so TypeScript resolves the .d.ts files.
      const text = await readFile(from, 'utf8')
      const rewritten = text
        .replace(/(\bfrom\s+['"])(\.{1,2}\/[^'"]+)\.(?:ts|mts)(['"])/gu, '$1$2$3')
        .replace(/(\bimport\(\s*['"])(\.{1,2}\/[^'"]+)\.(?:ts|mts)(['"]\s*\))/gu, '$1$2$3')
      await writeFile(to, rewritten)
    }
  }
}

/** Read one installed package's manifest. */
async function installedPackage(packageName) {
  const root = join(WORK_DIR, 'node_modules', ...packageName.split('/'))
  const manifest = join(root, 'package.json')
  if (!existsSync(manifest)) throw new Error(`generator: ${packageName} is not installed in ${WORK_DIR}; check npm install output`)
  return { root, manifest: JSON.parse(await readFile(manifest, 'utf8')) }
}

/** Pick the declaration entry from a package.json exports/types value. */
function declarationEntry(value) {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = declarationEntry(item)
      if (found !== undefined) return found
    }
    return undefined
  }
  if (value !== null && typeof value === 'object') {
    for (const key of ['types', 'typings', 'default', 'import', 'require']) {
      if (key in value) {
        const found = declarationEntry(value[key])
        if (found !== undefined) return found
      }
    }
  }
  return undefined
}

/** Find the declaration entry of an installed package. */
async function typesEntry(packageName, subpath = '') {
  const { root, manifest } = await installedPackage(packageName)
  const exportsField = manifest.exports
  const exportKey = subpath === '' ? '.' : `./${subpath}`
  let entry = exportsField === undefined ? undefined : declarationEntry(exportsField[exportKey])
  if (entry === undefined && subpath === '') entry = manifest.types ?? manifest.typings
  if (entry === undefined && subpath !== '') entry = `${subpath}.d.ts`
  if (entry === undefined) entry = 'index.d.ts'
  return { root, entry }
}

/** Convert a path to a relative posix specifier without a file extension. */
function specifier(fromFile, toFile) {
  const rel = relative(dirname(fromFile), toFile).split(sep).join('/')
  return rel.replace(/\.d\.m?ts$/u, '').replace(/\.d\.ts$/u, '')
}

/** Check whether the current generated tree matches the config. */
async function upToDate(config) {
  if (FORCE || !existsSync(MANIFEST)) return false
  try {
    const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'))
    if (manifest.generatorVersion !== GENERATOR_VERSION) return false
    if (manifest.configHash !== sha256(JSON.stringify(config))) return false
    for (const entry of config.packages) {
      for (const file of entry.files) {
        if (!existsSync(join(TYPES_DIR, entry.package, file.split('/').at(-1)))) return false
      }
    }
    return existsSync(join(TYPES_DIR, 'node_modules'))
  } catch {
    return false
  }
}

/** Install the configured packages into the throwaway project. */
async function install() {
  await mkdir(WORK_DIR, { recursive: true })
  const manifest = {
    name: 'dsh-types-work',
    private: true,
    dependencies: Object.fromEntries(await readConfig().then(config => config.packages.map(entry => [entry.package, entry.version]))),
  }
  await writeFile(join(WORK_DIR, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const result = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', [
    'install', '--ignore-scripts', '--no-audit', '--no-fund', '--package-lock=false',
  ], {
    cwd: WORK_DIR,
    stdio: 'inherit',
    env: { ...process.env, npm_config_cache: NPM_CACHE },
  })
  if (result.status !== 0) throw new Error(`generator: npm install failed in ${WORK_DIR}`)
}

/** Collect every installed package's version, for versions.json. */
async function resolvedVersions() {
  const versions = {}
  async function walk(directory) {
    if (!existsSync(directory)) return
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.name === '.bin') continue
      const path = join(directory, entry.name)
      if (entry.isDirectory()) {
        const manifest = join(path, 'package.json')
        if (existsSync(manifest)) {
          const pkg = JSON.parse(await readFile(manifest, 'utf8'))
          if (typeof pkg.name === 'string' && typeof pkg.version === 'string') versions[pkg.name] ??= pkg.version
        }
        await walk(path)
      }
    }
  }
  await walk(join(WORK_DIR, 'node_modules'))
  return versions
}

/** Build the staging tree. */
async function generate(config) {
  await rm(STAGING, { recursive: true, force: true })
  await mkdir(STAGING, { recursive: true })
  await copyDeclarationClosure(join(WORK_DIR, 'node_modules'), join(STAGING, 'node_modules'))

  const packages = []
  for (const entry of config.packages) {
    const configured = []
    const seenBasenames = new Set()
    for (const file of entry.files) {
      const source = join(WORK_DIR, 'node_modules', ...entry.package.split('/'), ...file.split('/'))
      if (!existsSync(source)) throw new Error(`generator: ${entry.package} does not ship ${file}`)
      const basename = file.split('/').at(-1)
      if (seenBasenames.has(basename)) throw new Error(`generator: ${entry.package}: duplicate output name ${basename}`)
      seenBasenames.add(basename)
      const vendored = join(STAGING, entry.package, basename)
      await mkdir(dirname(vendored), { recursive: true })
      const content = await readFile(source, 'utf8')
      if (/\bfrom\s+['"]\.\.?\//u.test(content)) {
        // A file with relative imports cannot be copied in isolation; point it
        // at the same declaration inside the vendored node_modules closure.
        const original = join(STAGING, 'node_modules', ...entry.package.split('/'), ...file.split('/'))
        await writeFile(vendored, `/** Generated facade for ${entry.package}/${file}. */\nexport type * from '${specifier(vendored, original)}'\n`)
      } else {
        await cp(source, vendored)
      }
      configured.push({ source: file, vendored: `${entry.package}/${basename}`, sha256: sha256(await readFile(vendored)) })
    }
    const manifest = JSON.parse(await readFile(join(WORK_DIR, 'node_modules', ...entry.package.split('/'), 'package.json'), 'utf8'))
    packages.push({ package: entry.package, requestedVersion: entry.version, resolvedVersion: manifest.version, files: configured })
  }

  // The facade re-exports the configured declarations plus the shared Remote
  // result type from the official protocol package, so source files import
  // generated types instead of hand-written shims.
  const typert = await typesEntry('@deepseek-ai/dsh-typert-protocol')
  const stagedTypert = join(STAGING, 'node_modules', ...'@deepseek-ai/dsh-typert-protocol'.split('/'), typert.entry)
  const facade = [
    '/** Generated by scripts/gen-types.mjs — do not edit. */',
    ...config.packages.flatMap(entry => entry.files.map(file =>
      `export type * from './${entry.package.split('/').join('/')}/${file.split('/').at(-1).replace(/\.d\.ts$/u, '')}'`)),
    `export type { RemoteResult, TypertRemoteNamespaceMap } from './${specifier(join(STAGING, 'index.d.ts'), stagedTypert)}'`,
    '',
  ].join('\n')
  await writeFile(join(STAGING, 'index.d.ts'), facade)

  await writeFile(join(STAGING, 'versions.json'), `${JSON.stringify({
    generatorVersion: GENERATOR_VERSION,
    configHash: sha256(JSON.stringify(config)),
    packages,
    resolved: await resolvedVersions(),
  }, null, 2)}\n`)
}

/** Compare two generated trees by relative path and content hash. */
async function treeDiff(left, right) {
  async function files(root, prefix = '') {
    const found = new Map()
    for (const entry of await readdir(root, { withFileTypes: true })) {
      const path = join(root, entry.name)
      const name = prefix === '' ? entry.name : `${prefix}/${entry.name}`
      if (entry.isDirectory()) for (const [key, value] of await files(path, name)) found.set(key, value)
      else if (entry.isFile()) found.set(name, sha256(await readFile(path)))
    }
    return found
  }
  const a = await files(left)
  const b = await files(right)
  const differences = []
  for (const [name, hash] of a) if (b.get(name) !== hash) differences.push(name)
  for (const name of b.keys()) if (!a.has(name)) differences.push(name)
  return differences
}

try {
  const config = await readConfig()
  if (CHECK) {
  await install()
  await generate(config)
  if (!existsSync(TYPES_DIR)) {
    console.error('gen-types --check: types/ does not exist; run pnpm run gen:types')
    process.exit(1)
  }
  const differences = await treeDiff(STAGING, TYPES_DIR)
  if (differences.length > 0) {
    console.error(`gen-types --check: ${differences.length} file(s) differ from the committed config:`)
    for (const name of differences.slice(0, 20)) console.error(`- ${name}`)
    process.exit(1)
  }
  console.log('gen-types --check: types/ is up to date')
  process.exit(0)
}
if (await upToDate(config)) {
  console.log('gen-types: types/ is up to date')
  process.exit(0)
}
await install()
await generate(config)
await rm(TYPES_DIR, { recursive: true, force: true })
await rename(STAGING, TYPES_DIR)
console.log('gen-types: generated types/')
} catch (error) {
  console.error(`gen-types: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(2)
}
