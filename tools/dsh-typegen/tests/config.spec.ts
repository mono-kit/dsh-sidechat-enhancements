import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { readConfig } from '../src/index.js'

const temporary: string[] = []

async function configFile(contents: unknown): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-typegen-config-'))
  temporary.push(dir)
  const file = join(dir, 'types.config.json')
  await writeFile(file, typeof contents === 'string' ? contents : JSON.stringify(contents))
  return file
}

afterEach(async () => {
  await Promise.all(temporary.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
})

describe('readConfig', () => {
  it('reads a valid per-package config', async () => {
    const config = await readConfig(await configFile({
      packages: [{ package: '@deepseek-ai/dsh-session-title', version: '0.4.0-alpha.1', files: ['lib/types/index.d.ts'] }],
    }))
    expect(config.packages).toEqual([{
      package: '@deepseek-ai/dsh-session-title', version: '0.4.0-alpha.1', files: ['lib/types/index.d.ts'],
    }])
  })

  it('rejects missing packages, versions, files and unsafe paths', async () => {
    await expect(readConfig(await configFile({}))).rejects.toThrow('packages[] must be a non-empty array')
    await expect(readConfig(await configFile({ packages: [{ package: '', version: '1', files: ['a.d.ts'] }] })))
      .rejects.toThrow('package must be a non-empty string')
    await expect(readConfig(await configFile({ packages: [{ package: 'p', version: '', files: ['a.d.ts'] }] })))
      .rejects.toThrow('version is required')
    await expect(readConfig(await configFile({ packages: [{ package: 'p', version: '1', files: [] }] })))
      .rejects.toThrow('files[] must be a non-empty array')
    await expect(readConfig(await configFile({ packages: [{ package: 'p', version: '1', files: ['../secret.d.ts'] }] })))
      .rejects.toThrow('invalid file')
    await expect(readConfig(await configFile('{ broken'))).rejects.toThrow()
  })
})
