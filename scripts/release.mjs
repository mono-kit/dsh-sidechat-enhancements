#!/usr/bin/env node
/**
 * Prepare and push one release for any publishable workspace package:
 * resolve the next version, update its manifest, generate its changelog from
 * Conventional Commits, run release checks and build, commit, tag, and push
 * main + the package tag atomically. The tag triggers the npm release workflow.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  changelogPreamble,
  formatChangelogSection,
  repositoryWebUrl,
  upsertReleaseSection,
} from './release-changelog.mjs'
import {
  discoverReleasePackages,
  findReleasePackage,
  releaseTagName,
} from './release-packages.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const LEGACY_TAG_FALLBACK = new Set(['dsh-sidechat-enhancements'])
const CHECK_COMMANDS = [
  ['run', 'check:compat'],
  ['run', 'typecheck'],
  ['run', 'check:upstream'],
  ['run', 'test:ledger'],
  ['run', 'test:release'],
  ['test'],
  ['run', 'build'],
  ['run', 'check:api'],
]

export function parseSemver(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u.exec(String(version).trim())
  if (match === null) return undefined
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] === undefined ? [] : match[4].split('.'),
  }
}

export function compareSemver(left, right) {
  for (const key of ['major', 'minor', 'patch']) {
    if (left[key] !== right[key]) return left[key] - right[key]
  }
  if (left.prerelease.length === 0 && right.prerelease.length === 0) return 0
  if (left.prerelease.length === 0) return 1
  if (right.prerelease.length === 0) return -1
  const length = Math.max(left.prerelease.length, right.prerelease.length)
  for (let index = 0; index < length; index += 1) {
    const a = left.prerelease[index]
    const b = right.prerelease[index]
    if (a === undefined) return -1
    if (b === undefined) return 1
    if (a === b) continue
    const aNumeric = /^\d+$/u.test(a)
    const bNumeric = /^\d+$/u.test(b)
    if (aNumeric && bNumeric) return Number(a) - Number(b)
    if (aNumeric) return -1
    if (bNumeric) return 1
    return a < b ? -1 : 1
  }
  return 0
}

export function bumpVersion(version, kind) {
  const parts = parseSemver(version)
  if (parts === undefined) throw new Error(`invalid semantic version: ${version}`)
  if (parts.prerelease.length > 0) {
    throw new Error(`keyword version increments require a stable base; pass an exact version after ${version}`)
  }
  if (kind === 'patch') return `${parts.major}.${parts.minor}.${parts.patch + 1}`
  if (kind === 'minor') return `${parts.major}.${parts.minor + 1}.0`
  if (kind === 'major') return `${parts.major + 1}.0.0`
  throw new Error(`unknown version increment: ${kind}`)
}

/**
 * Resolve the target version from the package's last release tag (if any).
 * Keyword bumps start at the last released version, so an already-prepared
 * manifest equal to that target is reused. Without any tag, the manifest
 * version is the baseline (and an exact equal version is allowed for a first
 * release).
 * @param input - last released version, current manifest version and requested release.
 * @returns target semantic version (stable or prerelease).
 */
export function resolveReleaseVersion({ latestVersion, currentVersion, requested }) {
  const current = parseSemver(currentVersion)
  if (current === undefined) {
    throw new Error(`package.json version is not a semantic version: ${currentVersion}`)
  }
  const baseVersion = latestVersion ?? currentVersion
  if (parseSemver(baseVersion) === undefined) {
    throw new Error(`latest release tag is not a semantic version: ${baseVersion}`)
  }
  const keyword = ['patch', 'minor', 'major'].includes(requested)
  if (!keyword && parseSemver(requested) === undefined) {
    throw new Error(`expected patch, minor, major or an exact semantic version, got: ${requested}`)
  }
  if (latestVersion === undefined) {
    if (keyword) return bumpVersion(currentVersion, requested)
    const target = parseSemver(requested)
    const sameCorePrerelease = target.prerelease.length > 0
      && target.major === current.major && target.minor === current.minor && target.patch === current.patch
    if (compareSemver(target, current) < 0 && !sameCorePrerelease) {
      throw new Error(`${requested} is lower than the current package version ${currentVersion}`)
    }
    return requested
  }
  const target = keyword ? bumpVersion(latestVersion, requested) : requested
  if (compareSemver(parseSemver(target), parseSemver(latestVersion)) <= 0) {
    throw new Error(`${target} must be greater than the last released version ${latestVersion}`)
  }
  if (currentVersion !== latestVersion && currentVersion !== target) {
    throw new Error(
      `package.json already has ${currentVersion}, which is neither released (${latestVersion}) nor the target (${target}); `
      + `pass ${currentVersion} explicitly or restore ${latestVersion}`,
    )
  }
  return target
}

function invoke(command, args, options = {}) {
  const { cwd = ROOT, allowFailure = false, capture = false, env = process.env } = options
  if (!capture) console.log(`\n$ ${command} ${args.join(' ')}`)
  const result = spawnSync(command, args, {
    cwd,
    env,
    encoding: 'utf8',
    stdio: capture ? 'pipe' : 'inherit',
  })
  if (result.error !== undefined) throw result.error
  if (!allowFailure && result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${String(result.status ?? 'signal')}`)
  }
  return result
}

function git(args, options = {}) {
  const result = invoke('git', args, { ...options, capture: true })
  if (!options.allowFailure && result.status !== 0) {
    const diagnostic = (result.stderr || result.stdout || '').trim()
    throw new Error(`git ${args.join(' ')} failed${diagnostic.length === 0 ? '' : `:\n${diagnostic}`}`)
  }
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  }
}

function gitText(args) {
  return git(args).stdout.trim()
}

function latestPackageTag(packageInfo) {
  const candidates = gitText(['tag', '--merged', 'HEAD', '--list', `${packageInfo.shortName}@*`])
    .split('\n')
    .filter(Boolean)
    .map((tag) => {
      const version = tag.slice(packageInfo.shortName.length + 1)
      return parseSemver(version) === undefined ? undefined : { tag, version }
    })
    .filter(Boolean)
    .sort((left, right) => compareSemver(parseSemver(left.version), parseSemver(right.version)))
  const latest = candidates.at(-1)
  if (latest !== undefined) return latest

  // One-time migration baseline: sidechat used vX.Y.Z tags before per-package tags.
  if (!LEGACY_TAG_FALLBACK.has(packageInfo.shortName)) return undefined
  const legacy = gitText(['tag', '--merged', 'HEAD', '--list', 'v[0-9]*'])
    .split('\n')
    .filter(Boolean)
    .map((tag) => {
      const version = tag.slice(1)
      return parseSemver(version) === undefined ? undefined : { tag, version }
    })
    .filter(Boolean)
    .sort((left, right) => compareSemver(parseSemver(left.version), parseSemver(right.version)))
  return legacy.at(-1)
}

function collectPackageCommits(packageInfo, previousTag) {
  const format = '%H%x1f%s%x1f%b%x1e'
  const range = previousTag === undefined ? 'HEAD' : `${previousTag}..HEAD`
  const raw = gitText(['log', '--no-merges', range, `--format=${format}`, '--', packageInfo.directory])
  return raw
    .split('\x1e')
    .map(record => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [hash, subject, ...body] = record.split('\x1f')
      return { hash, subject, body: body.join('\x1f').trim() }
    })
}

function assertRepositoryReady() {
  const branch = gitText(['symbolic-ref', '--quiet', '--short', 'HEAD'])
  if (branch !== 'main') throw new Error(`releases must run from main, currently on ${branch || 'detached HEAD'}`)
  const trackedChanges = gitText(['status', '--porcelain', '--untracked-files=no'])
  if (trackedChanges.length > 0) throw new Error(`tracked working tree changes must be committed or stashed first:\n${trackedChanges}`)
  git(['fetch', 'origin', 'main', '--tags'])
  if (gitText(['rev-parse', 'HEAD']) !== gitText(['rev-parse', 'origin/main'])) {
    throw new Error('local main is not in sync with origin/main; pull/rebase before releasing')
  }
}

function assertTagAvailable(tag) {
  if (git(['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`], { allowFailure: true }).status === 0) {
    throw new Error(`tag ${tag} already exists locally`)
  }
  const remote = git(['ls-remote', '--exit-code', '--tags', 'origin', `refs/tags/${tag}`], { allowFailure: true })
  if (remote.status === 0) throw new Error(`tag ${tag} already exists on origin`)
  if (remote.status !== 2) {
    throw new Error(`could not verify tag availability on origin:\n${(remote.stderr || remote.stdout).trim()}`)
  }
}

export function changedTrackedPaths(porcelainStatus) {
  return porcelainStatus
    .split('\n')
    .filter(line => line.length > 0)
    .map(line => line.slice(3))
}

function assertOnlyExpectedChanges(packageInfo) {
  const changed = changedTrackedPaths(git(['status', '--porcelain', '--untracked-files=no']).stdout)
  const escaped = packageInfo.directory.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
  const allowed = new RegExp(`^${escaped}/(?:package\\.json|CHANGELOG\\.md|lib/)`, 'u')
  const unexpected = changed.filter(path => !allowed.test(path))
  if (unexpected.length > 0) {
    throw new Error(`build/check changed tracked files outside the ${packageInfo.shortName} release set:\n${unexpected.join('\n')}`)
  }
  if (changed.length === 0) throw new Error('release produced no changes')
  return changed
}

function usage() {
  return [
    'Usage: pnpm release <package> <patch|minor|major|x.y.z> [--dry-run]',
    '',
    'Packages:',
    ...discoverReleasePackages(ROOT).map(packageInfo => `  ${packageInfo.shortName} (${packageInfo.directory})`),
    '',
    'Updates the package manifest and CHANGELOG.md, runs release checks and build,',
    'commits the result, tags <package>@<version>, and atomically pushes main + tag.',
    'The pushed tag triggers the GitHub Actions npm release and GitHub Release.',
    '',
  ].join('\n')
}

function parseArguments(argv) {
  const args = argv.filter(arg => arg !== '--')
  if (args.includes('--help') || args.includes('-h')) return { help: true }
  const dryRun = args.includes('--dry-run')
  const unknown = args.filter(arg => arg.startsWith('--') && arg !== '--dry-run')
  if (unknown.length > 0) throw new Error(`unknown option: ${unknown[0]}`)
  const positional = args.filter(arg => !arg.startsWith('--'))
  if (positional.length !== 2) throw new Error(usage())
  return { help: false, dryRun, selector: positional[0], requested: positional[1] }
}

async function main(argv = process.argv.slice(2)) {
  const options = parseArguments(argv)
  if (options.help === true) {
    process.stdout.write(usage())
    return
  }
  const packages = discoverReleasePackages(ROOT)
  const packageInfo = findReleasePackage(packages, options.selector)
  if (!options.dryRun) assertRepositoryReady()

  const previous = latestPackageTag(packageInfo)
  const version = resolveReleaseVersion({
    latestVersion: previous?.version,
    currentVersion: packageInfo.version,
    requested: options.requested,
  })
  const tag = releaseTagName(packageInfo.name, version)
  if (!options.dryRun) assertTagAvailable(tag)

  const commits = collectPackageCommits(packageInfo, previous?.tag)
  if (commits.length === 0) {
    throw new Error(`no commits touch ${packageInfo.directory} since ${previous?.tag ?? 'the repository start'}`)
  }
  const date = new Date().toISOString().slice(0, 10)
  const section = formatChangelogSection({
    version,
    tag,
    date,
    previousTag: previous?.tag,
    commits,
    repositoryUrl: repositoryWebUrl(packageInfo.manifest),
  })
  const changelogPath = join(ROOT, packageInfo.directory, 'CHANGELOG.md')
  const existingChangelog = existsSync(changelogPath) ? readFileSync(changelogPath, 'utf8') : undefined
  const nextChangelog = upsertReleaseSection(existingChangelog, version, section, changelogPreamble(packageInfo))

  if (options.dryRun) {
    console.log(`would release ${packageInfo.name}@${version} (previous ${previous?.tag ?? 'no package tag'})`)
    console.log(`would commit ${packageInfo.directory}/{package.json,CHANGELOG.md,lib}`)
    console.log(`would tag ${tag} and push main + tag`)
    console.log('\n--- changelog section ---\n')
    console.log(section)
    return
  }

  if (packageInfo.version !== version) {
    const manifest = JSON.parse(readFileSync(packageInfo.manifestPath, 'utf8'))
    manifest.version = version
    writeFileSync(packageInfo.manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  }
  writeFileSync(changelogPath, nextChangelog)

  for (const args of CHECK_COMMANDS) invoke('pnpm', args)

  const changed = assertOnlyExpectedChanges(packageInfo)
  console.log(`\nchanged files:\n${changed.map(path => `  ${path}`).join('\n')}`)

  git(['add', '--', `${packageInfo.directory}/package.json`, `${packageInfo.directory}/CHANGELOG.md`, `${packageInfo.directory}/lib`])
  git(['commit', '-m', `chore(release): ${packageInfo.shortName} v${version}`])
  git(['tag', '-a', tag, '-m', `Release ${packageInfo.name} ${version}`])
  git(['push', '--atomic', 'origin', 'main', `refs/tags/${tag}`])
  console.log(`\nreleased ${tag}; GitHub Actions now publishes npm and the GitHub Release`)
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`release: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  })
}
