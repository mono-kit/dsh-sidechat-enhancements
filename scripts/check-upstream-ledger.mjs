/**
 * Validate the upstream gap ledger and flag entries whose verified target
 * versions no longer match the versions pinned in types.config.json.
 *
 * The ledger records why a workaround or capability gap exists, where its
 * code lives, how to probe whether it is still needed, and the keep/retire
 * decision from the last review. A version mismatch fails this check so that
 * adapting to a new DSH / Side chat release includes reviewing the entries.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import YAML from 'yaml'

const root = resolve(import.meta.dirname, '..')
const ledgerDir = join(root, 'upstream-ledger')
const typesConfig = JSON.parse(readFileSync(join(root, 'types.config.json'), 'utf8'))
const currentVersions = new Map(typesConfig.packages.map(entry => [entry.package, entry.version]))

const failures = []
const entries = []

function fail(file, message) {
  failures.push(`${file}: ${message}`)
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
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

function filesUnder(path) {
  if (!existsSync(path)) return []
  if (statSync(path).isDirectory()) {
    const files = []
    for (const name of readdirSync(path)) files.push(...filesUnder(join(path, name)))
    return files
  }
  return [path]
}

function hasMarker(entry) {
  const marker = `@upstream-gap ${entry.id}`
  return entry.code.some(path =>
    filesUnder(resolve(root, path)).some(file =>
      /\.(?:ts|tsx|mts|cts|js|mjs|cjs|css)$/u.test(file)
      && readFileSync(file, 'utf8').includes(marker)))
}

for (const name of readdirSync(ledgerDir).sort()) {
  if (!name.endsWith('.yaml') || name.startsWith('_')) continue
  let entry
  try {
    entry = YAML.parse(readFileSync(join(ledgerDir, name), 'utf8'))
  } catch (error) {
    fail(name, `invalid YAML: ${error instanceof Error ? error.message : String(error)}`)
    continue
  }
  if (!isObject(entry)) {
    fail(name, 'must contain a YAML mapping')
    continue
  }
  entries.push({ name, entry })

  const expectedId = name.slice(0, -'.yaml'.length)
  if (entry.schema !== 1) fail(name, `"schema" must be 1 (got ${JSON.stringify(entry.schema)})`)
  if (entry.id !== expectedId) fail(name, `"id" must equal the file name ${expectedId}`)
  if (!isNonEmptyString(entry.title)) fail(name, '"title" must be a non-empty string')
  if (!['workaround', 'feature-gap'].includes(entry.kind)) {
    fail(name, '"kind" must be "workaround" or "feature-gap"')
  }
  if (!['active', 'retired'].includes(entry.status)) {
    fail(name, '"status" must be "active" or "retired"')
    continue
  }

  if (entry.status === 'retired') {
    if (!isNonEmptyString(entry.retiredIn)) fail(name, 'retired entries need "retiredIn"')
    continue
  }

  const targets = readStringList(name, 'targets', entry.targets)
  const verified = isObject(entry.verified) ? entry.verified : null
  if (verified === null) fail(name, '"verified" must be a mapping of target package to version')
  for (const target of targets) {
    const current = currentVersions.get(target)
    if (current === undefined) {
      fail(name, `target ${target} is missing from types.config.json`)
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

  if (!isObject(entry.probe)
    || !['automatic', 'manual'].includes(entry.probe.mode)
    || !isNonEmptyString(entry.probe.detail)) {
    fail(name, `"probe" needs mode "automatic" or "manual" and a non-empty detail string`)
  }

  const code = readStringList(name, 'code', entry.code)
  const codeExists = code.length > 0 && code.every(path => existsSync(resolve(root, path)))
  if (code.length > 0) {
    for (const path of code) {
      if (!existsSync(resolve(root, path))) fail(name, `code path does not exist: ${path}`)
    }
    if (codeExists && !hasMarker(entry)) {
      fail(name, `no source file carries the "@upstream-gap ${entry.id}" marker`)
    }
  }

  if (!['missing', 'partial', 'equivalent'].includes(entry.officialCoverage)) {
    fail(name, '"officialCoverage" must be missing, partial, or equivalent')
  }
  if (!['keep', 'retire'].includes(entry.decision)) {
    fail(name, '"decision" must be "keep" or "retire"')
  }
  if (entry.decision !== 'keep') {
    fail(name, 'active entries need decision "keep"; delete the code in the same change and set status "retired" before choosing "retire"')
  }
  if (entry.officialCoverage !== 'missing' && entry.decision === 'keep') {
    if (!isNonEmptyString(entry.keepReason)) {
      fail(name, '"keepReason" is required when officialCoverage is partial or equivalent and decision is keep')
    }
    if (!isNonEmptyString(entry.recheckWhen)) {
      fail(name, '"recheckWhen" is required when officialCoverage is partial or equivalent and decision is keep')
    }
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

console.log(`upstream-ledger: ${active.length} active, ${retired.length} retired; verified against types.config.json`)
for (const { entry } of active) {
  console.log(`  ${entry.id}: coverage=${entry.officialCoverage}, decision=${entry.decision}`)
}
