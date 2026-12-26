#!/usr/bin/env node
/** Per-package Conventional Commit changelog formatting for monorepo releases. */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { discoverReleasePackages, parseReleaseTag } from './release-packages.mjs'

const ROOT = resolve(import.meta.dirname, '..')

const TYPE_SECTIONS = new Map([
  ['feat', 'Added'],
  ['fix', 'Fixed'],
  ['perf', 'Performance'],
  ['refactor', 'Changed'],
  ['docs', 'Documentation'],
  ['revert', 'Reverts'],
])
const INTERNAL_TYPES = new Set(['test', 'build', 'ci', 'chore', 'style'])

const SECTION_ORDER = [
  'Breaking Changes',
  'Compatibility',
  'Added',
  'Changed',
  'Fixed',
  'Performance',
  'Documentation',
  'Reverts',
  'Other Changes',
]

const CONVENTIONAL_SUBJECT = /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/u

function capitalize(text) {
  return text.length === 0 ? text : `${text.charAt(0).toUpperCase()}${text.slice(1)}`
}

/**
 * Parse one commit message into its changelog fields.
 * @param {string} subject - commit subject line.
 * @param {string} [body] - commit body.
 * @returns {{ type: string, scope: string | undefined, description: string, breaking: boolean } | undefined}
 */
export function parseConventionalCommit(subject, body = '') {
  const match = CONVENTIONAL_SUBJECT.exec(subject.trim())
  if (match === null) return undefined
  const [, type, scope, bang, rawDescription] = match
  const description = rawDescription.replace(/\s+/gu, ' ').trim()
  if (description.length === 0) return undefined
  return {
    type,
    scope,
    description,
    breaking: bang === '!' || /(?:^|\n)BREAKING[ -]CHANGE:/u.test(body),
  }
}

/**
 * Read the repository web URL from one package manifest.
 * @param manifest - parsed package.json.
 * @returns web URL without the git+ prefix or .git suffix.
 */
export function repositoryWebUrl(manifest) {
  const raw = manifest?.repository?.url ?? manifest?.repository
  if (typeof raw !== 'string' || raw.length === 0) return undefined
  return raw.replace(/^git\+/u, '').replace(/\.git$/u, '')
}

/**
 * Initial changelog text for one package.
 * @param packageInfo - entry from discoverReleasePackages.
 * @returns markdown with an Unreleased heading.
 */
export function changelogPreamble(packageInfo) {
  return [
    '# Changelog',
    '',
    `All notable changes to \`${packageInfo.name}\` are documented in this file.`,
    '',
    `Entries are generated from Conventional Commits by \`pnpm release ${packageInfo.shortName}\`. Older releases are documented in [GitHub Releases](https://github.com/mono-kit/dsh-enhancements/releases).`,
    '',
    '## [Unreleased]',
    '',
  ].join('\n')
}

function commitBullet(commit, parsed, baseUrl) {
  const description = capitalize(parsed?.description ?? commit.subject.replace(/\s+/gu, ' ').trim())
  const scope = parsed?.scope === undefined || parsed.scope === 'compat' ? '' : `**${parsed.scope}:** `
  const link = baseUrl === undefined || commit.hash === undefined
    ? ''
    : ` ([${commit.hash.slice(0, 7)}](${baseUrl}/commit/${commit.hash}))`
  return `- ${scope}${description}${link}`
}

/**
 * Render one version's changelog section from package commits.
 * @param input - version, package tag, date, previous tag, repo URL and commit list.
 * @returns {string} markdown section without a trailing newline.
 */
export function formatChangelogSection(input) {
  const { version, tag, date, previousTag, commits, repositoryUrl: baseUrl } = input
  if (version === undefined || version.length === 0) throw new Error('version is required')
  if (tag === undefined || tag.length === 0) throw new Error('tag is required')
  if (date === undefined || !/^\d{4}-\d{2}-\d{2}$/u.test(date)) throw new Error('date must be YYYY-MM-DD')
  const grouped = new Map(SECTION_ORDER.map(section => [section, []]))
  for (const commit of commits) {
    if (typeof commit.subject !== 'string' || commit.subject.trim().length === 0) continue
    const parsed = parseConventionalCommit(commit.subject, commit.body ?? '')
    if (parsed?.scope?.toLowerCase() === 'ledger') continue
    if (parsed !== undefined && INTERNAL_TYPES.has(parsed.type)) continue
    const section = parsed === undefined
      ? 'Other Changes'
      : parsed.scope?.toLowerCase() === 'compat'
        ? 'Compatibility'
        : TYPE_SECTIONS.get(parsed.type) ?? 'Other Changes'
    const bullet = commitBullet(commit, parsed, baseUrl)
    grouped.get(section).push(bullet)
    if (parsed?.breaking === true) grouped.get('Breaking Changes').push(bullet)
  }
  const headingUrl = baseUrl === undefined
    ? undefined
    : previousTag === undefined
      ? `${baseUrl}/releases/tag/${tag}`
      : `${baseUrl}/compare/${previousTag}...${tag}`
  const heading = headingUrl === undefined
    ? `## [${version}] - ${date}`
    : `## [${version}](${headingUrl}) - ${date}`
  const body = SECTION_ORDER
    .map(section => ({ section, entries: grouped.get(section) }))
    .filter(group => group.entries.length > 0)
    .map(group => `### ${group.section}\n\n${group.entries.join('\n')}`)
    .join('\n\n')
  return body.length === 0 ? heading : `${heading}\n\n${body}`
}

function splitSections(text) {
  const firstHeading = text.search(/^## \[/mu)
  if (firstHeading === -1) return { preamble: text.trimEnd(), sections: [] }
  const preamble = text.slice(0, firstHeading).trimEnd()
  const body = text.slice(firstHeading)
  const sections = []
  let current = []
  for (const line of body.split('\n')) {
    if (/^## \[/u.test(line) && current.length > 0) {
      sections.push(current.join('\n').trimEnd())
      current = []
    }
    current.push(line)
  }
  if (current.length > 0) sections.push(current.join('\n').trimEnd())
  return { preamble, sections }
}

/**
 * Insert or replace one release section while keeping `## [Unreleased]` at the top.
 * @param {string | undefined} existing - current changelog contents.
 * @param {string} version - released version.
 * @param {string} section - rendered section.
 * @param {string} [preamble] - initial file preamble for a new changelog.
 * @returns {string} updated file contents with a trailing newline.
 */
export function upsertReleaseSection(existing, version, section, preamble) {
  const initial = preamble ?? '# Changelog\n'
  const source = existing === undefined || existing.trim().length === 0
    ? (initial.includes('## [Unreleased]') ? `${initial.trimEnd()}\n` : `${initial.trimEnd()}\n\n## [Unreleased]\n`)
    : existing.replace(/\r\n/gu, '\n')
  const split = splitSections(source)
  const normalizedPreamble = split.preamble.length === 0 ? (preamble ?? '# Changelog').trimEnd() : split.preamble
  const prefix = `## [${version}]`
  const withoutVersion = split.sections.filter(entry => !entry.startsWith(prefix))
  const release = section.trim()
  const unreleasedIndex = withoutVersion.findIndex(entry => entry.startsWith('## [Unreleased]'))
  if (unreleasedIndex >= 0) withoutVersion.splice(unreleasedIndex + 1, 0, release)
  else withoutVersion.unshift(release)
  return `${normalizedPreamble}\n\n${withoutVersion.join('\n\n')}\n`
}

/**
 * Extract one version's release notes from a changelog file.
 * @param {string} changelog - changelog contents.
 * @param {string} version - released version.
 * @returns {string} markdown body below the version heading.
 */
export function extractReleaseNotes(changelog, version) {
  const { sections } = splitSections(changelog.replace(/\r\n/gu, '\n'))
  const section = sections.find(entry => entry.startsWith(`## [${version}]`))
  if (section === undefined) throw new Error(`no changelog section for version ${version}`)
  const newline = section.indexOf('\n')
  return `${newline === -1 ? '' : section.slice(newline + 1).trim()}\n`
}

/**
 * Read release notes for a package release tag from that package's changelog.
 * @param root - repository root.
 * @param tag - release tag such as dsh-compat@0.1.1.
 * @returns markdown body below the version heading.
 */
export function releaseNotesForTag(root, tag) {
  const packages = discoverReleasePackages(root)
  const { packageInfo, version } = parseReleaseTag(tag, packages)
  const changelog = readFileSync(join(root, packageInfo.directory, 'CHANGELOG.md'), 'utf8')
  return extractReleaseNotes(changelog, version)
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const argv = process.argv.slice(2)
    if (argv[0] !== '--tag' || typeof argv[1] !== 'string') {
      throw new Error('Usage: node scripts/release-changelog.mjs --tag <package@version>')
    }
    process.stdout.write(releaseNotesForTag(ROOT, argv[1]))
  } catch (error) {
    console.error(`release-changelog: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
