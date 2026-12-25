/**
 * Shared discovery and version-pin helpers for package-owned upstream ledgers.
 *
 * Ledger data lives with the workspace package whose implementation needs the
 * recorded workaround or feature gap: `<package>/upstream-ledger/*.yaml`.
 * The repository root only keeps the shared template, documentation and tools.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'

/** Directory name holding ledger entries inside each workspace package. */
export const LEDGER_DIRNAME = 'upstream-ledger'

/** Workspace groups allowed to own package-local ledgers. */
export const WORKSPACE_GROUPS = Object.freeze(['packages', 'libs', 'tools'])

/** Optional exact-version pin file for packages without generated types. */
export const PIN_FILE = 'upstream-pins.json'

/** Convert a platform path to the POSIX form used in reports and JSON. */
export function toPosix(path) {
  return path.split(sep).join('/')
}

/** Recursively list files under a path. */
export function filesUnder(path) {
  if (!existsSync(path)) return []
  if (statSync(path).isDirectory()) {
    return readdirSync(path).flatMap(name => filesUnder(join(path, name)))
  }
  return [path]
}

/**
 * Find workspace packages that carry a package.json.
 * @param {string} root - repository root.
 * @returns {Array<{ key: string, dir: string, manifestPath: string }>}
 */
export function discoverWorkspacePackages(root) {
  const packages = []
  for (const group of WORKSPACE_GROUPS) {
    const groupDir = join(root, group)
    if (!existsSync(groupDir)) continue
    for (const dirent of readdirSync(groupDir, { withFileTypes: true })) {
      if (!dirent.isDirectory()) continue
      const dir = join(groupDir, dirent.name)
      const manifestPath = join(dir, 'package.json')
      if (!existsSync(manifestPath)) continue
      packages.push({ key: `${group}/${dirent.name}`, dir, manifestPath })
    }
  }
  return packages.sort((left, right) => left.key.localeCompare(right.key))
}

/**
 * Discover every package-owned ledger entry. Files whose names start with an
 * underscore are templates or notes and are skipped.
 * @param {string} root - repository root.
 */
export function discoverLedgerEntries(root) {
  const entries = []
  for (const pkg of discoverWorkspacePackages(root)) {
    const ledgerDir = join(pkg.dir, LEDGER_DIRNAME)
    if (!existsSync(ledgerDir) || !statSync(ledgerDir).isDirectory()) continue
    for (const absolute of filesUnder(ledgerDir).sort()) {
      if (!absolute.endsWith('.yaml') || basename(absolute).startsWith('_')) continue
      entries.push({
        ...pkg,
        ledgerDir,
        absolute,
        ledgerRelative: toPosix(relative(ledgerDir, absolute)),
        relative: toPosix(relative(root, absolute)),
      })
    }
  }
  return entries.sort((left, right) => left.relative.localeCompare(right.relative))
}

/**
 * Find ledger entries still placed in the retired repository-root layout.
 * @param {string} root - repository root.
 */
export function findLegacyLedgerEntries(root) {
  const legacyDir = join(root, LEDGER_DIRNAME)
  return filesUnder(legacyDir)
    .filter(path => path.endsWith('.yaml') && !basename(path).startsWith('_'))
    .map(path => toPosix(relative(root, path)))
    .sort()
}

/**
 * Read the version pins owned by one package.
 *
 * `types.config.json` is the generated-types pin source used by DSH plugin
 * packages. A package without generated types can declare exact upstream
 * versions in an optional flat `upstream-pins.json` object. Values from the
 * explicit pin file override generated-type entries for the same target.
 * @param {string} packageDir - absolute package directory.
 * @returns {Map<string, string>} upstream package name → exact version.
 */
export function readPinnedVersions(packageDir) {
  const pins = new Map()
  const typesConfigPath = join(packageDir, 'types.config.json')
  if (existsSync(typesConfigPath)) {
    const parsed = readJson(typesConfigPath)
    if (Array.isArray(parsed?.packages)) {
      for (const entry of parsed.packages) {
        if (typeof entry?.package === 'string' && typeof entry.version === 'string') {
          pins.set(entry.package, entry.version)
        }
      }
    }
  }
  const explicitPinsPath = join(packageDir, PIN_FILE)
  if (existsSync(explicitPinsPath)) {
    const parsed = readJson(explicitPinsPath)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`${explicitPinsPath} must be a flat JSON object mapping package names to exact versions`)
    }
    for (const [name, version] of Object.entries(parsed)) {
      if (typeof version !== 'string' || version.trim() === '') {
        throw new Error(`${explicitPinsPath}: ${name} must map to a non-empty version string`)
      }
      pins.set(name, version)
    }
  }
  return pins
}

/** Parse a JSON file with a path-bearing error message. */
function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** Human-readable list of the pin sources checked for a package. */
export function pinSourcesFor(packageKey) {
  return `${packageKey}/types.config.json or ${packageKey}/${PIN_FILE}`
}
