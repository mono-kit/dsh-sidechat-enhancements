/**
 * Compare two DSH Git refs and summarize which ledger targets changed.
 *
 * This is a read-only review aid. It resolves each active ledger entry's
 * target package to its directory in the DSH checkout, lists the files those
 * directories changed between the two refs, and marks the entries that depend
 * on at least one changed target. It does not modify the ledger or decide
 * whether an entry should be kept.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import YAML from 'yaml'

const root = resolve(import.meta.dirname, '..')
const ledgerDir = join(root, 'upstream-ledger')

const USAGE = `Usage:
  pnpm upstream:diff --from <git-ref> --to <git-ref> --dsh-repo <path> [--json]

Both refs are Git refs in the DSH checkout (for example dsh-v0.3.0-rc.2),
not npm version ranges. Fetch tags first if they are missing:
  git -C <path> fetch --tags origin
`

function fail(message) {
  console.error(`upstream:diff: ${message}`)
  process.exit(1)
}

function parseArgs(argv) {
  const options = { json: false, help: false }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--help' || arg === '-h') {
      options.help = true
    } else if (arg === '--json') {
      options.json = true
    } else if (arg === '--from' || arg === '--to' || arg === '--dsh-repo') {
      const value = argv[index + 1]
      if (value === undefined || value.startsWith('--')) fail(`${arg} needs a value`)
      options[arg === '--dsh-repo' ? 'dshRepo' : arg.slice(2)] = value
      index += 1
    } else if (arg.startsWith('--from=') || arg.startsWith('--to=') || arg.startsWith('--dsh-repo=')) {
      const separator = arg.indexOf('=')
      const key = arg.slice(2, separator)
      options[key === 'dsh-repo' ? 'dshRepo' : key] = arg.slice(separator + 1)
    } else {
      fail(`unknown argument ${arg}\n\n${USAGE}`)
    }
  }
  return options
}

function filesUnder(path) {
  if (!existsSync(path)) return []
  return readdirSync(path, { withFileTypes: true }).flatMap(entry => {
    const child = join(path, entry.name)
    return entry.isDirectory() ? filesUnder(child) : [child]
  })
}

function readEntries() {
  return filesUnder(ledgerDir)
    .filter(path => path.endsWith('.yaml') && !path.split('/').at(-1).startsWith('_'))
    .map(path => ({
      name: relative(ledgerDir, path).split(sep).join('/'),
      entry: YAML.parse(readFileSync(path, 'utf8')),
    }))
    .filter(({ entry }) => entry.status === 'active')
    .map(({ name, entry }) => {
      if (!Array.isArray(entry.targets) || entry.targets.length === 0) {
        fail(`${name}: active entry has no targets`)
      }
      return { id: entry.id, targets: entry.targets, watch: entry.watch }
    })
}

function matchesWatchPath(relativePath, watchPath) {
  const prefix = watchPath.replace(/^\.\//, '').replace(/\/+$/, '')
  return prefix.length > 0 && (relativePath === prefix || relativePath.startsWith(`${prefix}/`))
}

function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    process.stdout.write(USAGE)
    return
  }
  if (options.from === undefined || options.to === undefined || options.dshRepo === undefined) {
    fail(`--from, --to and --dsh-repo are required\n\n${USAGE}`)
  }
  if (options.from.startsWith('-') || options.to.startsWith('-')) {
    fail('Git refs must not start with "-"')
  }

  const repo = resolve(process.cwd(), options.dshRepo)
  if (!existsSync(repo)) fail(`DSH repository does not exist: ${repo}`)

  const git = args => {
    try {
      return execFileSync('git', ['-C', repo, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 32 * 1024 * 1024,
      }).trimEnd()
    } catch (error) {
      const detail = error.stderr?.toString().trim() || String(error)
      throw new Error(`git ${args.join(' ')} failed: ${detail}`)
    }
  }

  for (const [name, ref] of [['from', options.from], ['to', options.to]]) {
    try {
      git(['rev-parse', '--verify', `${ref}^{commit}`])
    } catch {
      fail(`cannot resolve --${name} Git ref "${ref}". Fetch tags in ${repo} first:\n  git -C ${repo} fetch --tags origin`)
    }
  }

  const entries = readEntries()
  const targetNames = [...new Set(entries.flatMap(entry => entry.targets))].sort()
  const targets = new Map()

  for (const target of targetNames) {
    let output
    try {
      output = git(['grep', '-l', '-F', '-e', `"name": "${target}"`, options.to, '--', '**/package.json'])
    } catch (error) {
      fail(`could not search package manifests at ${options.to} for ${target}: ${error instanceof Error ? error.message : String(error)}`)
    }
    const matches = output.split('\n').filter(Boolean).map(line => {
      const path = line.slice(line.indexOf(':') + 1)
      return path.endsWith('/package.json') ? path.slice(0, -'/package.json'.length) : undefined
    }).filter(Boolean)
    if (matches.length !== 1) {
      fail(`${target}: expected one package directory at ${options.to}, found ${matches.length}${matches.length === 0 ? '' : ` (${matches.join(', ')})`}`)
    }
    const path = matches[0]
    const files = git(['diff', '--name-status', options.from, options.to, '--', path])
      .split('\n')
      .filter(Boolean)
    .map(line => {
      const parts = line.split('\t')
      return { status: parts[0], path: parts.at(-1) }
      })
    targets.set(target, { path, files })
  }

  const changedLineCache = new Map()
  const changedLines = targetName => {
    if (changedLineCache.has(targetName)) return changedLineCache.get(targetName)
    const target = targets.get(targetName)
    const lines = target === undefined || target.files.length === 0
      ? []
      : git(['diff', '--unified=0', '--no-color', options.from, options.to, '--', target.path])
        .split('\n')
        .filter(line => (line.startsWith('+') && !line.startsWith('+++'))
          || (line.startsWith('-') && !line.startsWith('---')))
    changedLineCache.set(targetName, lines)
    return lines
  }

  const watchChanges = entry => {
    const matches = []
    for (const rule of entry.watch) {
      const target = targets.get(rule.target)
      if (target === undefined) continue
      const matchedFiles = (rule.paths ?? []).length === 0
        ? []
        : target.files.filter(file => {
          const relativePath = relative(target.path, file.path).split(sep).join('/')
          return (rule.paths ?? []).some(watchPath => matchesWatchPath(relativePath, watchPath))
        })
      const lines = (rule.symbols ?? []).length === 0 ? [] : changedLines(rule.target)
      const matchedSymbols = (rule.symbols ?? []).filter(symbol => lines.some(line => line.includes(symbol)))
      if (matchedFiles.length > 0 || matchedSymbols.length > 0) {
        matches.push({
          target: rule.target,
          files: matchedFiles.map(file => relative(target.path, file.path).split(sep).join('/')),
          symbols: matchedSymbols,
        })
      }
    }
    return matches
  }

  const results = entries
    .map(entry => {
      const changedTargets = entry.targets.filter(target => (targets.get(target)?.files.length ?? 0) > 0)
      const matches = entry.watch === undefined ? [] : watchChanges(entry)
      return {
        id: entry.id,
        targets: entry.targets,
        changedTargets,
        reviewTargets: entry.watch === undefined ? changedTargets : [...new Set(matches.map(match => match.target))],
        matches,
      }
    })
    .sort((left, right) => left.id.localeCompare(right.id))

  if (options.json) {
    console.log(JSON.stringify({
      from: options.from,
      to: options.to,
      dshRepo: repo,
      targets: Object.fromEntries(targets),
      entries: results,
    }, null, 2))
    return
  }

  console.log(`Upstream diff: ${options.from} -> ${options.to}`)
  console.log(`DSH repo: ${repo}`)
  console.log('')
  console.log('Changed target packages:')
  const changedTargets = [...targets].filter(([, target]) => target.files.length > 0)
  if (changedTargets.length === 0) console.log('  (none)')
  for (const [name, target] of changedTargets) {
    console.log(`  ${name} (${target.path}): ${target.files.length} file(s)`)
    for (const file of target.files.slice(0, 12)) console.log(`    ${file.status}\t${file.path}`)
    if (target.files.length > 12) console.log(`    ... ${target.files.length - 12} more (use --json for the full list)`)
  }
  console.log('')
  console.log('Ledger entries needing review:')
  const affected = results.filter(result => result.reviewTargets.length > 0)
  if (affected.length === 0) console.log('  (none)')
  for (const result of affected) {
    if (result.matches.length === 0) {
      console.log(`  ${result.id}: ${result.reviewTargets.join(', ')}`)
    } else {
      console.log(`  ${result.id}:`)
      for (const match of result.matches) {
        const details = [...match.files, ...match.symbols.map(symbol => `symbol:${symbol}`)]
        console.log(`    ${match.target}: ${details.join(', ')}`)
      }
    }
  }
  const outsideWatch = results.filter(result => result.reviewTargets.length === 0 && result.changedTargets.length > 0)
  if (outsideWatch.length > 0) {
    console.log('')
    console.log('Ledger entries with target changes outside their watch scope (not flagged):')
    for (const result of outsideWatch) {
      console.log(`  ${result.id}: ${result.changedTargets.join(', ')}`)
    }
  }
  console.log('')
  console.log('Ledger entries with no changed target:')
  const unaffected = results.filter(result => result.changedTargets.length === 0)
  if (unaffected.length === 0) console.log('  (none)')
  for (const result of unaffected) console.log(`  ${result.id}`)
  console.log('')
  console.log('Review the affected entries with their probe, then update verified (and decision/coverage if needed).')
}

try {
  main()
} catch (error) {
  fail(error instanceof Error ? error.message : String(error))
}
