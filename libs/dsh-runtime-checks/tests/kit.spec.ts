import { describe, expect, it } from 'vitest'
import {
  CAPABILITY_UNSUPPORTED,
  errorMessage,
  evaluateCapabilities,
  formatCapabilityFailures,
  guardAsync,
  guardSync,
  methodsCheck,
  missingMethods,
} from '../src/index.ts'

describe('evaluateCapabilities', () => {
  it('accepts true and void checks', () => {
    const report = evaluateCapabilities({ first: () => true, second: () => undefined })
    expect(report).toEqual({ supported: true, failures: [] })
  })

  it('collects false, string, and thrown failures in declaration order', () => {
    const report = evaluateCapabilities({
      absent: () => false,
      renamed: () => 'method refresh moved to refreshScoped',
      broken: () => { throw new Error('shape changed') },
    })
    expect(report.supported).toBe(false)
    if (report.supported) return
    expect(report.failures).toEqual([
      { capability: 'absent', reason: CAPABILITY_UNSUPPORTED },
      { capability: 'renamed', reason: 'method refresh moved to refreshScoped' },
      { capability: 'broken', reason: 'shape changed' },
    ])
  })

  it('never lets a probe throw', () => {
    const report = evaluateCapabilities({ throws: () => { throw 'plain failure' } })
    expect(report.supported).toBe(false)
    if (!report.supported) expect(report.failures[0]?.reason).toBe('plain failure')
  })
})

describe('method checks', () => {
  it('lists absent and non-function members', () => {
    expect(missingMethods({ a: () => 1, b: 2 }, ['a', 'b', 'c'])).toEqual(['b', 'c'])
    expect(missingMethods(null, ['a'])).toEqual(['a'])
    expect(missingMethods(undefined, ['a'])).toEqual(['a'])
  })

  it('produces a readable reason', () => {
    const check = methodsCheck('slots', { register() {} }, ['register', 'inject'])
    expect(check()).toBe('slots is missing methods: inject')
    expect(methodsCheck('slots', null, ['register', 'inject'])()).toBe('slots is missing methods: register, inject')
  })
})

describe('guards and formatting', () => {
  it('captures synchronous throws', () => {
    expect(guardSync(() => 42)).toEqual({ ok: true, value: 42 })
    expect(guardSync(() => { throw new Error('nope') })).toEqual({ ok: false, error: 'nope' })
  })

  it('captures asynchronous rejections', async () => {
    await expect(guardAsync(async () => 'ok')).resolves.toEqual({ ok: true, value: 'ok' })
    await expect(guardAsync(async () => { throw new TypeError('bad call') })).resolves.toEqual({ ok: false, error: 'bad call' })
  })

  it('formats failures and error messages', () => {
    const report = evaluateCapabilities({ slots: () => 'missing register' })
    expect(formatCapabilityFailures(report, 'install guide')).toBe('install guide: slots (missing register)')
    const multiple = evaluateCapabilities({ first: () => 'one', second: () => false })
    expect(formatCapabilityFailures(multiple, 'plugin')).toBe('plugin: first (one); second (required API is unavailable)')
    expect(formatCapabilityFailures({ supported: true, failures: [] })).toBe('')
    expect(errorMessage(new Error(''))).toBe('Error')
    expect(errorMessage('')).toBe('unknown error')
  })
})
