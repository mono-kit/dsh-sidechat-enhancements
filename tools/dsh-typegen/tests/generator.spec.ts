import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type CliOptions, layoutFor, runGenerator } from '../src/index.js'

vi.mock('node:child_process', () => ({ spawnSync: vi.fn() }))

const spawnSyncMock = vi.mocked(spawnSync)
const temporary: string[] = []

interface Call {
  readonly command: string
  readonly args: readonly string[]
  readonly cwd: string | undefined
  readonly cache: string | undefined
}

let calls: Call[] = []

function writeModule(workDir: string, name: string, version: string, declaration: string): void {
  const root = join(workDir, 'node_modules', ...name.split('/'))
  mkdirSync(root, { recursive: true })
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name, version, types: 'index.d.ts' }))
  writeFileSync(join(root, 'index.d.ts'), declaration)
}

function installModules(workDir: string): void {
  writeModule(workDir, '@scope/dummy', '1.0.0', 'export type Dummy = string\n')
  writeModule(
    workDir,
    '@deepseek-ai/dsh-typert-protocol',
    '1.0.0',
    'export type RemoteResult<T> = { ok: true; value: T }\nexport type TypertRemoteNamespaceMap = Record<string, never>\n',
  )
}

function mockNpm(options: { ciStatus?: number } = {}): void {
  spawnSyncMock.mockImplementation(((
    command: string,
    args: readonly string[],
    spawnOptions: { cwd?: string; env?: NodeJS.ProcessEnv },
  ) => {
    const cwd = spawnOptions.cwd ?? ''
    calls.push({ command, args: [...args], cwd, cache: spawnOptions.env?.npm_config_cache })
    if (args[0] === 'install') {
      writeFileSync(join(cwd, 'package-lock.json'), JSON.stringify({ name: 'dsh-types-work', lockfileVersion: 3, packages: {} }, null, 2))
      installModules(cwd)
      return { status: 0, error: undefined }
    }
    if (args[0] === 'ci') {
      if (!existsSync(join(cwd, 'package-lock.json')) || (options.ciStatus ?? 0) !== 0) {
        return { status: options.ciStatus ?? 1, error: undefined }
      }
      installModules(cwd)
      return { status: 0, error: undefined }
    }
    return { status: 1, error: undefined }
  }) as never)
}

function fixture(): { packageDir: string; layout: ReturnType<typeof layoutFor> } {
  const packageDir = mkdtempSync(join(tmpdir(), 'dsh-typegen-generator-'))
  temporary.push(packageDir)
  writeFileSync(join(packageDir, 'types.config.json'), JSON.stringify({
    packages: [{ package: '@scope/dummy', version: '1.0.0', files: ['index.d.ts'] }],
  }, null, 2))
  return { packageDir, layout: layoutFor(packageDir) }
}

function options(packageDir: string, overrides: Partial<CliOptions> = {}): CliOptions {
  return { packageDir, check: false, force: false, updateLock: false, help: false, ...overrides }
}

function hash(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

beforeEach(() => {
  calls = []
  spawnSyncMock.mockReset()
})

afterEach(() => {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('runGenerator lockfile', () => {
  it('creates types.lock.json explicitly and uses npm ci for normal generation', async () => {
    const { packageDir, layout } = fixture()
    mockNpm()

    expect(await runGenerator(options(packageDir, { updateLock: true }))).toBe(0)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({
      command: process.platform === 'win32' ? 'npm.cmd' : 'npm',
      args: ['install', '--ignore-scripts', '--no-audit', '--no-fund'],
      cwd: layout.workDir,
      cache: layout.npmCache,
    })
    const lock = readFileSync(layout.lockFile, 'utf8')
    expect(JSON.parse(lock)).toMatchObject({ name: 'dsh-types-work', lockfileVersion: 3 })
    const manifest = JSON.parse(readFileSync(layout.manifestFile, 'utf8')) as { generatorVersion: number; lockHash: string }
    expect(manifest.generatorVersion).toBe(5)
    expect(manifest.lockHash).toBe(hash(lock))
    expect(existsSync(join(layout.typesDir, '@scope/dummy', 'index.d.ts'))).toBe(true)

    calls = []
    expect(await runGenerator(options(packageDir))).toBe(0)
    expect(calls).toHaveLength(0)

    expect(await runGenerator(options(packageDir, { check: true, force: true }))).toBe(0)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.args).toEqual(['ci', '--ignore-scripts', '--no-audit', '--no-fund'])
    expect(readFileSync(join(layout.workDir, 'package-lock.json'), 'utf8')).toBe(lock)
  })

  it('requires an explicit refresh when the lockfile is missing', async () => {
    const { packageDir, layout } = fixture()
    mockNpm()
    await expect(runGenerator(options(packageDir))).rejects.toThrow('types.lock.json is missing')
    expect(existsSync(layout.lockFile)).toBe(false)
    expect(calls).toHaveLength(0)
  })

  it('makes npm ci failures actionable when pins drift from the lockfile', async () => {
    const { packageDir } = fixture()
    mockNpm()
    await runGenerator(options(packageDir, { updateLock: true }))
    calls = []
    mockNpm({ ciStatus: 1 })
    await expect(runGenerator(options(packageDir, { force: true })))
      .rejects.toThrow(/npm ci failed.*--update-lock/)
    expect(calls[0]?.args[0]).toBe('ci')
  })

  it('invalidates up-to-date types when the committed lockfile changes', async () => {
    const { packageDir, layout } = fixture()
    mockNpm()
    await runGenerator(options(packageDir, { updateLock: true }))
    writeFileSync(layout.lockFile, `${readFileSync(layout.lockFile, 'utf8')}\n`)
    calls = []
    expect(await runGenerator(options(packageDir))).toBe(0)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.args[0]).toBe('ci')
  })

  it('does not permit check and lock refresh together', async () => {
    const { packageDir } = fixture()
    mockNpm()
    await expect(runGenerator(options(packageDir, { check: true, updateLock: true })))
      .rejects.toThrow('--check cannot be combined with --update-lock')
    expect(calls).toHaveLength(0)
  })
})
