import { describe, expect, it } from 'vitest'
import {
  DSH_BASELINE,
  SUPPORTED_DSH_RANGE,
  isDshVersionSupported,
  readDshVersion,
} from '../src/client/dsh-version.ts'

describe('readDshVersion', () => {
  it('reads the Host release advertised by the client modules service', () => {
    const ctx = {
      get: (name: string) => name === 'modules'
        ? { manifest: { release: { version: '0.4.0-alpha.1' } } }
        : undefined,
    }
    expect(readDshVersion(ctx)).toBe('0.4.0-alpha.1')
  })

  it('returns undefined when the release is absent, malformed or the read throws', () => {
    expect(readDshVersion({ get: () => undefined })).toBeUndefined()
    expect(readDshVersion({ get: () => ({ manifest: { release: {} } }) })).toBeUndefined()
    expect(readDshVersion({ get: () => ({ manifest: { release: { version: 42 } } }) })).toBeUndefined()
    expect(readDshVersion({ get: () => { throw new Error('no modules') } })).toBeUndefined()
  })
})

describe('isDshVersionSupported', () => {
  it('accepts the configured caret line and rejects other release lines', () => {
    expect(DSH_BASELINE).toBe('0.3.0-rc.2')
    expect(SUPPORTED_DSH_RANGE).toBe('^0.3.0-rc.2')
    expect(isDshVersionSupported('0.3.0-rc.2')).toBe(true)
    expect(isDshVersionSupported('0.3.0-rc.5')).toBe(true)
    expect(isDshVersionSupported('0.3.0')).toBe(true)
    expect(isDshVersionSupported('0.3.9')).toBe(true)
    expect(isDshVersionSupported('0.3.0-rc.1')).toBe(false)
    expect(isDshVersionSupported('0.2.9')).toBe(false)
    expect(isDshVersionSupported('0.4.0-alpha.1')).toBe(false)
    expect(isDshVersionSupported('0.4.0')).toBe(false)
    expect(isDshVersionSupported('not-a-version')).toBe(false)
  })

  it('supports an exact version and rejects malformed ranges', () => {
    expect(isDshVersionSupported('0.3.0-rc.2', '0.3.0-rc.2')).toBe(true)
    expect(isDshVersionSupported('0.3.0-rc.3', '0.3.0-rc.2')).toBe(false)
    expect(isDshVersionSupported('0.3.0', '^not-a-range')).toBe(false)
    expect(isDshVersionSupported('', '^0.3.0-rc.2')).toBe(false)
  })
})
