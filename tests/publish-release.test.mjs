/** Helpers for publishing one tagged package and verifying the registry. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distTagFromBaseline, npmTagForVersion, tarballName } from '../scripts/publish-release.mjs'

test('derives pnpm tarball filenames for scoped packages', () => {
  assert.equal(
    tarballName('@monozx/dsh-sidechat-enhancements', '0.3.1'),
    'monozx-dsh-sidechat-enhancements-0.3.1.tgz',
  )
  assert.equal(tarballName('plain-package', '1.2.3'), 'plain-package-1.2.3.tgz')
})

test('derives DSH line tags from support baselines', () => {
  assert.equal(distTagFromBaseline('0.3.0-rc.2'), 'dsh-0.3')
  assert.equal(distTagFromBaseline('v1.2.3'), 'dsh-1.2')
  assert.equal(distTagFromBaseline('0.4'), 'dsh-0.4')
  assert.throws(() => distTagFromBaseline('banana'), /invalid DSH baseline/u)
})

test('maps prerelease versions to their npm channel tag', () => {
  assert.equal(npmTagForVersion('0.1.1-alpha.0'), 'alpha')
  assert.equal(npmTagForVersion('0.2.0-beta.1'), 'beta')
  assert.equal(npmTagForVersion('0.3.2'), 'latest')
})
