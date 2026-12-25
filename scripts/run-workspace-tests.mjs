/**
 * Root test entrypoint: verify every workspace package has a non-empty test
 * suite, then run every package's own test script through pnpm.
 *
 * A package's test script is its complete capability suite: feature behavior,
 * degraded paths and cleanup live in that package's tests. Root only enforces
 * coverage of the package set and invokes the suites; it does not host
 * package-specific tests itself.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { discoverWorkspacePackages, filesUnder } from './upstream-ledger-layout.mjs'

const root = resolve(import.meta.dirname, '..')
const packages = discoverWorkspacePackages(root)
const problems = []
const SPEC_FILE = /\.(?:spec|test)\.(?:[cm]?[jt]sx?)$/u

for (const pkg of packages) {
  let manifest
  try {
    manifest = JSON.parse(readFileSync(pkg.manifestPath, 'utf8'))
  } catch (error) {
    problems.push(`${pkg.key}: cannot read package.json: ${error instanceof Error ? error.message : String(error)}`)
    continue
  }
  const testScript = manifest.scripts?.test
  if (typeof testScript !== 'string' || testScript.trim().length === 0) {
    problems.push(`${pkg.key}: missing scripts.test`)
  }
  const testFiles = filesUnder(join(pkg.dir, 'tests')).filter(file => SPEC_FILE.test(file))
  if (testFiles.length === 0) problems.push(`${pkg.key}: no test files under tests/`)
}

if (packages.length === 0) problems.push('no workspace packages found')
if (problems.length > 0) {
  for (const problem of problems) console.error(`workspace-tests: ${problem}`)
  console.error(`workspace-tests: ${problems.length} package test problem(s) found`)
  process.exit(1)
}

console.log(`workspace-tests: ${packages.length} package(s); every package has a test script and tests/ suites`)
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
const result = spawnSync(pnpm, ['-r', '--if-present', 'run', 'test'], { cwd: root, stdio: 'inherit' })
if (result.error !== undefined) throw result.error
process.exit(result.status ?? 1)
