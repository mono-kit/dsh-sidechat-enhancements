/**
 * Regression tests for the upstream-ledger gate itself.
 *
 * Each test builds a throwaway workspace with one package-owned ledger entry,
 * copies the checker, and runs it as a real CLI process. This prevents the
 * UX-retention and retirement-evidence rules from silently regressing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import YAML from 'yaml'

const root = resolve(import.meta.dirname, '..')

function baseEntry() {
  return {
    schema: 2,
    id: 'demo',
    title: 'Demo UX enhancement',
    kind: 'feature-gap',
    status: 'active',
    targets: ['@deepseek-ai/demo'],
    verified: { '@deepseek-ai/demo': '1.0.0' },
    gap: ['The official product lacks this flow.'],
    evidence: ['Checked against the pinned 1.0.0 declaration.'],
    code: ['src/feature.ts'],
    tests: ['tests/feature.spec.ts'],
    assumptions: ['The public surface remains addressable.'],
    probe: { mode: 'manual', detail: 'Open the client and compare the flow.' },
    ux: {
      value: ['The flow stays in place and takes one click.'],
      retireBar: ['The official flow is at the same or a nearer entry and takes no more clicks.'],
    },
    officialCoverage: 'missing',
    decision: 'keep',
    keepReason: 'The official product currently has no equivalent flow.',
    recheckWhen: 'Recheck when the official product exposes this flow.',
    retireWhen: ['The official flow meets every ux.retireBar condition.'],
  }
}

async function fixture(entry) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-ledger-gate-'))
  const scripts = join(dir, 'scripts')
  await mkdir(scripts, { recursive: true })
  await copyFile(join(root, 'scripts', 'check-upstream-ledger.mjs'), join(scripts, 'check-upstream-ledger.mjs'))
  await copyFile(join(root, 'scripts', 'upstream-ledger-layout.mjs'), join(scripts, 'upstream-ledger-layout.mjs'))
  await symlink(join(root, 'node_modules'), join(dir, 'node_modules'), 'dir')

  const pkg = join(dir, 'packages', 'fixture-package')
  await mkdir(join(pkg, 'src'), { recursive: true })
  await mkdir(join(pkg, 'tests'), { recursive: true })
  await mkdir(join(pkg, 'upstream-ledger'), { recursive: true })
  await writeFile(join(pkg, 'package.json'), JSON.stringify({ name: 'fixture-package', private: true }))
  await writeFile(join(pkg, 'types.config.json'), JSON.stringify({
    packages: [{ package: '@deepseek-ai/demo', version: '1.0.0' }],
  }))
  await writeFile(join(pkg, 'src', 'feature.ts'), '// @upstream-gap demo\nexport const value = 1\n')
  await writeFile(join(pkg, 'tests', 'feature.spec.ts'), 'export {}\n')
  await writeFile(join(pkg, 'upstream-ledger', 'demo.yaml'), YAML.stringify(entry))
  return { dir, run: () => spawnSync(process.execPath, [join(scripts, 'check-upstream-ledger.mjs')], { encoding: 'utf8' }) }
}

test('accepts an active entry that states its UX promise and keep reason', async () => {
  const fx = await fixture(baseEntry())
  try {
    const result = fx.run()
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /coverage=missing, decision=keep/)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('rejects an active entry that claims partial official coverage without naming the UX shortfall', async () => {
  const entry = baseEntry()
  entry.officialCoverage = 'partial'
  const fx = await fixture(entry)
  try {
    const result = fx.run()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /ux\.officialShortfall/)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('requires active entries to keep an explicit reason and recheck condition', async () => {
  const entry = baseEntry()
  delete entry.keepReason
  delete entry.recheckWhen
  const fx = await fixture(entry)
  try {
    const result = fx.run()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /"keepReason"/)
    assert.match(result.stderr, /"recheckWhen"/)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

function retiredEntry() {
  const entry = baseEntry()
  entry.status = 'retired'
  entry.decision = 'retire'
  entry.officialCoverage = 'equivalent'
  entry.tests = []
  entry.retiredIn = '1.1.0'
  delete entry.keepReason
  delete entry.recheckWhen
  entry.retirement = {
    reason: 'upstream-experience-parity',
    summary: 'The official flow now meets the retention bar.',
    parityEvidence: ['DSH 1.1.0 client check: same entry, one click, all row actions available.'],
  }
  return entry
}

test('rejects a retired entry without a retirement record', async () => {
  const entry = retiredEntry()
  delete entry.retirement
  const fx = await fixture(entry)
  try {
    const result = fx.run()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /"retirement"/)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('rejects official-experience-parity retirement when official coverage is still missing', async () => {
  const entry = retiredEntry()
  entry.officialCoverage = 'missing'
  const fx = await fixture(entry)
  try {
    const result = fx.run()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /upstream-experience-parity.*partial or equivalent/)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('rejects official-experience-parity retirement without client comparison evidence', async () => {
  const entry = retiredEntry()
  entry.retirement.parityEvidence = []
  const fx = await fixture(entry)
  try {
    const result = fx.run()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /retirement\.parityEvidence/)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('accepts an official-experience-parity retirement with recorded parity evidence', async () => {
  const fx = await fixture(retiredEntry())
  try {
    const result = fx.run()
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /1 retired/)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('accepts a scope retirement without pretending official UX has reached parity', async () => {
  const entry = retiredEntry()
  entry.retirement = { reason: 'scope', summary: 'The enhancement is intentionally no longer maintained.' }
  const fx = await fixture(entry)
  try {
    const result = fx.run()
    assert.equal(result.status, 0, result.stderr)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})
