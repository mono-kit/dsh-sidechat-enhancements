/** Version resolution for the local package release command. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bumpVersion, changedTrackedPaths, compareSemver, parseSemver, resolveReleaseVersion } from '../scripts/release.mjs'

test('parses and compares stable and prerelease semantic versions', () => {
  assert.deepEqual(parseSemver('0.3.2'), { major: 0, minor: 3, patch: 2, prerelease: [] })
  assert.deepEqual(parseSemver('0.3.2-alpha.1'), { major: 0, minor: 3, patch: 2, prerelease: ['alpha', '1'] })
  assert.ok(compareSemver(parseSemver('0.3.2'), parseSemver('0.3.1')) > 0)
  assert.equal(compareSemver(parseSemver('1.0.0'), parseSemver('1.0.0')), 0)
  assert.ok(compareSemver(parseSemver('0.1.1-alpha.0'), parseSemver('0.1.0')) > 0)
  assert.ok(compareSemver(parseSemver('0.1.1-alpha.0'), parseSemver('0.1.1')) < 0)
  assert.ok(compareSemver(parseSemver('0.1.1-alpha.2'), parseSemver('0.1.1-alpha.10')) < 0)
})

test('bumps patch, minor and major from a stable version', () => {
  assert.equal(bumpVersion('0.3.1', 'patch'), '0.3.2')
  assert.equal(bumpVersion('0.3.9', 'minor'), '0.4.0')
  assert.equal(bumpVersion('0.9.9', 'major'), '1.0.0')
  assert.throws(() => bumpVersion('0.3.1-beta.1', 'patch'), /keyword version increments require a stable base/u)
})

test('resolves keyword bumps from the latest released tag', () => {
  assert.equal(resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.1', requested: 'patch' }), '0.3.2')
  assert.equal(resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.1', requested: 'minor' }), '0.4.0')
  assert.equal(resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.1', requested: 'major' }), '1.0.0')
})

test('accepts an already prepared manifest that matches the target version', () => {
  assert.equal(resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.2', requested: 'patch' }), '0.3.2')
  assert.equal(resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.2', requested: '0.3.2' }), '0.3.2')
  assert.equal(resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.1', requested: '0.5.0' }), '0.5.0')
})

test('uses the manifest version as the baseline for a package with no release tag', () => {
  assert.equal(resolveReleaseVersion({ currentVersion: '0.1.0', requested: 'patch' }), '0.1.1')
  assert.equal(resolveReleaseVersion({ currentVersion: '0.1.0', requested: '0.1.0' }), '0.1.0')
  assert.equal(resolveReleaseVersion({ currentVersion: '0.4.0', requested: '0.4.0' }), '0.4.0')
  assert.equal(resolveReleaseVersion({ currentVersion: '0.4.0', requested: '0.4.0-alpha.0' }), '0.4.0-alpha.0')
  assert.equal(resolveReleaseVersion({ currentVersion: '0.1.0', requested: '0.1.1-alpha.0' }), '0.1.1-alpha.0')
  assert.throws(
    () => resolveReleaseVersion({ currentVersion: '0.4.0', requested: '0.3.9' }),
    /lower than the current package version 0\.4\.0/u,
  )
})

test('rejects stale or ambiguous manifest versions', () => {
  assert.throws(
    () => resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.3', requested: 'patch' }),
    /neither released \(0\.3\.1\) nor the target \(0\.3\.2\)/u,
  )
  assert.throws(
    () => resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.2', requested: '0.3.1' }),
    /must be greater than the last released version 0\.3\.1/u,
  )
  assert.throws(
    () => resolveReleaseVersion({ latestVersion: '0.3.1', currentVersion: '0.3.1', requested: 'banana' }),
    /expected patch, minor, major or an exact semantic version/u,
  )
})

test('accepts exact prerelease and follow-up stable versions', () => {
  assert.equal(resolveReleaseVersion({ latestVersion: '0.1.0', currentVersion: '0.1.0', requested: '0.1.1-alpha.0' }), '0.1.1-alpha.0')
  assert.equal(resolveReleaseVersion({ latestVersion: '0.1.1-alpha.0', currentVersion: '0.1.1-alpha.0', requested: '0.1.1' }), '0.1.1')
  assert.equal(resolveReleaseVersion({ latestVersion: '0.1.1-alpha.0', currentVersion: '0.1.1-alpha.0', requested: '0.1.1-alpha.1' }), '0.1.1-alpha.1')
  assert.throws(
    () => resolveReleaseVersion({ latestVersion: '0.1.1-alpha.0', currentVersion: '0.1.1-alpha.0', requested: 'patch' }),
    /keyword version increments require a stable base/u,
  )
})

test('extracts changed paths without trimming the porcelain status column', () => {
  assert.deepEqual(changedTrackedPaths(' M packages/dsh-sidechat-enhancements/CHANGELOG.md\n?? ignored\n'), [
    'packages/dsh-sidechat-enhancements/CHANGELOG.md',
    'ignored',
  ])
  assert.deepEqual(changedTrackedPaths(''), [])
})
