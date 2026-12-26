#!/usr/bin/env node
/** CLI entrypoint for the real-DSH compatibility matrix. */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runMatrix } from './runner.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

const HELP = `Usage: pnpm run test:dsh-compat -- [options]

Run package-owned scenarios against real DSH Web clients in isolated temporary
profiles. DSH targets are derived from each package's support.json.

Options:
  --package <name>       Limit to a workspace package (repeatable). Default: all
                         packages that have support.json and scenarios.
  --profile <pr|full>    pr: baseline + newest supported (default).
                         full: every published DSH version in supportedRange.
  --dsh <version>        Explicit DSH target version (repeatable). Overrides
                         profile/target resolution for a local investigation.
  --scenario <id>        Limit to scenario ids (repeatable).
  --slow-ms <ms>         Duration of the mock slow response (default 7000).
  --out <dir>            Artifact directory (default .cache/dsh-compat/out).
  --skip-build           Do not rebuild selected packages before packing.
  --keep-temp            Keep temporary DSH_HOME directories for debugging.
  -h, --help             Show this help.
`

function parseArgs(argv) {
  const options = {
    packages: [], explicitDsh: [], scenarioIds: [],
    profile: 'pr', slowMs: 7000, outDir: '.cache/dsh-compat/out',
    keepTemp: false, skipBuild: false, help: false,
  }
  const take = (index, flag) => {
    const value = argv[index + 1]
    if (value === undefined || value.startsWith('--')) throw new Error(`${flag} requires a value`)
    return value
  }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--') continue
    if (argument === '--package') { options.packages.push(take(index, argument)); index += 1; continue }
    if (argument === '--dsh') { options.explicitDsh.push(take(index, argument)); index += 1; continue }
    if (argument === '--scenario') { options.scenarioIds.push(take(index, argument)); index += 1; continue }
    if (argument === '--profile') { options.profile = take(index, argument); index += 1; continue }
    if (argument === '--slow-ms') { options.slowMs = Number(take(index, argument)); index += 1; continue }
    if (argument === '--out') { options.outDir = take(index, argument); index += 1; continue }
    if (argument === '--keep-temp') { options.keepTemp = true; continue }
    if (argument === '--skip-build') { options.skipBuild = true; continue }
    if (argument === '-h' || argument === '--help') { options.help = true; continue }
    throw new Error(`unknown option: ${argument}`)
  }
  if (!['pr', 'full'].includes(options.profile)) throw new Error(`--profile must be pr or full, got ${options.profile}`)
  if (!Number.isFinite(options.slowMs) || options.slowMs < 500) throw new Error('--slow-ms must be a number >= 500')
  return options
}

async function main() {
  let options
  try {
    options = parseArgs(process.argv.slice(2))
  } catch (error) {
    process.stderr.write(`[dsh-compat] ${error instanceof Error ? error.message : String(error)}\n\n${HELP}`)
    process.exitCode = 2
    return
  }
  if (options.help) {
    process.stdout.write(HELP)
    return
  }
  try {
    const report = await runMatrix({
      root: ROOT,
      outDir: options.outDir,
      profile: options.profile,
      packages: options.packages,
      explicitDsh: options.explicitDsh,
      scenarioIds: options.scenarioIds,
      slowMs: options.slowMs,
      keepTemp: options.keepTemp,
      skipBuild: options.skipBuild,
    })
    const failed = report.results.filter(result => result.status !== 'passed')
    const passed = report.results.length - failed.length
    process.stdout.write(`[dsh-compat] ${passed}/${report.results.length} result(s) passed across ${new Set(report.results.map(result => result.dshVersion)).size} DSH target(s)\n`)
    if (failed.length > 0) {
      process.exitCode = 1
      for (const result of failed) {
        process.stderr.write(`[dsh-compat] FAILED ${result.packageName} @ ${result.dshVersion} / ${result.scenarioId}: ${result.error}\n`)
      }
    }
  } catch (error) {
    process.stderr.write(`[dsh-compat] fatal: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`)
    process.exitCode = 1
  }
}

await main()
