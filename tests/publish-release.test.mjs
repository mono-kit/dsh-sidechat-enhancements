/** Helpers for publishing one tagged package and verifying the registry. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distTagFromBaseline, tarballName } from '../scripts/publish-release.mjs'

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
