/**
 * Validate the upstream gap ledger and flag entries whose verified target
 * versions no longer match the versions pinned by the entry's owning package.
 *
 * The ledger records why a workaround or capability gap exists, where its
 * code lives, how to probe whether it is still needed, and the keep/retire
 * decision from the last review. A version mismatch fails this check so that
 * adapting to a new DSH / Side chat release includes reviewing the entries.
 */
import { existsSync, readFileSync } from 'node:fs'
import { basename, relative, resolve } from 'node:path'
import YAML from 'yaml'
import {
  discoverLedgerEntries,
  filesUnder,
  findLegacyLedgerEntries,
  pinSourcesFor,
  readPinnedVersions,
} from './upstream-ledger-layout.mjs'

const root = resolve(import.meta.dirname, '..')

const failures = []
const entries = []
const seenIds = new Set()
const packageVersions = new Map()

function fail(file, message) {
  failures.push(`${file}: ${message}`)
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}

function currentVersionsFor(pkg) {
  if (packageVersions.has(pkg.key)) return packageVersions.get(pkg.key)
  let versions = new Map()
  try {
    versions = readPinnedVersions(pkg.dir)
  } catch (error) {
    fail(pkg.key, `cannot read version pins: ${error instanceof Error ? error.message : String(error)}`)
  }
  packageVersions.set(pkg.key, versions)
  return versions
}

function readStringList(file, field, value, { allowString = false } = {}) {
  const list = allowString && typeof value === 'string' ? [value] : value
  if (!Array.isArray(list) || list.length === 0) {
    fail(file, `"${field}" must be a non-empty list of strings`)
    return []
  }
  if (list.some(item => !isNonEmptyString(item))) {
    fail(file, `"${field}" must contain only non-empty strings`)
    return []
  }
  return list
}

function hasMarker(entry, packageDir) {
  const marker = `@upstream-gap ${entry.id}`
  return entry.code.some(path =>
    filesUnder(resolve(packageDir, path)).some(file =>
      /\.(?:ts|tsx|mts|cts|js|mjs|cjs|css)$/u.test(file)
      && readFileSync(file, 'utf8').includes(marker)))
}

function checkUxContract(file, entry, { requireShortfall }) {
  const ux = entry.ux
  if (!isObject(ux)) {
    fail(file, '"ux" must be a mapping with "value", "retireBar", and (when officialCoverage is not missing) "officialShortfall"')
    return
  }
  readStringList(file, 'ux.value', ux.value)
  readStringList(file, 'ux.retireBar', ux.retireBar)
  if (requireShortfall) {
    readStringList(file, 'ux.officialShortfall', ux.officialShortfall)
  }
}

function checkRetirement(file, entry) {
  const retirement = entry.retirement
  if (!isObject(retirement)) {
    fail(file, 'retired entries need a "retirement" mapping with "reason" and "summary"')
    return
  }
  if (!['upstream-experience-parity', 'scope', 'replaced-local'].includes(retirement.reason)) {
    fail(file, '"retirement.reason" must be "upstream-experience-parity", "scope", or "replaced-local"')
  }
  if (!isNonEmptyString(retirement.summary)) {
    fail(file, '"retirement.summary" must explain why the enhancement is being removed')
  }
  if (retirement.reason === 'upstream-experience-parity') {
    if (entry.officialCoverage === 'missing') {
      fail(file, '"retirement.reason: upstream-experience-parity" requires officialCoverage partial or equivalent')
    }
    readStringList(file, 'retirement.parityEvidence', retirement.parityEvidence)
  }
}

for (const legacy of findLegacyLedgerEntries(root)) {
  fail(legacy, 'ledger entries must live inside <package>/upstream-ledger/, not the repository root')
}

for (const discovered of discoverLedgerEntries(root)) {
  const { absolute, relative: name, ...pkg } = discovered
  let entry
  try {
    entry = YAML.parse(readFileSync(absolute, 'utf8'))
  } catch (error) {
    fail(name, `invalid YAML: ${error instanceof Error ? error.message : String(error)}`)
    continue
  }
  if (!isObject(entry)) {
    fail(name, 'must contain a YAML mapping')
    continue
  }
  entries.push({ name, entry, pkg })

  if (pkg.ledgerRelative.includes('/')) {
    fail(name, 'entry files must live directly in <package>/upstream-ledger/<id>.yaml')
  }
  const currentVersions = currentVersionsFor(pkg)
  const expectedId = basename(name, '.yaml')
  if (entry.schema !== 2) fail(name, `"schema" must be 2 (got ${JSON.stringify(entry.schema)})`)
  if (entry.id !== expectedId) fail(name, `"id" must equal the file name ${expectedId}`)
  if (seenIds.has(entry.id)) fail(name, `duplicate id ${entry.id}`)
  seenIds.add(entry.id)
  if (!isNonEmptyString(entry.title)) fail(name, '"title" must be a non-empty string')
  if (!['workaround', 'feature-gap'].includes(entry.kind)) {
    fail(name, '"kind" must be "workaround" or "feature-gap"')
  }
  if (!['active', 'retired'].includes(entry.status)) {
    fail(name, '"status" must be "active" or "retired"')
    continue
  }
  if (!['missing', 'partial', 'equivalent'].includes(entry.officialCoverage)) {
    fail(name, '"officialCoverage" must be missing, partial, or equivalent')
  }
  if (!['keep', 'retire'].includes(entry.decision)) {
    fail(name, '"decision" must be "keep" or "retire"')
  }
  checkUxContract(name, entry, { requireShortfall: entry.status === 'active' && entry.officialCoverage !== 'missing' })

  if (entry.status === 'retired') {
    if (!isNonEmptyString(entry.retiredIn)) fail(name, 'retired entries need "retiredIn"')
    if (entry.decision !== 'retire') fail(name, 'retired entries need decision "retire"')
    if (!Array.isArray(entry.tests) || entry.tests.length !== 0) {
      fail(name, 'retired entries need "tests: []"; delete the feature tests together with the implementation')
    }
    checkRetirement(name, entry)
    continue
  }

  const targets = readStringList(name, 'targets', entry.targets)
  const verified = isObject(entry.verified) ? entry.verified : null
  if (verified === null) fail(name, '"verified" must be a mapping of target package to version')
  for (const target of targets) {
    const current = currentVersions.get(target)
    if (current === undefined) {
      fail(name, `target ${target} has no version pin in ${pinSourcesFor(pkg.key)}`)
      continue
    }
    if (verified !== null && !isNonEmptyString(verified[target])) {
      fail(name, `no verified version recorded for ${target}`)
      continue
    }
    if (verified !== null && verified[target] !== current) {
      fail(name, `${target} was verified at ${verified[target]} but types.config.json now has ${current}; review the probe and update the ledger`)
    }
  }

  readStringList(name, 'gap', entry.gap, { allowString: true })
  readStringList(name, 'evidence', entry.evidence)
  readStringList(name, 'retireWhen', entry.retireWhen)
  if (entry.assumptions !== undefined) readStringList(name, 'assumptions', entry.assumptions)
  if (entry.watch !== undefined) {
    if (!Array.isArray(entry.watch) || entry.watch.length === 0) {
      fail(name, '"watch" must be a non-empty list of rules')
    } else {
      entry.watch.forEach((rule, index) => {
        const prefix = `watch[${index}]`
        if (!isObject(rule) || !isNonEmptyString(rule.target)) {
          fail(name, `${prefix} needs a non-empty "target"`)
          return
        }
        if (!targets.includes(rule.target)) {
          fail(name, `${prefix}.target must be one of the entry's targets: ${rule.target}`)
        }
        const paths = rule.paths === undefined ? [] : readStringList(name, `${prefix}.paths`, rule.paths)
        const symbols = rule.symbols === undefined ? [] : readStringList(name, `${prefix}.symbols`, rule.symbols)
        if (paths.length === 0 && symbols.length === 0) {
          fail(name, `${prefix} needs at least one of "paths" or "symbols"`)
        }
      })
    }
  }

  if (!isObject(entry.probe)
    || !['automatic', 'manual'].includes(entry.probe.mode)
    || !isNonEmptyString(entry.probe.detail)) {
    fail(name, `"probe" needs mode "automatic" or "manual" and a non-empty detail string`)
  }

  const code = readStringList(name, 'code', entry.code)
  const codeExists = code.length > 0 && code.every(path => existsSync(resolve(pkg.dir, path)))
  if (code.length > 0) {
    for (const path of code) {
      if (!existsSync(resolve(pkg.dir, path))) fail(name, `code path does not exist relative to ${pkg.key}: ${path}`)
    }
    if (codeExists && !hasMarker(entry, pkg.dir)) {
      fail(name, `no source file carries the "@upstream-gap ${entry.id}" marker`)
    }
  }

  const tests = readStringList(name, 'tests', entry.tests)
  for (const path of tests) {
    if (!path.startsWith('tests/')) {
      fail(name, `test path must live under tests/ relative to ${pkg.key}: ${path}`)
      continue
    }
    const absolute = resolve(pkg.dir, path)
    if (!existsSync(absolute)) {
      fail(name, `test path does not exist relative to ${pkg.key}: ${path}`)
      continue
    }
    const testFiles = filesUnder(absolute).filter(file =>
      /\.(?:spec|test)\.(?:[cm]?[jt]sx?)$/u.test(file))
    if (testFiles.length === 0) {
      fail(name, `test path contains no test files: ${path}`)
    }
  }

  if (entry.decision !== 'keep') {
    fail(name, 'active entries need decision "keep"; delete the code in the same change and set status "retired" before choosing "retire"')
  }
  if (!isNonEmptyString(entry.keepReason)) {
    fail(name, 'active entries need "keepReason" explaining why the enhancement stays')
  }
  if (!isNonEmptyString(entry.recheckWhen)) {
    fail(name, 'active entries need "recheckWhen" describing the next re-evaluation condition')
  }
}

const active = entries.filter(({ entry }) => entry.status === 'active')
const retired = entries.filter(({ entry }) => entry.status === 'retired')

if (entries.length === 0) failures.push('upstream-ledger: no entry files found')
if (failures.length > 0) {
  for (const failure of failures) console.error(`upstream-ledger: ${failure}`)
  console.error(`upstream-ledger: ${failures.length} problem(s) found (${active.length} active, ${retired.length} retired)`)
  process.exit(1)
}

console.log(`upstream-ledger: ${active.length} active, ${retired.length} retired; verified against each package's version pins`)
for (const { entry, pkg } of active) {
  console.log(`  ${entry.id} (${pkg.key}): coverage=${entry.officialCoverage}, decision=${entry.decision}`)
}
