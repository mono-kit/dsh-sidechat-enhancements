/** Core generation logic for @monozx/dsh-typegen. */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import type { CliOptions } from './args.js'
import { readConfig, type TypesConfig } from './config.js'
import { copyDeclarationClosure, declarationEntry, specifier } from './declarations.js'

/** Layout of the package being generated. */
export interface GeneratorLayout {
  readonly packageRoot: string
  readonly configFile: string
  readonly typesDir: string
  readonly cacheDir: string
  readonly workDir: string
  readonly npmCache: string
  readonly stagingDir: string
  readonly manifestFile: string
  readonly lockFile: string
}

/** Layout marker matching the previous generator; unchanged so existing manifests stay valid. */
const GENERATOR_VERSION = 5

/** npm flags shared by locked installs and explicit lock refreshes. */
const NPM_INSTALL_FLAGS = ['--ignore-scripts', '--no-audit', '--no-fund'] as const

/**
 * Derive all output/cache paths from a package directory.
 * @param packageDir - package directory, relative to cwd or absolute.
 * @param cwd - base for relative packageDir.
 * @returns absolute layout paths.
 */
export function layoutFor(packageDir: string, cwd = process.cwd()): GeneratorLayout {
  const packageRoot = resolve(cwd, packageDir)
  const cacheDir = join(packageRoot, '.cache')
  return {
    packageRoot,
    configFile: join(packageRoot, 'types.config.json'),
    typesDir: join(packageRoot, 'types'),
    cacheDir,
    workDir: join(cacheDir, 'types-work'),
    npmCache: join(cacheDir, 'npm'),
    stagingDir: join(cacheDir, 'types-staging'),
    manifestFile: join(packageRoot, 'types', 'versions.json'),
    lockFile: join(packageRoot, 'types.lock.json'),
  }
}

/** Hash arbitrary text with SHA-256. */
function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

/** Hash one file when present. */
async function fileHash(path: string): Promise<string | undefined> {
  try {
    return sha256(await readFile(path, 'utf8'))
  } catch {
    return undefined
  }
}

/** Whether types/ is already current for this config and force flag. */
async function upToDate(layout: GeneratorLayout, config: TypesConfig, force: boolean): Promise<boolean> {
  if (force || !existsSync(layout.manifestFile)) return false
  const lockHash = await fileHash(layout.lockFile)
  if (lockHash === undefined) return false
  try {
    const manifest = JSON.parse(await readFile(layout.manifestFile, 'utf8')) as {
      generatorVersion?: unknown
      configHash?: unknown
      lockHash?: unknown
    }
    if (manifest.generatorVersion !== GENERATOR_VERSION) return false
    if (manifest.configHash !== sha256(JSON.stringify(config))) return false
    if (manifest.lockHash !== lockHash) return false
    for (const entry of config.packages) {
      for (const file of entry.files) {
        const basename = file.split('/').at(-1)
        if (basename === undefined || !existsSync(join(layout.typesDir, entry.package, basename))) return false
      }
    }
    return existsSync(join(layout.typesDir, 'node_modules'))
  } catch {
    return false
  }
}

/**
 * Install the configured official packages into the throwaway npm project.
 * Normal runs reproduce the committed types.lock.json through npm ci; an
 * explicit --update-lock resolves from the registry and becomes the new lock.
 */
async function install(layout: GeneratorLayout, config: TypesConfig, updateLock = false): Promise<void> {
  await mkdir(layout.workDir, { recursive: true })
  const manifest = {
    name: 'dsh-types-work',
    private: true,
    dependencies: Object.fromEntries(config.packages.map(entry => [entry.package, entry.version])),
  }
  await writeFile(join(layout.workDir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const options = {
    cwd: layout.workDir,
    stdio: 'inherit' as const,
    env: { ...process.env, npm_config_cache: layout.npmCache },
  }
  if (updateLock) {
    await rm(join(layout.workDir, 'node_modules'), { recursive: true, force: true })
    await rm(join(layout.workDir, 'package-lock.json'), { force: true })
    const result = spawnSync(npm, ['install', ...NPM_INSTALL_FLAGS], options)
    if (result.status !== 0) throw new Error(`generator: npm install --update-lock failed in ${layout.workDir}`)
    const lock = await readFile(join(layout.workDir, 'package-lock.json'), 'utf8')
    JSON.parse(lock)
    await writeFile(layout.lockFile, lock)
    return
  }
  if (!existsSync(layout.lockFile)) {
    throw new Error(`generator: ${layout.lockFile} is missing; run dsh-typegen --package <dir> --update-lock`)
  }
  await cp(layout.lockFile, join(layout.workDir, 'package-lock.json'), { force: true })
  const result = spawnSync(npm, ['ci', ...NPM_INSTALL_FLAGS], options)
  if (result.status !== 0) {
    throw new Error(`generator: npm ci failed in ${layout.workDir}; types.lock.json may not match types.config.json or the registry is unavailable. Run dsh-typegen --package <dir> --update-lock to refresh the lockfile after an intentional pin change.`)
  }
}

/** Read one installed package's manifest. */
async function installedPackage(layout: GeneratorLayout, packageName: string): Promise<{ root: string; manifest: Record<string, unknown> }> {
  const root = join(layout.workDir, 'node_modules', ...packageName.split('/'))
  const manifestFile = join(root, 'package.json')
  if (!existsSync(manifestFile)) throw new Error(`generator: ${packageName} is not installed in ${layout.workDir}; check npm install output`)
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8')) as unknown
  if (manifest === null || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error(`generator: ${packageName} has an invalid package.json`)
  }
  return { root, manifest: manifest as Record<string, unknown> }
}

/** Find the declaration entry of an installed package. */
async function typesEntry(layout: GeneratorLayout, packageName: string, subpath = ''): Promise<{ root: string; entry: string }> {
  const { root, manifest } = await installedPackage(layout, packageName)
  const exportsField = manifest.exports
  const exportKey = subpath === '' ? '.' : `./${subpath}`
  const exportValue = exportsField !== null && typeof exportsField === 'object'
    ? (exportsField as Record<string, unknown>)[exportKey]
    : undefined
  let entry = declarationEntry(exportValue)
  if (entry === undefined && subpath === '') {
    if (typeof manifest.types === 'string') entry = manifest.types
    else if (typeof manifest.typings === 'string') entry = manifest.typings
  }
  if (entry === undefined && subpath !== '') entry = `${subpath}.d.ts`
  if (entry === undefined) entry = 'index.d.ts'
  return { root, entry }
}

/** Collect every installed package's resolved version, for versions.json. */
async function resolvedVersions(layout: GeneratorLayout): Promise<Record<string, string>> {
  const versions: Record<string, string> = {}
  async function walk(directory: string): Promise<void> {
    if (!existsSync(directory)) return
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.name === '.bin') continue
      const path = join(directory, entry.name)
      if (!entry.isDirectory()) continue
      const manifestFile = join(path, 'package.json')
      if (existsSync(manifestFile)) {
        const pkg = JSON.parse(await readFile(manifestFile, 'utf8')) as { name?: unknown; version?: unknown }
        if (typeof pkg.name === 'string' && typeof pkg.version === 'string') versions[pkg.name] ??= pkg.version
      }
      await walk(path)
    }
  }
  await walk(join(layout.workDir, 'node_modules'))
  return versions
}

/** Build the staging tree for this config. */
async function generate(layout: GeneratorLayout, config: TypesConfig): Promise<void> {
  const lockHash = await fileHash(layout.lockFile)
  if (lockHash === undefined) {
    throw new Error(`generator: ${layout.lockFile} is missing; run dsh-typegen --package <dir> --update-lock`)
  }
  await rm(layout.stagingDir, { recursive: true, force: true })
  await mkdir(layout.stagingDir, { recursive: true })
  await copyDeclarationClosure(join(layout.workDir, 'node_modules'), join(layout.stagingDir, 'node_modules'))

  const packages: Array<{
    package: string
    requestedVersion: string
    resolvedVersion: unknown
    files: Array<{ source: string; vendored: string; sha256: string }>
  }> = []
  for (const entry of config.packages) {
    const configured: Array<{ source: string; vendored: string; sha256: string }> = []
    const seenBasenames = new Set<string>()
    for (const file of entry.files) {
      const source = join(layout.workDir, 'node_modules', ...entry.package.split('/'), ...file.split('/'))
      if (!existsSync(source)) throw new Error(`generator: ${entry.package} does not ship ${file}`)
      const basename = file.split('/').at(-1)
      if (basename === undefined) throw new Error(`generator: ${entry.package}: invalid file ${file}`)
      if (seenBasenames.has(basename)) throw new Error(`generator: ${entry.package}: duplicate output name ${basename}`)
      seenBasenames.add(basename)
      const vendored = join(layout.stagingDir, entry.package, basename)
      await mkdir(dirname(vendored), { recursive: true })
      const content = await readFile(source, 'utf8')
      if (/\bfrom\s+['"]\.\.?\//u.test(content)) {
        // A file with relative imports cannot be copied in isolation; point it
        // at the same declaration inside the vendored node_modules closure.
        const original = join(layout.stagingDir, 'node_modules', ...entry.package.split('/'), ...file.split('/'))
        await writeFile(vendored, `/** Generated facade for ${entry.package}/${file}. */\nexport type * from '${specifier(vendored, original)}'\n`)
      } else {
        await cp(source, vendored)
      }
      configured.push({ source: file, vendored: `${entry.package}/${basename}`, sha256: sha256(await readFile(vendored, 'utf8')) })
    }
    const { manifest } = await installedPackage(layout, entry.package)
    packages.push({
      package: entry.package,
      requestedVersion: entry.version,
      resolvedVersion: manifest.version,
      files: configured,
    })
  }

  // The facade re-exports the configured declarations plus the shared Remote
  // result type from the official protocol package, so source files import
  // generated types instead of hand-written shims.
  const typert = await typesEntry(layout, '@deepseek-ai/dsh-typert-protocol')
  const stagedTypert = join(layout.stagingDir, 'node_modules', ...'@deepseek-ai/dsh-typert-protocol'.split('/'), typert.entry)
  const facade = [
    '/** Generated by @monozx/dsh-typegen — do not edit. */',
    ...config.packages.flatMap(entry => entry.files.map((file) => {
      const basename = file.split('/').at(-1) as string
      return `export type * from './${entry.package.split('/').join('/')}/${basename.replace(/\.d\.ts$/u, '')}'`
    })),
    `export type { RemoteResult, TypertRemoteNamespaceMap } from './${specifier(join(layout.stagingDir, 'index.d.ts'), stagedTypert)}'`,
    '',
  ].join('\n')
  await writeFile(join(layout.stagingDir, 'index.d.ts'), facade)

  await writeFile(join(layout.stagingDir, 'versions.json'), `${JSON.stringify({
    generatorVersion: GENERATOR_VERSION,
    configHash: sha256(JSON.stringify(config)),
    lockHash,
    packages,
    resolved: await resolvedVersions(layout),
  }, null, 2)}\n`)
}

/**
 * Compare two generated trees by relative path and content hash.
 * @param left - first directory.
 * @param right - second directory.
 * @returns paths whose presence or content differs.
 */
export async function treeDiff(left: string, right: string): Promise<string[]> {
  async function files(root: string, prefix = ''): Promise<Map<string, string>> {
    const found = new Map<string, string>()
    for (const entry of await readdir(root, { withFileTypes: true })) {
      const path = join(root, entry.name)
      const name = prefix === '' ? entry.name : `${prefix}/${entry.name}`
      if (entry.isDirectory()) {
        for (const [key, value] of await files(path, name)) found.set(key, value)
      } else if (entry.isFile()) {
        found.set(name, sha256(await readFile(path, 'utf8')))
      }
    }
    return found
  }
  const a = await files(left)
  const b = await files(right)
  const differences: string[] = []
  for (const [name, hash] of a) if (b.get(name) !== hash) differences.push(name)
  for (const name of b.keys()) if (!a.has(name)) differences.push(name)
  return differences
}

/**
 * Run the generator for one package.
 * @param options - parsed CLI options; `packageDir` is resolved against cwd.
 * @param config - already-read config (tests may pass one). When absent the file is read by the caller? No: see index.ts.
 * @returns process exit code: 0 success, 1 check mismatch.
 * @throws {Error} for setup/install errors (the CLI maps these to exit code 2).
 */
export async function runGenerator(options: CliOptions, config?: TypesConfig): Promise<number> {
  const layout = layoutFor(options.packageDir)
  const activeConfig = config ?? await readConfig(layout.configFile)
  if (options.check && options.updateLock) throw new Error('--check cannot be combined with --update-lock')
  if (options.updateLock) {
    await install(layout, activeConfig, true)
    await generate(layout, activeConfig)
    await rm(layout.typesDir, { recursive: true, force: true })
    await rename(layout.stagingDir, layout.typesDir)
    console.log('gen-types: refreshed types.lock.json and generated types/')
    return 0
  }
  if (options.check) {
    await install(layout, activeConfig)
    await generate(layout, activeConfig)
    if (!existsSync(layout.typesDir)) {
      console.error('gen-types --check: types/ does not exist; run dsh-typegen --package .')
      return 1
    }
    const differences = await treeDiff(layout.stagingDir, layout.typesDir)
    if (differences.length > 0) {
      console.error(`gen-types --check: ${differences.length} file(s) differ from the committed config:`)
      for (const name of differences.slice(0, 20)) console.error(`- ${name}`)
      return 1
    }
    console.log('gen-types --check: types/ is up to date')
    return 0
  }
  if (await upToDate(layout, activeConfig, options.force)) {
    console.log('gen-types: types/ is up to date')
    return 0
  }
  await install(layout, activeConfig)
  await generate(layout, activeConfig)
  await rm(layout.typesDir, { recursive: true, force: true })
  await rename(layout.stagingDir, layout.typesDir)
  console.log('gen-types: generated types/')
  return 0
}
