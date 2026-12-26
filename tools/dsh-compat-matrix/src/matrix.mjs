/** Resolve package-owned DSH support policies into concrete client test targets. */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  compareVersions, isDshVersionSupported, isValidVersion,
} from '../../../libs/dsh-release-check/lib/semver.js'

const DSH_PACKAGE = '@deepseek-ai/dsh'

function versionList(raw) {
  return Object.keys(raw?.versions ?? {}).filter(isValidVersion)
}

/**
 * Discover runnable DSH plugin packages: those with a support.json policy.
 * @param root repository root.
 * @returns package metadata sorted by name.
 */
export function discoverRuntimePackages(root) {
  const packagesDir = join(root, 'packages')
  return readdirSync(packagesDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => join(packagesDir, entry.name))
    .filter(dir => existsSync(join(dir, 'package.json')) && existsSync(join(dir, 'support.json')))
    .map(dir => {
      const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
      const support = JSON.parse(readFileSync(join(dir, 'support.json'), 'utf8'))
      return { name: manifest.name, version: manifest.version, dir, support }
    })
    .sort((left, right) => left.name.localeCompare(right.name))
}

/**
 * Select concrete DSH versions for one package.
 * @param options.support support.json contents.
 * @param options.versions all published DSH versions.
 * @param options.profile `pr` keeps baseline and newest supported; `full` keeps every supported version.
 * @param options.explicit explicitly requested DSH versions, if any.
 * @returns sorted unique semver target strings.
 */
export function resolveTargets({ support, versions, profile = 'pr', explicit = [] }) {
  if (explicit.length > 0) {
    for (const version of explicit) {
      if (!isValidVersion(version)) throw new Error(`invalid explicit DSH version: ${version}`)
    }
    return [...new Set(explicit)].sort(compareVersions)
  }
  const range = support?.dsh?.supportedRange
  const baseline = support?.dsh?.baseline
  if (typeof range !== 'string' || range.trim() === '') throw new Error('support.json requires dsh.supportedRange')
  if (typeof baseline !== 'string' || !isValidVersion(baseline)) throw new Error('support.json requires a valid dsh.baseline')
  const supported = [...new Set(versions)].filter(version => isDshVersionSupported(version, range)).sort(compareVersions)
  if (profile === 'full') {
    if (supported.length === 0) throw new Error(`no published DSH version satisfies ${range}`)
    return supported
  }
  if (profile !== 'pr') throw new Error(`unknown matrix profile: ${profile}`)
  const latest = supported.at(-1)
  const targets = [baseline, ...(latest === undefined ? [] : [latest])]
  if (supported.length === 0) throw new Error(`no published DSH version satisfies ${range}`)
  return [...new Set(targets)].sort(compareVersions)
}

/**
 * Pick the official companion plugin version for one DSH target.
 * Prefer an exact same-version release, then the newest eligible release not
 * newer than the DSH target. This avoids pairing a 0.4 plugin with a 0.3 host.
 * @param options.availableVersions plugin versions from npm.
 * @param options.minimumVersion minimumVersion from support.json requiredPlugins.
 * @param options.dshVersion target DSH version.
 * @returns the selected plugin version.
 */
export function pickPluginVersion({ availableVersions, minimumVersion, dshVersion }) {
  if (!isValidVersion(minimumVersion)) throw new Error(`invalid minimum plugin version: ${minimumVersion}`)
  const candidates = [...new Set(availableVersions)]
    .filter(isValidVersion)
    .filter(version => compareVersions(version, minimumVersion) >= 0)
    .filter(version => compareVersions(version, dshVersion) <= 0)
    .sort(compareVersions)
  if (candidates.length === 0) {
    throw new Error(`no plugin version satisfies >=${minimumVersion} and <=${dshVersion}`)
  }
  if (candidates.includes(dshVersion)) return dshVersion
  return candidates.at(-1)
}

/** Fetch published versions for one npm package using the public registry. */
export async function fetchPublishedVersions(packageName, fetchImpl = fetch) {
  const encoded = packageName.startsWith('@')
    ? `@${encodeURIComponent(packageName.slice(1))}`
    : encodeURIComponent(packageName)
  const response = await fetchImpl(`https://registry.npmjs.org/${encoded}`)
  if (!response.ok) throw new Error(`npm registry returned ${response.status} for ${packageName}`)
  return versionList(await response.json())
}

/** Build the full target plan for a runtime package, including companion plugins. */
export async function resolvePackagePlan({ packageInfo, versions, profile, explicit = [], fetchImpl = fetch }) {
  const dshTargets = resolveTargets({
    support: packageInfo.support,
    versions,
    profile,
    explicit,
  })
  const requiredPlugins = []
  for (const [name, requirement] of Object.entries(packageInfo.support.requiredPlugins ?? {})) {
    const pluginVersions = await fetchPublishedVersions(name, fetchImpl)
    for (const dshVersion of dshTargets) {
      requiredPlugins.push({
        name,
        minimumVersion: requirement.minimumVersion,
        version: pickPluginVersion({
          availableVersions: pluginVersions,
          minimumVersion: requirement.minimumVersion,
          dshVersion,
        }),
        dshVersion,
      })
    }
  }
  return {
    packageInfo,
    targets: dshTargets.map(dshVersion => ({
      dshVersion,
      requiredPlugins: requiredPlugins
        .filter(plugin => plugin.dshVersion === dshVersion)
        .map(({ name, version, minimumVersion }) => ({ name, version, minimumVersion })),
    })),
  }
}

export { DSH_PACKAGE }
