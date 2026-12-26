/** The release script turns support metadata into registry dist-tag commands. */
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SCRIPT = join(PACKAGE_ROOT, 'scripts', 'tag-release.mjs')
const pkg = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8')) as { name: string; version: string }
const support = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'support.json'), 'utf8')) as {
  dsh: { baseline: string }
}
const [major, minor] = /^v?(\d+)\.(\d+)/.exec(support.dsh.baseline)!.slice(1, 3).map(Number) as [number, number]
const baselineTag = `dsh-${major}.${minor}`
const extraLine = `${major}.${minor + 1}`
const extraTag = `dsh-${major}.${minor + 1}`
const spec = `${pkg.name}@${pkg.version}`

function run(args: string[], options: { env?: NodeJS.ProcessEnv } = {}) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: PACKAGE_ROOT, encoding: 'utf8', ...options,
  })
}

describe('release:tag script', () => {
  it('dry-runs the baseline tag derived from support.json', () => {
    const result = run(['--dry-run'])
    expect(result.status).toBe(0)
    expect(result.stdout.trim()).toBe(`npm dist-tag add ${spec} ${baselineTag}`)
  })

  it('normalizes, deduplicates and adds explicitly validated DSH lines', () => {
    const result = run([
      '--',
      '--dry-run',
      '--line', `${extraLine}.0-alpha.1`,
      '--line', extraLine,
      '--line', support.dsh.baseline,
    ])
    expect(result.status).toBe(0)
    expect(result.stdout.trim().split('\n')).toEqual([
      `npm dist-tag add ${spec} ${baselineTag}`,
      `npm dist-tag add ${spec} ${extraTag}`,
    ])
  })

  it('rejects an invalid DSH line or unknown option', () => {
    const invalidLine = run(['--dry-run', '--line', 'banana'])
    expect(invalidLine.status).not.toBe(0)
    expect(invalidLine.stderr).toContain('invalid DSH version or release line')

    const unknown = run(['--bogus'])
    expect(unknown.status).not.toBe(0)
    expect(unknown.stderr).toContain('unknown option')
  })

  it.skipIf(process.platform === 'win32')('runs npm dist-tag add for each unique tag', () => {
    const temp = mkdtempSync(join(tmpdir(), 'sidechat-tag-release-'))
    try {
      const bin = join(temp, 'bin')
      const log = join(temp, 'npm.log')
      mkdirSync(bin)
      const fakeNpm = join(bin, 'npm')
      writeFileSync(fakeNpm, '#!/bin/sh\nprintf "%s\\n" "$*" >> "$TAG_LOG"\n')
      chmodSync(fakeNpm, 0o755)
      const result = run(['--line', extraLine], {
        env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ''}`, TAG_LOG: log },
      })
      expect(result.status).toBe(0)
      expect(result.stdout).toContain(`npm dist-tag add ${spec} ${baselineTag}`)
      expect(readFileSync(log, 'utf8').trim().split('\n')).toEqual([
        `dist-tag add ${spec} ${baselineTag}`,
        `dist-tag add ${spec} ${extraTag}`,
      ])
    } finally {
      rmSync(temp, { recursive: true, force: true })
    }
  })
})
