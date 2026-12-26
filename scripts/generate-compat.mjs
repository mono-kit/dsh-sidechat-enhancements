/**
 * Generate the runtime compat wiring from one hand-written manifest per package.
 *
 * Source of truth: packages/<name>/src/compat.manifest.ts
 *   export default defineDshCompatManifest({ host: { features: ... }, client: { features: ... } })
 *
 * Each feature gets its `mount` from the exported function carrying the matching
 * `@compat-feature <id>` JSDoc marker. Only the target runtime's own feature
 * modules are imported in the generated file, preserving Host/Client bundle
 * boundaries. Run with `--check` to fail when generated outputs are stale.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import ts from 'typescript'

const root = resolve(import.meta.dirname, '..')
const packagesRoot = join(root, 'packages')
const check = process.argv.includes('--check')
const errors = []
const outputs = []
const MANIFEST = 'src/compat.manifest.ts'

function toPosix(path) {
  return path.split(sep).join('/')
}

function fail(message) {
  errors.push(message)
}

function parseSource(file, text) {
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
}

function unwrap(node) {
  let current = node
  while (current !== undefined && (
    ts.isAsExpression(current) || ts.isTypeAssertionExpression(current)
    || ts.isParenthesizedExpression(current) || ts.isNonNullExpression(current)
    || (ts.isSatisfiesExpression?.(current) ?? false)
  )) current = current.expression
  return current
}

/** Evaluate the small literal subset allowed in a manifest; never execute imports. */
function evaluateManifest(node, file) {
  const value = unwrap(node)
  if (value === undefined) throw new Error(`${file}: manifest value is missing`)
  if (ts.isObjectLiteralExpression(value)) {
    const result = {}
    for (const property of value.properties) {
      if (ts.isPropertyAssignment(property)) {
        const name = ts.isIdentifier(property.name) || ts.isStringLiteral(property.name) ? property.name.text : undefined
        if (name === undefined) throw new Error(`${file}: unsupported manifest property name`)
        result[name] = evaluateManifest(property.initializer, file)
      } else if (ts.isShorthandPropertyAssignment(property)) {
        throw new Error(`${file}: shorthand manifest property ${property.name.text} is not supported; write a literal value`)
      } else {
        throw new Error(`${file}: only static manifest properties are supported`)
      }
    }
    return result
  }
  if (ts.isArrayLiteralExpression(value)) return value.elements.map(element => evaluateManifest(element, file))
  if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) return value.text
  if (ts.isNumericLiteral(value)) return Number(value.text)
  if (value.kind === ts.SyntaxKind.TrueKeyword) return true
  if (value.kind === ts.SyntaxKind.FalseKeyword) return false
  if (value.kind === ts.SyntaxKind.NullKeyword) return null
  if (ts.isIdentifier(value) && value.text === 'undefined') return undefined
  if (ts.isCallExpression(value)) {
    const callee = unwrap(value.expression)
    if (ts.isIdentifier(callee) && callee.text === 'defineDshCompatManifest' && value.arguments.length === 1) {
      return evaluateManifest(value.arguments[0], file)
    }
  }
  throw new Error(`${file}: manifest must use literal values (no runtime expressions)`)
}

function validateManifest(raw, file) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(`${file}: manifest must be an object`)
  const targets = {}
  for (const key of Object.keys(raw)) {
    if (key !== 'host' && key !== 'client') throw new Error(`${file}: unknown manifest section ${JSON.stringify(key)}`)
  }
  for (const target of ['host', 'client']) {
    const section = raw[target]
    if (section === undefined) continue
    if (section === null || typeof section !== 'object' || Array.isArray(section)) throw new Error(`${file}: ${target} must be an object`)
    for (const key of Object.keys(section)) {
      if (key !== 'features') throw new Error(`${file}: ${target} has unknown field ${JSON.stringify(key)}`)
    }
    if (section.features === null || typeof section.features !== 'object' || Array.isArray(section.features)) {
      throw new Error(`${file}: ${target}.features must be an object`)
    }
    targets[target] = {}
    for (const [id, feature] of Object.entries(section.features)) {
      if (!/^[a-z0-9][a-z0-9-]*$/u.test(id)) throw new Error(`${file}: invalid feature id ${JSON.stringify(id)}`)
      if (feature === null || typeof feature !== 'object' || Array.isArray(feature)) throw new Error(`${file}: feature ${id} must be an object`)
      for (const key of Object.keys(feature)) {
        if (key !== 'policy' && key !== 'requires' && key !== 'capabilities') {
          throw new Error(`${file}: feature ${id} field ${JSON.stringify(key)} is not supported in a manifest (mount is resolved from @compat-feature)`)
        }
      }
      if (feature.policy !== undefined && feature.policy !== 'optional' && feature.policy !== 'core') {
        throw new Error(`${file}: feature ${id} policy must be "optional" or "core"`)
      }
      if (feature.requires !== undefined && (!Array.isArray(feature.requires) || feature.requires.some(item => typeof item !== 'string' || item.length === 0))) {
        throw new Error(`${file}: feature ${id} requires must be an array of non-empty strings`)
      }
      const capabilities = feature.capabilities === undefined
        ? undefined
        : validateCapabilities(feature.capabilities, file, id)
      targets[target][id] = {
        ...(feature.policy === undefined ? {} : { policy: feature.policy }),
        ...(feature.requires === undefined ? {} : { requires: [...feature.requires] }),
        ...(capabilities === undefined ? {} : { capabilities }),
      }
    }
  }
  return targets
}

function validateCapabilities(value, file, id) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${file}: feature ${id} capabilities must be an object`)
  }
  const normalized = {}
  for (const [groupName, group] of Object.entries(value)) {
    if (groupName !== 'required' && groupName !== 'optional') {
      throw new Error(`${file}: feature ${id} capability group ${JSON.stringify(groupName)} is not supported`)
    }
    if (group === null || typeof group !== 'object' || Array.isArray(group)) {
      throw new Error(`${file}: feature ${id} capabilities.${groupName} must be an object`)
    }
    const shapes = {}
    for (const [path, methods] of Object.entries(group)) {
      if (typeof path !== 'string' || path.length === 0 || path.split('.').some(part => part.length === 0)) {
        throw new Error(`${file}: feature ${id} capability path must be a non-empty dot path`)
      }
      if (!Array.isArray(methods) || methods.some(method => typeof method !== 'string' || method.length === 0)) {
        throw new Error(`${file}: feature ${id} capability ${path} must list method names`)
      }
      shapes[path] = [...methods]
    }
    normalized[groupName] = shapes
  }
  return normalized
}

function parseManifest(file) {
  const sf = parseSource(file, readFileSync(file, 'utf8'))
  let expression
  for (const statement of sf.statements) {
    if (ts.isExportAssignment(statement) && !statement.isExportEquals) expression = statement.expression
  }
  if (expression === undefined) throw new Error(`${file}: expected an export default manifest`)
  return validateManifest(evaluateManifest(expression, file), file)
}

function sourceFiles(directory) {
  if (!existsSync(directory)) return []
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/u.test(entry.name) && !entry.name.endsWith('.d.ts') ? [path] : []
  })
}

function markerOf(node) {
  for (const tag of ts.getJSDocTags(node)) {
    if (tag.tagName.text !== 'compat-feature') continue
    const comment = typeof tag.comment === 'string' ? tag.comment.trim().split(/\s+/u)[0] : ''
    if (comment !== '') return comment
  }
  return undefined
}

function collectMarkers(packageDir) {
  const markers = new Map()
  for (const file of sourceFiles(join(packageDir, 'src'))) {
    const sf = parseSource(file, readFileSync(file, 'utf8'))
    let markerCount = 0
    for (const statement of sf.statements) {
      if (!ts.isFunctionDeclaration(statement) || statement.name === undefined) continue
      const id = markerOf(statement)
      if (id === undefined) continue
      markerCount += 1
      if (!statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
        fail(`${toPosix(relative(root, file))}: @compat-feature ${id} must be on an exported function`)
        continue
      }
      if (markers.has(id)) {
        const earlier = markers.get(id)
        fail(`${toPosix(relative(root, file))}: duplicate @compat-feature ${id} (also ${earlier.file})`)
        continue
      }
      const relativeFile = toPosix(relative(packageDir, file))
      const target = relativeFile.startsWith('src/client/') ? 'client' : 'host'
      markers.set(id, { id, file: toPosix(relative(root, file)), packageFile: relativeFile, exportName: statement.name.text, target })
    }
    const rawMarkers = sf.text.match(/@compat-feature\s+[a-z0-9-]+/gu) ?? []
    if (rawMarkers.length !== markerCount) {
      fail(`${toPosix(relative(root, file))}: every @compat-feature marker must be on an exported function declaration`)
    }
  }
  return markers
}

function quote(value) {
  return JSON.stringify(value)
}

function generateTargetFile(packageDir, target, features, markers) {
  const output = target === 'host'
    ? join(packageDir, 'src', 'compat.host.ts')
    : join(packageDir, 'src', 'client', 'compat.client.ts')
  const outputDir = dirname(output)
  const importsByFile = new Map()
  const featureLines = []

  for (const [id, feature] of Object.entries(features)) {
    const marker = markers.get(id)
    if (marker === undefined) {
      fail(`${toPosix(relative(root, packageDir))}/${MANIFEST}: feature ${id} has no exported @compat-feature ${id} marker`)
      continue
    }
    if (marker.target !== target) {
      fail(`${toPosix(relative(root, packageDir))}/${MANIFEST}: feature ${id} is declared in ${target} but its marker is in ${marker.packageFile} (${marker.target})`)
      continue
    }
    const absoluteTarget = join(packageDir, marker.packageFile)
    let specifier = toPosix(relative(outputDir, absoluteTarget))
    if (!specifier.startsWith('.')) specifier = `./${specifier}`
    const names = importsByFile.get(specifier) ?? new Set()
    names.add(marker.exportName)
    importsByFile.set(specifier, names)
    const fields = [`mount: ${marker.exportName}`]
    if (feature.policy !== undefined) fields.unshift(`policy: ${quote(feature.policy)}`)
    if (feature.requires !== undefined) fields.push(`requires: [${feature.requires.map(quote).join(', ')}]`)
    if (feature.capabilities !== undefined) fields.push(`capabilities: ${JSON.stringify(feature.capabilities)}`)
    featureLines.push(`    ${quote(id)}: { ${fields.join(', ')} },`)
  }

  const importLines = []
  for (const [specifier, names] of [...importsByFile.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    importLines.push(`import { ${[...names].sort().join(', ')} } from '${specifier}'`)
  }
  const content = [
    '// Generated by scripts/generate-compat.mjs from src/compat.manifest.ts. Do not edit by hand.',
    "import { defineCompat } from '@monozx/dsh-compat'",
    ...importLines,
    '',
    'export const compat = defineCompat<any>({',
    '  features: {',
    ...featureLines,
    '  },',
    '})',
    '',
  ].join('\n')
  return { output, content }
}

for (const entry of readdirSync(packagesRoot, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  const packageDir = join(packagesRoot, entry.name)
  const manifestFile = join(packageDir, MANIFEST)
  if (!existsSync(manifestFile)) continue
  const relManifest = toPosix(relative(root, manifestFile))
  let targets
  try {
    targets = parseManifest(manifestFile)
  } catch (error) {
    fail(`${relManifest}: ${error instanceof Error ? error.message : String(error)}`)
    continue
  }
  const markers = collectMarkers(packageDir)
  const declared = new Set()
  for (const [target, features] of Object.entries(targets)) {
    for (const id of Object.keys(features)) {
      if (declared.has(id)) fail(`${relManifest}: feature ${id} is declared more than once (host/client ids must be unique)`)
      declared.add(id)
    }
    outputs.push(generateTargetFile(packageDir, target, features, markers))
  }
  for (const marker of markers.values()) {
    if (!declared.has(marker.id)) fail(`${marker.file}: @compat-feature ${marker.id} is not declared in ${relManifest}`)
  }
  // Remove a stale generated half when a manifest drops that runtime.
  for (const target of ['host', 'client']) {
    if (targets[target] !== undefined) continue
    const stale = target === 'host'
      ? join(packageDir, 'src', 'compat.host.ts')
      : join(packageDir, 'src', 'client', 'compat.client.ts')
    if (existsSync(stale) && !check) rmSync(stale)
  }
}

for (const { output, content } of outputs) {
  const relOutput = toPosix(relative(root, output))
  const previous = existsSync(output) ? readFileSync(output, 'utf8') : undefined
  if (previous === content) continue
  if (check) {
    fail(`${relOutput}: generated compat file is stale; run pnpm run gen:compat`)
    continue
  }
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, content, 'utf8')
  console.log(`compat: generated ${relOutput}`)
}

if (errors.length > 0) {
  for (const message of errors) console.error(`compat: ${message}`)
  process.exit(1)
}
if (outputs.length === 0) console.log('compat: no plugin manifests found')
else if (!check) console.log(`compat: ${outputs.length} generated file(s) verified`)
