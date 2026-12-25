import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { wrappedEntry } from '../src/build.ts'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), 'dsh-compat-build-'))
  roots.push(root)
  mkdirSync(join(root, 'src', 'client'), { recursive: true })
  writeFileSync(join(root, 'src', 'index.ts'), 'export function apply() {}\n')
  writeFileSync(join(root, 'src', 'client', 'index.ts'), 'export function apply() {}\n')
  return root
}

describe('wrappedEntry', () => {
  it('generates a host entry that wraps only the named apply export', () => {
    const root = fixture()
    const generated = wrappedEntry('src/index.ts', { target: 'host', root })
    expect(generated).toBe(join(root, '.cache', 'dsh-compat-entry', 'host', 'index.ts'))
    const source = readFileSync(generated, 'utf8')
    expect(source).toContain("import { wrapDshContext } from '@monozx/dsh-compat'")
    expect(source).toContain('export * from "../../../src/index.ts"')
    expect(source).toContain('original.apply(wrapDshContext(ctx), config)')
  })

  it('uses separate cache locations for host and client entries', () => {
    const root = fixture()
    const host = wrappedEntry('src/index.ts', { target: 'host', root })
    const client = wrappedEntry('src/client/index.ts', { target: 'client', root })
    expect(client).not.toBe(host)
    expect(client).toContain(`${join('.cache', 'dsh-compat-entry', 'client')}`)
    expect(readFileSync(client, 'utf8')).toContain('../../../src/client/index.ts')
  })
})
