/** Workspace package discovery and release tag resolution. */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  discoverReleasePackages,
  findReleasePackage,
  packageShortName,
  parseReleaseTag,
  releaseTagName,
  sortByDependencies,
} from '../scripts/release-packages.mjs'

test('discovers all publishable packages in dependency order', () => {
  const packages = discoverReleasePackages(process.cwd())
  assert.deepEqual(packages.map(packageInfo => packageInfo.name), [
    '@monozx/dsh-compat',
    '@monozx/dsh-release',
    '@monozx/dsh-notices',
    '@monozx/dsh-enhancements',
    '@monozx/dsh-sidechat-enhancements',
    '@monozx/dsh-compat-matrix',
    '@monozx/dsh-typegen',
  ])
  assert.equal(packages.length, 7)
  const index = name => packages.findIndex(packageInfo => packageInfo.name === name)
  assert.ok(index('@monozx/dsh-compat') < index('@monozx/dsh-notices'))
  assert.ok(index('@monozx/dsh-release') < index('@monozx/dsh-notices'))
  assert.ok(index('@monozx/dsh-compat') < index('@monozx/dsh-enhancements'))
  assert.ok(index('@monozx/dsh-compat') < index('@monozx/dsh-sidechat-enhancements'))
  assert.ok(index('@monozx/dsh-release') < index('@monozx/dsh-sidechat-enhancements'))
  assert.ok(index('@monozx/dsh-notices') < index('@monozx/dsh-sidechat-enhancements'))
})

test('sorts dependencies before dependents and detects cycles', () => {
  const pkg = (name, dependencies = {}) => ({ name, directory: name, manifest: { dependencies } })
  const sorted = sortByDependencies([
    pkg('b', { a: 'workspace:^' }),
    pkg('a'),
    pkg('c', { b: 'workspace:^' }),
  ])
  assert.deepEqual(sorted.map(packageInfo => packageInfo.name), ['a', 'b', 'c'])
  assert.throws(
    () => sortByDependencies([
      { name: 'a', directory: 'a', manifest: { dependencies: { b: 'workspace:^' } } },
      { name: 'b', directory: 'b', manifest: { dependencies: { a: 'workspace:^' } } },
    ]),
    /workspace dependency cycle/u,
  )
})

test('resolves package selectors and tags', () => {
  const packages = discoverReleasePackages(process.cwd())
  assert.equal(packageShortName('@monozx/dsh-compat'), 'dsh-compat')
  assert.equal(packageShortName('plain'), 'plain')
  assert.equal(findReleasePackage(packages, 'dsh-compat').name, '@monozx/dsh-compat')
  assert.equal(findReleasePackage(packages, '@monozx/dsh-compat').name, '@monozx/dsh-compat')
  assert.equal(findReleasePackage(packages, 'libs/dsh-compat').directory, 'libs/dsh-compat')
  assert.throws(() => findReleasePackage(packages, 'missing'), /unknown release package/u)

  assert.equal(releaseTagName('@monozx/dsh-compat', '0.1.1'), 'dsh-compat@0.1.1')
  assert.equal(releaseTagName('dsh-sidechat-enhancements', '0.3.2'), 'dsh-sidechat-enhancements@0.3.2')

  const sidechat = packages.find(packageInfo => packageInfo.shortName === 'dsh-sidechat-enhancements')
  const parsed = parseReleaseTag(`dsh-sidechat-enhancements@${sidechat.version}`, packages)
  assert.equal(parsed.packageInfo.name, sidechat.name)
  assert.equal(parsed.version, sidechat.version)
  assert.throws(() => parseReleaseTag('v0.3.1', packages), /not a package release tag/u)
  assert.throws(() => parseReleaseTag('dsh-compat@9.9.9', packages), /does not match/u)
  assert.throws(() => parseReleaseTag('missing@1.0.0', packages), /names no releaseable package/u)
  const prereleasePackages = packages.map(packageInfo => packageInfo.shortName === 'dsh-compat'
    ? { ...packageInfo, version: '0.1.1-alpha.0' }
    : packageInfo)
  assert.equal(parseReleaseTag('dsh-compat@0.1.1-alpha.0', prereleasePackages).version, '0.1.1-alpha.0')
})

test('every publishable package has a changelog and a parseable release tag', () => {
  const packages = discoverReleasePackages(process.cwd())
  const tags = packages.map(packageInfo => releaseTagName(packageInfo.name, packageInfo.version))
  assert.equal(new Set(tags).size, packages.length)
  for (const packageInfo of packages) {
    const changelog = join(packageInfo.absoluteDir, 'CHANGELOG.md')
    assert.ok(existsSync(changelog), `${packageInfo.shortName} is missing CHANGELOG.md`)
    assert.match(readFileSync(changelog, 'utf8'), /^# Changelog[\s\S]*## \[Unreleased\]/mu)
    const parsed = parseReleaseTag(releaseTagName(packageInfo.name, packageInfo.version), packages)
    assert.equal(parsed.packageInfo.name, packageInfo.name)
    assert.equal(parsed.version, packageInfo.version)
  }
})
