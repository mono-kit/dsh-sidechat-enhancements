/** Discover publishable workspace packages and the tags that identify their releases. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { discoverWorkspacePackages } from './upstream-ledger-layout.mjs'

const RELEASE_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u

/** Strip an npm scope, leaving the package basename used in release tags. */
export function packageShortName(name) {
  return name.startsWith('@') ? name.slice(name.indexOf('/') + 1) : name
}

/**
 * Publishable workspace packages in dependency order.
 * @param root - repository root.
 * @returns [{ directory, absoluteDir, manifestPath, manifest, name, shortName, version }]
 */
export function discoverReleasePackages(root) {
  const packages = []
  for (const discovered of discoverWorkspacePackages(root)) {
    const manifest = JSON.parse(readFileSync(discovered.manifestPath, 'utf8'))
    if (manifest.private === true) continue
    if (manifest.publishConfig?.access !== 'public') continue
    if (typeof manifest.name !== 'string' || typeof manifest.version !== 'string') {
      throw new Error(`${discovered.key}/package.json must declare name and version`)
    }
    packages.push({
      directory: discovered.key,
      absoluteDir: discovered.dir,
      manifestPath: discovered.manifestPath,
      manifest,
      name: manifest.name,
      shortName: packageShortName(manifest.name),
      version: manifest.version,
    })
  }
  const seen = new Map()
  for (const packageInfo of packages) {
    if (seen.has(packageInfo.shortName)) {
      throw new Error(`duplicate package short name ${packageInfo.shortName}: ${seen.get(packageInfo.shortName)} and ${packageInfo.directory}`)
    }
    seen.set(packageInfo.shortName, packageInfo.directory)
  }
  return sortByDependencies(packages)
}

/** Dependency-first order across the releaseable packages. */
export function sortByDependencies(packages) {
  const remaining = new Map(packages.map(packageInfo => [packageInfo.name, packageInfo]))
  const ordered = []
  while (remaining.size > 0) {
    const ready = [...remaining.values()]
      .filter((packageInfo) => {
        const dependencies = [
          ...Object.keys(packageInfo.manifest.dependencies ?? {}),
          ...Object.keys(packageInfo.manifest.optionalDependencies ?? {}),
          ...Object.keys(packageInfo.manifest.peerDependencies ?? {}),
        ]
        return !dependencies.some(dependency => remaining.has(dependency))
      })
      .sort((left, right) => left.directory.localeCompare(right.directory))
    if (ready.length === 0) {
      throw new Error(`workspace dependency cycle among: ${[...remaining.keys()].sort().join(', ')}`)
    }
    const next = ready[0]
    ordered.push(next)
    remaining.delete(next.name)
  }
  return ordered
}

/**
 * Resolve a release by full package name, short name, or workspace directory.
 * @param packages - output of discoverReleasePackages.
 * @param selector - package name or directory.
 */
export function findReleasePackage(packages, selector) {
  const matches = packages.filter(packageInfo =>
    packageInfo.name === selector
    || packageInfo.shortName === selector
    || packageInfo.directory === selector)
  if (matches.length === 0) {
    throw new Error(`unknown release package "${selector}"; choose one of: ${packages.map(packageInfo => packageInfo.shortName).join(', ')}`)
  }
  if (matches.length > 1) throw new Error(`ambiguous release package "${selector}"`)
  return matches[0]
}

/** Release tag for one package version, such as dsh-compat@0.1.1. */
export function releaseTagName(nameOrShortName, version) {
  return `${packageShortName(nameOrShortName)}@${version}`
}

/**
 * Resolve one package tag and require it to match the checked-out manifest.
 * @param tag - package release tag from git or GitHub Actions.
 * @param packages - output of discoverReleasePackages.
 */
export function parseReleaseTag(tag, packages) {
  const separator = tag.lastIndexOf('@')
  if (separator <= 0) throw new Error(`not a package release tag: ${tag}`)
  const shortName = tag.slice(0, separator)
  const version = tag.slice(separator + 1)
  if (!RELEASE_VERSION.test(version)) throw new Error(`tag ${tag} does not name a semantic version`)
  const packageInfo = packages.find(candidate => candidate.shortName === shortName)
  if (packageInfo === undefined) throw new Error(`tag ${tag} names no releaseable package`)
  if (packageInfo.version !== version) {
    throw new Error(`tag ${tag} does not match ${packageInfo.directory}/package.json version ${packageInfo.version}`)
  }
  return { packageInfo, version }
}
