/** Pack every publishable package and inspect the release tarballs without touching npm. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { discoverReleasePackages } from '../scripts/release-packages.mjs'
import { tarballName } from '../scripts/publish-release.mjs'

const ROOT = process.cwd()
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'

test('packs every publishable package into a valid release tarball', { timeout: 120_000 }, () => {
  const packages = discoverReleasePackages(ROOT)
  const destination = mkdtempSync(join(tmpdir(), 'dsh-release-rehearsal-'))
  try {
    for (const packageInfo of packages) {
      const packed = spawnSync(pnpm, ['pack', '--pack-destination', destination], {
        cwd: packageInfo.absoluteDir,
        encoding: 'utf8',
      })
      assert.equal(packed.status, 0, `${packageInfo.shortName} pnpm pack failed:\n${packed.stderr}`)
      const tarball = join(destination, tarballName(packageInfo.name, packageInfo.version))
      assert.ok(existsSync(tarball), `${packageInfo.shortName} did not produce ${tarball}`)

      if (process.platform !== 'win32') {
        const manifest = spawnSync('tar', ['-xOf', tarball, 'package/package.json'], { encoding: 'utf8' })
        assert.equal(manifest.status, 0, `${packageInfo.shortName} tarball has no package.json`)
        const packedManifest = JSON.parse(manifest.stdout)
        assert.equal(packedManifest.name, packageInfo.name)
        assert.equal(packedManifest.version, packageInfo.version)
        for (const [dependency, range] of Object.entries(packedManifest.dependencies ?? {})) {
          assert.doesNotMatch(String(range), /^workspace:/u, `${packageInfo.shortName} left ${dependency} as ${range}`)
        }
        const files = spawnSync('tar', ['-tzf', tarball], { encoding: 'utf8' })
        assert.equal(files.status, 0)
        assert.match(files.stdout, /(?:^|\n)package\/lib\//u)
        const bins = typeof packedManifest.bin === 'string'
          ? [packedManifest.bin]
          : Object.values(packedManifest.bin ?? {})
        for (const relative of bins) {
          const normalized = String(relative).replace(/^\.\//u, '').replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
          assert.match(files.stdout, new RegExp(`(?:^|\\n)package/${normalized}\\n`, 'u'))
        }
      }
    }

    // One final sanity check: tarballs are real files, not empty placeholders.
    for (const packageInfo of packages) {
      const tarball = join(destination, tarballName(packageInfo.name, packageInfo.version))
      assert.ok(readFileSync(tarball).length > 500, `${packageInfo.shortName} tarball is unexpectedly small`)
    }
  } finally {
    rmSync(destination, { recursive: true, force: true })
  }
})
