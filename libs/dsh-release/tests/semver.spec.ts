import { describe, expect, it } from 'vitest'
import { compareVersions, isDshVersionSupported, isValidVersion } from '../src/semver.ts'

describe('compareVersions', () => {
  it('orders stable and prerelease versions by semantic precedence', () => {
    expect(compareVersions('0.3.0-rc.1', '0.3.0-rc.2')).toBeLessThan(0)
    expect(compareVersions('0.3.0-rc.2', '0.3.0')).toBeLessThan(0)
    expect(compareVersions('0.4.0-alpha.1', '0.3.9')).toBeGreaterThan(0)
    expect(compareVersions('0.4.0-alpha.2', '0.4.0-alpha.10')).toBeLessThan(0)
    expect(compareVersions('0.4.0-alpha', '0.4.0-alpha.1')).toBeLessThan(0)
    expect(compareVersions('0.4.0-alpha.1+build.1', '0.4.0-alpha.1+build.2')).toBe(0)
  })

  it('rejects malformed versions', () => {
    expect(isValidVersion('0.3.0')).toBe(true)
    expect(isValidVersion('v0.3.0-rc.2')).toBe(true)
    expect(isValidVersion('0.3')).toBe(false)
    expect(isValidVersion('latest')).toBe(false)
    expect(() => compareVersions('not-a-version', '0.3.0')).toThrow(TypeError)
  })
})

describe('isDshVersionSupported', () => {
  it('matches exact and caret ranges with 0.x upper bounds', () => {
    expect(isDshVersionSupported('0.3.0-rc.2', '^0.3.0-rc.2')).toBe(true)
    expect(isDshVersionSupported('0.3.0-rc.3', '^0.3.0-rc.2')).toBe(true)
    expect(isDshVersionSupported('0.3.9', '^0.3.0-rc.2')).toBe(true)
    expect(isDshVersionSupported('0.4.0-alpha.1', '^0.3.0-rc.2')).toBe(false)
    expect(isDshVersionSupported('0.6.5', '^0.6.1')).toBe(true)
    expect(isDshVersionSupported('0.7.0', '^0.6.1')).toBe(false)
    expect(isDshVersionSupported('1.9.9', '^1.2.3')).toBe(true)
    expect(isDshVersionSupported('2.0.0', '^1.2.3')).toBe(false)
    expect(isDshVersionSupported('0.3.1', '0.3.1')).toBe(true)
    expect(isDshVersionSupported('0.3.2', '0.3.1')).toBe(false)
  })

  it('supports prerelease ranges for matching DSH prereleases', () => {
    expect(isDshVersionSupported('0.4.0-alpha.1', '^0.4.0-alpha.1')).toBe(true)
    expect(isDshVersionSupported('0.4.0-alpha.2', '^0.4.0-alpha.1')).toBe(true)
    expect(isDshVersionSupported('0.4.0-beta.0', '^0.4.0-alpha.1')).toBe(true)
    expect(isDshVersionSupported('0.4.0', '^0.4.0-alpha.1')).toBe(true)
    expect(isDshVersionSupported('0.4.0-alpha.0', '^0.4.0-alpha.1')).toBe(false)
    expect(isDshVersionSupported('0.5.0-alpha.1', '^0.4.0-alpha.1')).toBe(false)
  })

  it('treats invalid versions and ranges as unsupported', () => {
    expect(isDshVersionSupported('', '^0.3.0')).toBe(false)
    expect(isDshVersionSupported('not-a-version', '^0.3.0')).toBe(false)
    expect(isDshVersionSupported('0.3.0', '')).toBe(false)
    expect(isDshVersionSupported('0.3.0', '^not-a-range')).toBe(false)
  })
})
