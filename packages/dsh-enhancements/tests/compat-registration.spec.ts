/** Every marked manager feature entry point must be registered in the compat declaration. */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compat } from '../src/client/compat.client.ts'

const SOURCE_ROOT = join(import.meta.dirname, '..', 'src')

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/u.test(entry.name) ? [path] : []
  })
}

function markedFeatures(files: string[]): string[] {
  const ids = new Set<string>()
  for (const file of files) {
    for (const match of readFileSync(file, 'utf8').matchAll(/@compat-feature\s+([a-z0-9-]+)/gu)) {
      ids.add(match[1] as string)
    }
  }
  return [...ids].sort()
}

describe('compat registration completeness', () => {
  it('registers every @compat-feature entry point in the manager compat declaration', () => {
    expect(markedFeatures(sourceFiles(SOURCE_ROOT))).toEqual(Object.keys(compat.features).sort())
  })
})
