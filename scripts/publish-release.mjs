#!/usr/bin/env node
/**
 * Publish the package identified by one release tag, then verify its npm
 * dist-tags and a clean registry install. Authentication is left to the caller:
 * locally npm prompts for 2FA; in GitHub Actions npm exchanges the OIDC token.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { discoverReleasePackages, parseReleaseTag } from './release-packages.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const REGISTRY = 'https://registry.npmjs.org'

/**
 * The tarball filename pnpm produces for a scoped package version.
 * @param name - package name, with or without an npm scope.
 * @param version - package version.
 * @returns filename inside the pack destination.
 */
export function tarballName(name, version) {
  return `${name.replace(/^@/u, '').replaceAll('/', '-')}-${version}.tgz`
}

/**
 * Derive a package's DSH line dist-tag from support.json's DSH baseline.
 * @param baseline - DSH version or major.minor line.
 * @returns npm dist-tag such as dsh-0.3.
 */
export function distTagFromBaseline(baseline) {
  const match = /^v?(\d+)\.(\d+)(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/u.exec(String(baseline).trim())
  if (match === null) throw new Error(`invalid DSH baseline: ${String(baseline)}`)
  return `dsh-${Number(match[1])}.${Number(match[2])}`
}

/**
 * npm dist-tag used for a package version. Prereleases publish to their
 * prerelease identifier channel (for example 0.1.1-alpha.0 -> alpha).
 * @param version - semantic version from package.json.
 * @returns the npm tag to pass to publish and verify.
 */
export function npmTagForVersion(version) {
  const match = /^\d+\.\d+\.\d+-([0-9A-Za-z-]+)(?:\.[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/u.exec(String(version))
  return match === null ? 'latest' : match[1]
}

function encodedPackageName(name) {
  return name.replace('/', '%2F')
}

async function registryVersionExists(name, version, fetchImpl = fetch, registry = REGISTRY) {
  const response = await fetchImpl(`${registry}/${encodedPackageName(name)}/${encodeURIComponent(version)}`, {
    headers: { accept: 'application/json', 'cache-control': 'no-cache' },
  })
  if (response.status === 200) return true
  if (response.status === 404) return false
  throw new Error(`npm registry returned ${response.status} while checking ${name}@${version}`)
}

async function registryDistTags(name, fetchImpl = fetch, registry = REGISTRY) {
  const response = await fetchImpl(`${registry}/${encodedPackageName(name)}`, {
    headers: { accept: 'application/json', 'cache-control': 'no-cache' },
  })
  if (response.status !== 200) {
    throw new Error(`npm registry returned ${response.status} while reading ${name} dist-tags`)
  }
  const document = await response.json()
  return document['dist-tags'] ?? {}
}

async function waitFor(check, label, timeoutMs = 300_000, intervalMs = 5_000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (await check()) return
    if (Date.now() >= deadline) throw new Error(`timed out waiting for ${label}`)
    await new Promise(resolvePromise => { setTimeout(resolvePromise, intervalMs) })
  }
}

function run(command, args, options = {}) {
  const { cwd = ROOT, env = process.env } = options
  console.log(`\n$ ${command} ${args.join(' ')}`)
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' })
  if (result.error !== undefined) throw result.error
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} exited with ${String(result.status ?? 'signal')}`)
}

function tagReleaseScript(packageInfo) {
  const script = join(packageInfo.absoluteDir, 'scripts', 'tag-release.mjs')
  return existsSync(script) ? script : undefined
}

function dshTagForPackage(packageInfo) {
  const support = JSON.parse(readFileSync(join(packageInfo.absoluteDir, 'support.json'), 'utf8'))
  return distTagFromBaseline(support?.dsh?.baseline)
}

async function verifyRegistryTags(packageInfo, version, publishTag) {
  const tagScript = publishTag === 'latest' ? tagReleaseScript(packageInfo) : undefined
  const dshTag = tagScript === undefined ? undefined : dshTagForPackage(packageInfo)
  await waitFor(async () => {
    const tags = await registryDistTags(packageInfo.name)
    return tags[publishTag] === version
      && (publishTag === 'latest' || tags.latest !== version)
      && (dshTag === undefined || tags[dshTag] === version)
  }, dshTag === undefined
    ? `${packageInfo.name}@${version} to carry ${publishTag}`
    : `${packageInfo.name}@${version} to carry latest and ${dshTag}`)
}

async function verifyCleanInstall(packageInfo) {
  const directory = mkdtempSync(join(tmpdir(), 'dsh-release-install-'))
  try {
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ name: 'dsh-release-install-check', private: true, type: 'module' }))
    run('npm', [
      'install',
      `${packageInfo.name}@${packageInfo.version}`,
      '--no-audit',
      '--no-fund',
      '--ignore-scripts',
      '--cache', join(directory, '.npm-cache'),
      '--registry', REGISTRY,
    ], { cwd: directory })

    const probe = [
      "import { readFileSync } from 'node:fs'",
      `const name = ${JSON.stringify(packageInfo.name)}`,
      `const expected = ${JSON.stringify(packageInfo.version)}`,
      "const manifest = JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8'))",
      "if (manifest.version !== expected) throw new Error(`${name}: expected ${expected}, installed ${manifest.version}`)",
      'await import(name)',
      "console.log('release install check passed for', name)",
    ].join('\n')
    run(process.execPath, ['--input-type=module', '--eval', probe], { cwd: directory })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

function usage() {
  return [
    'Usage: node scripts/publish-release.mjs <package>@<version> [--dry-run] [--skip-install-check]',
    '',
    'Publishes the tagged package version if missing from npm, runs any package',
    'tag-release script, verifies its dist-tags, and checks a clean npm install.',
    '',
  ].join('\n')
}

function parseArguments(argv) {
  const args = argv.filter(arg => arg !== '--')
  if (args.includes('--help') || args.includes('-h')) return { help: true }
  const unknown = args.filter(arg => arg.startsWith('--') && arg !== '--dry-run' && arg !== '--skip-install-check')
  if (unknown.length > 0) throw new Error(`unknown option: ${unknown[0]}`)
  const positional = args.filter(arg => !arg.startsWith('--'))
  if (positional.length !== 1) throw new Error(usage())
  return {
    help: false,
    tag: positional[0],
    dryRun: args.includes('--dry-run'),
    skipInstallCheck: args.includes('--skip-install-check'),
  }
}

async function main(argv = process.argv.slice(2)) {
  const options = parseArguments(argv)
  if (options.help === true) {
    process.stdout.write(usage())
    return
  }
  const packages = discoverReleasePackages(ROOT)
  const { packageInfo, version } = parseReleaseTag(options.tag, packages)
  const publishTag = npmTagForVersion(version)
  const alreadyPublished = await registryVersionExists(packageInfo.name, version)
  const tagScript = tagReleaseScript(packageInfo)

  if (options.dryRun) {
    console.log(`${packageInfo.name}@${version}: ${alreadyPublished ? 'already published' : 'would publish'} from ${packageInfo.directory}`)
    console.log(`would use npm dist-tag: ${publishTag}`)
    if (tagScript !== undefined && publishTag === 'latest') console.log(`would run ${packageInfo.directory}/scripts/tag-release.mjs`)
    console.log(`would verify registry dist-tags${tagScript === undefined || publishTag !== 'latest' ? '' : ` including ${dshTagForPackage(packageInfo)}`}`)
    if (!options.skipInstallCheck) console.log('would verify a clean npm install and import of the tagged package')
    return
  }

  if (alreadyPublished) {
    console.log(`already published: ${packageInfo.name}@${version}`)
  } else {
    const packDirectory = mkdtempSync(join(tmpdir(), 'dsh-release-packs-'))
    try {
      console.log(`\n=== publishing ${packageInfo.name}@${version} ===`)
      run('pnpm', ['pack', '--pack-destination', packDirectory], { cwd: packageInfo.absoluteDir })
      const tarball = join(packDirectory, tarballName(packageInfo.name, version))
      if (!existsSync(tarball)) throw new Error(`pnpm pack did not create ${tarball}`)
      run('npm', ['publish', tarball, '--access', 'public', '--tag', publishTag])
      await waitFor(
        () => registryVersionExists(packageInfo.name, version),
        `${packageInfo.name}@${version} to appear on the registry`,
      )
    } finally {
      rmSync(packDirectory, { recursive: true, force: true })
    }
  }

  if (tagScript !== undefined && publishTag === 'latest') run(process.execPath, [tagScript], { cwd: ROOT })
  await verifyRegistryTags(packageInfo, version, publishTag)
  if (!options.skipInstallCheck) await verifyCleanInstall(packageInfo)
  console.log(`\nrelease verification passed for ${packageInfo.name}@${version}`)
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`publish-release: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  })
}
