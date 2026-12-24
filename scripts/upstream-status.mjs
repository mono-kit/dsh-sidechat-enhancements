/**
 * Show the ledger's verified versions, the package pins they are checked
 * against, and the published @deepseek-ai/dsh release channels.
 *
 * This is read-only. It never edits the ledger or the types.config.json pins.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import YAML from 'yaml'

const root = resolve(import.meta.dirname, '..')
const ledgerDir = join(root, 'upstream-ledger')
const packagesDir = join(root, 'packages')
const DSH_PACKAGE = '@deepseek-ai/dsh'
const DIST_TAGS_URL = `https://registry.npmjs.org/-/package/${encodeURIComponent(DSH_PACKAGE)}/dist-tags`

const USAGE = `Usage:
  pnpm upstream:status [--offline] [--json]

Reads the active ledger entries, compares their verified versions with each
package's types.config.json pins, and (unless --offline) reads the
@deepseek-ai/dsh dist-tags from the npm registry.
`

function fail(message) {
  console.error(`upstream:status: ${message}`)
  process.exit(1)
}

function parseArgs(argv) {
  const options = { json: false, offline: false, help: false }
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--json') options.json = true
    else if (arg === '--offline') options.offline = true
    else fail(`unknown argument ${arg}\n\n${USAGE}`)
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

function loadEntries() {
  return filesUnder(ledgerDir)
    .filter(path => path.endsWith('.yaml') && !path.split('/').at(-1).startsWith('_'))
    .map(path => ({
      name: relative(ledgerDir, path).split(sep).join('/'),
      entry: YAML.parse(readFileSync(path, 'utf8')),
    }))
    .filter(({ entry }) => entry.status === 'active')
    .map(({ name, entry }) => {
      if (!name.includes('/')) fail(`${name}: entry must live in a per-plugin subdirectory`)
      const plugin = name.split('/')[0]
      if (!Array.isArray(entry.targets) || entry.targets.length === 0) fail(`${name}: active entry has no targets`)
      return {
        id: entry.id,
        plugin,
        targets: entry.targets,
        verified: entry.verified ?? {},
      }
    })
}

function loadPins() {
  const pins = new Map()
  if (!existsSync(packagesDir)) return pins
  for (const dirent of readdirSync(packagesDir, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue
    const path = join(packagesDir, dirent.name, 'types.config.json')
    if (!existsSync(path)) continue
    try {
      const config = JSON.parse(readFileSync(path, 'utf8'))
      pins.set(dirent.name, new Map(config.packages.map(entry => [entry.package, entry.version])))
    } catch (error) {
      fail(`cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return pins
}

async function fetchDistTags() {
  const response = await fetch(DIST_TAGS_URL, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const tags = await response.json()
  if (tags === null || typeof tags !== 'object' || Array.isArray(tags)) {
    throw new Error('dist-tags response is not an object')
  }
  return tags
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    process.stdout.write(USAGE)
    return
  }

  const entries = loadEntries()
  const pins = loadPins()
  let channels = null
  let registryError = null

  if (!options.offline) {
    try {
      channels = await fetchDistTags()
    } catch (error) {
      registryError = error instanceof Error ? error.message : String(error)
    }
  }

  const results = entries.map(entry => {
    const pluginPins = pins.get(entry.plugin)
    const problems = []
    for (const target of entry.targets) {
      const pinned = pluginPins?.get(target)
      const verified = entry.verified[target]
      if (pinned === undefined) problems.push(`${target}: missing from packages/${entry.plugin}/types.config.json`)
      else if (typeof verified !== 'string') problems.push(`${target}: no verified version`)
      else if (verified !== pinned) problems.push(`${target}: verified ${verified}, pinned ${pinned}`)
    }
    return {
      id: entry.id,
      plugin: entry.plugin,
      targets: entry.targets,
      verified: entry.verified,
      status: problems.length === 0 ? 'ok' : 'review',
      problems,
    }
  })

  if (options.json) {
    console.log(JSON.stringify({
      package: DSH_PACKAGE,
      channels,
      registryError,
      entries: results,
    }, null, 2))
  } else {
    console.log(`Upstream status for ${DSH_PACKAGE}`)
    if (channels !== null) {
      console.log('npm dist-tags:')
      for (const [tag, version] of Object.entries(channels)) console.log(`  ${tag.padEnd(8)} ${version}`)
    } else if (options.offline) {
      console.log('npm dist-tags: (skipped with --offline)')
    } else {
      console.log(`npm dist-tags: unavailable (${registryError})`)
    }
    console.log('')
    console.log('Ledger entries:')
    for (const result of results) {
      console.log(`  ${result.status === 'ok' ? 'ok    ' : 'REVIEW'} ${result.id}`)
      for (const problem of result.problems) console.log(`          ${problem}`)
    }
    console.log('')
    const review = results.filter(result => result.status === 'review')
    console.log(review.length === 0
      ? `All ${results.length} active entries match their package pins.`
      : `${review.length} of ${results.length} active entries differ from their package pins; run pnpm run check:upstream.`)
    if (channels?.latest !== undefined) {
      const pinned = [...new Set(results.flatMap(result => result.targets
        .map(target => pins.get(result.plugin)?.get(target))
        .filter(version => typeof version === 'string')))]
      if (pinned.length === 1 && pinned[0] !== channels.latest) {
        console.log('')
        console.log('Compare the pinned version with npm latest:')
        console.log(`  pnpm upstream:diff --from dsh-v${pinned[0]} --to dsh-v${channels.latest} --dsh-repo ../deepseek-harness`)
      }
    }
  }
}

await main()
