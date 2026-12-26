import { describe, expect, it } from 'vitest'
import { readDshVersion } from '../src/index.ts'

const ctx = (value: unknown) => ({ get: (name: string) => name === 'modules' ? value : undefined })

describe('readDshVersion', () => {
  it('reads the trimmed modules manifest release version', () => {
    expect(readDshVersion(ctx({ manifest: { release: { version: ' 0.4.0-alpha.1 ' } } }))).toBe('0.4.0-alpha.1')
  })

  it('returns undefined for absent, malformed or throwing readers', () => {
    expect(readDshVersion(ctx(undefined))).toBeUndefined()
    expect(readDshVersion(ctx({ manifest: {} }))).toBeUndefined()
    expect(readDshVersion(ctx({ manifest: { release: { version: 123 } } }))).toBeUndefined()
    expect(readDshVersion({ get: () => { throw new Error('closed') } })).toBeUndefined()
  })
})
