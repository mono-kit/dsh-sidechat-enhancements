#!/usr/bin/env node
/** Add the sidechat self-update dist-tags for the package's DSH compatibility lines. */
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const packageRoot = join(import.meta.dirname, '..')

const usage = [
  'Usage: pnpm run release:tag:sidechat -- [--dry-run] [--line <dsh-version-or-major.minor>]...',
  '',
  'Runs `npm dist-tag add <name>@<version> dsh-<major>.<minor>` for the DSH baseline',
  'line in support.json and every additional --line value. Pass a full DSH version',
  'or just its major.minor line (for example 0.4 or 0.4.0-alpha.1).',
  '',
  '  --dry-run   Print the npm commands without changing registry tags.',
  '  --line ...  Also tag a DSH line this release was validated on.',
  '  --help      Show this help.',
  '',
].join('\n')

function parseArgs(argv) {
  const options = { dryRun: false, help: false, lines: [] }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--') {
      // pnpm forwards its argument separator literally to package scripts.
      continue
    } else if (arg === '--dry-run') {
      options.dryRun = true
    } else if (arg === '--help' || arg === '-h') {
      options.help = true
    } else if (arg === '--line') {
      const value = argv[index + 1]
      if (value === undefined || value.startsWith('--')) throw new Error('--line needs a DSH version or major.minor line')
      options.lines.push(value)
      index += 1
    } else {
      throw new Error(`unknown option: ${arg}`)
    }
  }
  return options
}

function releaseLine(value) {
  const match = /^v?(\d+)\.(\d+)(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(value.trim())
  if (match === null) throw new Error(`invalid DSH version or release line: ${value}`)
  return `dsh-${Number(match[1])}.${Number(match[2])}`
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    process.stdout.write(usage)
    return
  }
  const pkg = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'))
  const support = JSON.parse(await readFile(join(packageRoot, 'support.json'), 'utf8'))
  if (typeof pkg.name !== 'string' || pkg.name.length === 0 || typeof pkg.version !== 'string' || pkg.version.length === 0) {
    throw new Error('package.json must declare name and version')
  }
  const baseline = support?.dsh?.baseline
  if (typeof baseline !== 'string' || baseline.length === 0) {
    throw new Error('support.json must declare dsh.baseline')
  }
  const tags = new Set([releaseLine(baseline), ...options.lines.map(releaseLine)])
  const spec = `${pkg.name}@${pkg.version}`
  const commands = [...tags].map(tag => ['dist-tag', 'add', spec, tag])
  if (options.dryRun) {
    for (const args of commands) process.stdout.write(`npm ${args.join(' ')}\n`)
    return
  }
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  for (const args of commands) {
    process.stdout.write(`> npm ${args.join(' ')}\n`)
    const result = spawnSync(npm, args, { stdio: 'inherit' })
    if (result.error !== undefined) {
      console.error(`tag-release: could not run npm: ${result.error.message}`)
      process.exitCode = 1
      return
    }
    if (result.status !== 0) {
      process.exitCode = result.status ?? 1
      return
    }
  }
}

try {
  await main()
} catch (error) {
  console.error(`tag-release: ${error instanceof Error ? error.message : String(error)}`)
  console.error(usage)
  process.exitCode = 1
}
