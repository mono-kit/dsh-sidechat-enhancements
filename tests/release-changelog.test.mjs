/** Changelog formatting and extraction for the release command. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  changelogPreamble,
  extractReleaseNotes,
  formatChangelogSection,
  parseConventionalCommit,
  repositoryWebUrl,
  upsertReleaseSection,
} from '../scripts/release-changelog.mjs'

const REPO = 'https://github.com/mono-kit/dsh-enhancements'
const TAG = 'dsh-sidechat-enhancements@0.3.2'

test('parses conventional commits and breaking markers', () => {
  assert.deepEqual(parseConventionalCommit('feat(notices): persist dismissal'), {
    type: 'feat',
    scope: 'notices',
    description: 'persist dismissal',
    breaking: false,
  })
  assert.equal(parseConventionalCommit('fix!: drop old API').breaking, true)
  assert.equal(parseConventionalCommit('refactor: change shape', 'Body\n\nBREAKING CHANGE: migrate callers').breaking, true)
  assert.equal(parseConventionalCommit('a plain merge subject'), undefined)
})

test('groups commits into keep-a-changelog sections with compare and commit links', () => {
  const section = formatChangelogSection({
    version: '0.3.2',
    tag: TAG,
    date: '2026-12-26',
    previousTag: 'v0.3.1',
    repositoryUrl: REPO,
    commits: [
      { hash: '1111111111111111', subject: 'chore: update lockfile', body: '' },
      { hash: '2222222222222222', subject: 'fix(notices): persist dismissal', body: '' },
      { hash: '3333333333333333', subject: 'feat!: change warning contract', body: 'BREAKING CHANGE: old storage key is ignored' },
      { hash: '4444444444444444', subject: 'plain subject with no type', body: '' },
    ],
  })

  assert.match(section, /^## \[0\.3\.2\]\(https:\/\/github\.com\/mono-kit\/dsh-enhancements\/compare\/v0\.3\.1\.\.\.dsh-sidechat-enhancements@0\.3\.2\) - 2026-12-26/u)
  assert.match(section, /### Breaking Changes\n\n- Change warning contract \(\[3333333\]\(https:\/\/github\.com\/mono-kit\/dsh-enhancements\/commit\/3333333333333333\)\)/u)
  assert.match(section, /### Added\n\n- Change warning contract/u)
  assert.match(section, /### Fixed\n\n- \*\*notices:\*\* Persist dismissal \(\[2222222\]/u)
  assert.match(section, /### Other Changes\n\n- Plain subject with no type/u)
  assert.ok(section.indexOf('### Breaking Changes') < section.indexOf('### Added'))
  assert.ok(section.indexOf('### Added') < section.indexOf('### Fixed'))
  assert.doesNotMatch(section, /update lockfile/u)
  assert.doesNotMatch(section, /### (?:Chores|Tests|Build|CI|Style)/u)
})

test('links a first release to its tag instead of a compare range', () => {
  const section = formatChangelogSection({
    version: '0.1.1',
    tag: 'dsh-compat@0.1.1',
    date: '2026-12-26',
    repositoryUrl: REPO,
    commits: [{ hash: 'aaaaaaa', subject: 'feat: first tagged release', body: '' }],
  })
  assert.match(section, /^## \[0\.1\.1\]\(https:\/\/github\.com\/mono-kit\/dsh-enhancements\/releases\/tag\/dsh-compat@0\.1\.1\) - 2026-12-26/u)
})

test('routes compat scope to Compatibility and omits ledger scope', () => {
  const section = formatChangelogSection({
    version: '0.3.2',
    tag: TAG,
    date: '2026-12-26',
    previousTag: 'v0.3.1',
    repositoryUrl: REPO,
    commits: [
      { hash: 'aaaaaaaa', subject: 'feat(compat): restore closed-history menu on DSH 0.4', body: '' },
      { hash: 'bbbbbbbb', subject: 'fix(compat): handle missing sidebar service', body: '' },
      { hash: 'cccccccc', subject: 'chore(ledger): refresh evidence for auto title', body: '' },
      { hash: 'dddddddd', subject: 'feat(ledger): add ledger entry', body: '' },
      { hash: 'eeeeeeee', subject: 'feat(compat)!: drop DSH 0.3 support', body: 'BREAKING CHANGE: DSH 0.3 is no longer supported' },
    ],
  })

  assert.match(section, /### Breaking Changes\n\n- Drop DSH 0\.3 support/u)
  assert.match(section, /### Compatibility\n\n- Restore closed-history menu on DSH 0\.4/u)
  assert.match(section, /### Compatibility[\s\S]*Handle missing sidebar service/u)
  assert.match(section, /### Compatibility[\s\S]*Drop DSH 0\.3 support/u)
  assert.doesNotMatch(section, /\*\*compat:\*\*/u)
  assert.doesNotMatch(section, /refresh evidence/u)
  assert.doesNotMatch(section, /add ledger entry/u)
  assert.doesNotMatch(section, /### Added/u)
  assert.doesNotMatch(section, /### Fixed/u)
  assert.ok(section.indexOf('### Breaking Changes') < section.indexOf('### Compatibility'))
})

test('upserts a release below Unreleased without disturbing older entries', () => {
  const preamble = changelogPreamble({ name: '@monozx/dsh-compat', shortName: 'dsh-compat' })
  const first = upsertReleaseSection(undefined, '0.3.2', '## [0.3.2] - 2026-12-26\n\n### Added\n\n- First', preamble)
  assert.ok(first.startsWith(preamble.trimEnd()))
  assert.ok(first.includes('## [Unreleased]\n\n## [0.3.2]'))
  assert.equal((first.match(/## \[Unreleased\]/gu) ?? []).length, 1)
  assert.equal(extractReleaseNotes(first, '0.3.2'), '### Added\n\n- First\n')
  assert.equal((first.match(/## \[0\.3\.2\]/gu) ?? []).length, 1)

  const second = upsertReleaseSection(first, '0.3.3', '## [0.3.3] - 2026-12-27\n\n### Fixed\n\n- Second')
  assert.ok(second.indexOf('## [Unreleased]') < second.indexOf('## [0.3.3]'))
  assert.ok(second.indexOf('## [0.3.3]') < second.indexOf('## [0.3.2]'))
  assert.equal(extractReleaseNotes(second, '0.3.2'), '### Added\n\n- First\n')

  const replaced = upsertReleaseSection(second, '0.3.3', '## [0.3.3] - 2026-12-27\n\n### Fixed\n\n- Corrected')
  assert.equal((replaced.match(/## \[0\.3\.3\]/gu) ?? []).length, 1)
  assert.match(replaced, /- Corrected/u)
  assert.doesNotMatch(replaced, /- Second/u)
  assert.throws(() => extractReleaseNotes(replaced, '9.9.9'), /no changelog section/u)
})

test('reads the repository URL from the package manifest shape', () => {
  assert.equal(repositoryWebUrl({
    repository: { type: 'git', url: 'git+https://github.com/mono-kit/dsh-enhancements.git' },
  }), REPO)
})
