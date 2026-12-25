/**
 * Run the tests of the workspace packages affected by a change.
 *
 * Direct changes select their owning package. Shared workspace dependencies
 * select that package and every reverse dependent, transitively (for example
 * libs/dsh-runtime-checks -> libs/dsh-compat -> both plugin packages). Root
 * build/test configuration and scripts select every package. This is a local
 * feedback helper; CI still runs the complete root `pnpm test` suite.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { discoverWorkspacePackages, toPosix } from './upstream-ledger-layout.mjs'

const root = resolve(import.meta.dirname, '..')
const USAGE = `Usage:
  pnpm test:affected [--base <git-ref>] [--list]

Without --base, selects tests for staged, unstaged and untracked changes against HEAD.
With --base <git-ref>, compares against merge-base(<git-ref>, HEAD), so committed
branch changes are included. --list prints selected packages without running tests.
`

function fail(message) {
  console.error(`test:affected: ${message}`)
  process.exit(1)
}

function parseArgs(argv) {
  const options = { base: undefined, list: false, help: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--list') options.list = true
    else if (arg === '--base') {
      const value = argv[index + 1]
      if (value === undefined || value.startsWith('-')) fail('--base needs a git ref')
      options.base = value
      index += 1
    } else if (arg.startsWith('--base=')) {
      const value = arg.slice('--base='.length)
      if (value.length === 0) fail('--base needs a git ref')
      options.base = value
    } else {
      fail(`unknown argument ${arg}\n\n${USAGE}`)
    }
  }
  return options
}

function git(args) {
  try {
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 16 * 1024 * 1024,
    })
  } catch (error) {
    const detail = error.stderr?.toString().trim() || String(error)
    fail(`git ${args.join(' ')} failed: ${detail}`)
  }
}

function changedFiles(base) {
  let diffBase = 'HEAD'
  if (base !== undefined) {
    try {
      diffBase = git(['merge-base', base, 'HEAD']).trim()
    } catch {
      // git() already reported the detailed failure and exited.
    }
  }
  const tracked = git(['diff', '--name-only', '-z', diffBase]).split('\0')
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z']).split('\0')
  return [...new Set([...tracked, ...untracked].filter(Boolean).map(toPosix))].sort()
}

function isGlobalChange(file) {
  if (['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'].includes(file)) return true
  if (file.startsWith('scripts/')) return true
  return /^(?:vitest|tsconfig)[^/]*\.(?:ts|js|mjs|cjs|json)$/u.test(file)
}

const options = parseArgs(process.argv.slice(2))
if (options.help) {
  process.stdout.write(USAGE)
  process.exit(0)
}

const packages = discoverWorkspacePackages(root)
const byKey = new Map()
const byName = new Map()
for (const pkg of packages) {
  const manifest = JSON.parse(readFileSync(pkg.manifestPath, 'utf8'))
  const entry = { ...pkg, name: manifest.name }
  byKey.set(pkg.key, entry)
  if (typeof manifest.name === 'string') byName.set(manifest.name, entry)
}

const reverseDependents = new Map()
for (const pkg of packages) {
  const manifest = JSON.parse(readFileSync(pkg.manifestPath, 'utf8'))
  const sections = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']
  for (const section of sections) {
    for (const dependency of Object.keys(manifest[section] ?? {})) {
      const dependencyPkg = byName.get(dependency)
      if (dependencyPkg === undefined) continue
      const dependents = reverseDependents.get(dependencyPkg.key) ?? new Set()
      dependents.add(pkg.key)
      reverseDependents.set(dependencyPkg.key, dependents)
    }
  }
}

const changed = changedFiles(options.base)
if (changed.length === 0) {
  console.log('test:affected: no changed files; no workspace tests affected')
  process.exit(0)
}

const direct = new Set()
let global = false
for (const file of changed) {
  if (isGlobalChange(file)) {
    global = true
    continue
  }
  const owner = packages.find(pkg => file === pkg.key || file.startsWith(`${pkg.key}/`))
  if (owner !== undefined) direct.add(owner.key)
}

if (global) {
  console.log('test:affected: root build/test configuration changed; all workspace packages affected')
  for (const pkg of packages) direct.add(pkg.key)
}

// Transitive reverse dependents: a shared package change also tests packages
// that consume it, directly or through another workspace package.
const queue = [...direct]
while (queue.length > 0) {
  const current = queue.shift()
  for (const dependent of reverseDependents.get(current) ?? []) {
    if (direct.has(dependent)) continue
    direct.add(dependent)
    queue.push(dependent)
  }
}

const groupRank = { libs: 0, tools: 1, packages: 2 }
const rank = key => groupRank[key.split('/')[0]] ?? 9
const affected = packages
  .filter(pkg => direct.has(pkg.key))
  .sort((left, right) => rank(left.key) - rank(right.key) || left.key.localeCompare(right.key))

if (affected.length === 0) {
  console.log(`test:affected: ${changed.length} changed file(s), no workspace package affected`)
  process.exit(0)
}

console.log(`test:affected: ${changed.length} changed file(s), ${affected.length} package(s) selected:`)
for (const pkg of affected) console.log(`  ${pkg.key} (${byKey.get(pkg.key).name})`)

if (options.list) process.exit(0)

const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
for (const pkg of affected) {
  const entry = byKey.get(pkg.key)
  console.log(`\n==> test ${entry.name} (${relative(root, pkg.dir)})`)
  const result = spawnSync(pnpm, ['--filter', entry.name, 'run', 'test'], { cwd: root, stdio: 'inherit' })
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
