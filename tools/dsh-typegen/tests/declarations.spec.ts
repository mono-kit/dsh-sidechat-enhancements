import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { copyDeclarationClosure, declarationEntry, specifier } from '../src/index.js'

const temporary: string[] = []

afterEach(async () => {
  await Promise.all(temporary.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
})

describe('declaration helpers', () => {
  it('resolves declaration entries through exports objects and arrays', () => {
    expect(declarationEntry('types.d.ts')).toBe('types.d.ts')
    expect(declarationEntry({ import: './x.js', types: './x.d.ts' })).toBe('./x.d.ts')
    expect(declarationEntry([{ types: './fallback.d.ts' }])).toBe('./fallback.d.ts')
    expect(declarationEntry({ default: { types: './nested.d.ts' } })).toBe('./nested.d.ts')
    expect(declarationEntry({})).toBeUndefined()
    expect(declarationEntry(null)).toBeUndefined()
  })

  it('builds extensionless relative specifiers', () => {
    expect(specifier('/pkg/index.d.ts', '/pkg/node_modules/@scope/x/lib/a.d.ts')).toBe('node_modules/@scope/x/lib/a')
    expect(specifier('/pkg/gen/index.d.ts', '/pkg/node_modules/x/types/index.d.mts')).toBe('../node_modules/x/types/index')
  })

  it('copies declaration closures and rewrites .ts import specifiers', async () => {
    const base = await mkdtemp(join(tmpdir(), 'dsh-typegen-decl-'))
    temporary.push(base)
    const source = join(base, 'source')
    const destination = join(base, 'destination')
    await mkdir(join(source, 'sub'), { recursive: true })
    await writeFile(join(source, 'package.json'), '{"name":"fixture","version":"1.0.0"}')
    await writeFile(join(source, 'sub', 'child.d.ts'), 'export interface Child { ok: true }\n')
    await writeFile(join(source, 'index.d.ts'), "import type { Child } from './sub/child.ts'\nexport type { Child }\n")
    await writeFile(join(source, 'ignored.js'), 'not copied')
    await copyDeclarationClosure(source, destination)
    expect(await readFile(join(destination, 'sub', 'child.d.ts'), 'utf8')).toContain('export interface Child')
    expect(await readFile(join(destination, 'index.d.ts'), 'utf8')).toContain("from './sub/child'")
    expect(await readFile(join(destination, 'package.json'), 'utf8')).toContain('fixture')
    await expect(readFile(join(destination, 'ignored.js'), 'utf8')).rejects.toThrow()
  })
})
