/** Workspace package discovery and release tag resolution. */
import assert from 'node:assert/strict'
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
    '@monozx/dsh-notices',
    '@monozx/dsh-runtime-checks',
    '@monozx/dsh-compat',
    '@monozx/dsh-enhancements',
    '@monozx/dsh-sidechat-enhancements',
    '@monozx/dsh-typegen',
  ])
  assert.equal(packages.length, 6)
  const index = name => packages.findIndex(packageInfo => packageInfo.name === name)
  assert.ok(index('@monozx/dsh-runtime-checks') < index('@monozx/dsh-compat'))
  assert.ok(index('@monozx/dsh-compat') < index('@monozx/dsh-enhancements'))
  assert.ok(index('@monozx/dsh-compat') < index('@monozx/dsh-sidechat-enhancements'))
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
})
