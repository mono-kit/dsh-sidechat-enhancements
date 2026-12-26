import { describe, expect, it } from 'vitest'
import { createWarningDismissalStore, dshVersionFromNoticeId, dshVersionNoticeId } from '../src/index.ts'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
  }
}

describe('createWarningDismissalStore', () => {
  it('persists dismissals per plugin storage key and validates the exact DSH + plugin identity', () => {
    const storage = memoryStorage()
    const a = createWarningDismissalStore({ storageKey: 'plugin-a:dismiss', storage })
    const b = createWarningDismissalStore({ storageKey: 'plugin-b:dismiss', storage })
    const identity = { dshVersion: '0.4.0-alpha.1', pluginVersion: '1.2.0' }
    expect(a.isDismissed(identity)).toBe(false)
    a.dismiss(identity, 1234)
    expect(a.isDismissed(identity)).toBe(true)
    expect(a.isDismissed({ ...identity, dshVersion: '0.4.0-alpha.2' })).toBe(false)
    expect(b.isDismissed(identity)).toBe(false)
    expect(a.read()).toMatchObject({ schema: 1, ...identity, dismissedAt: 1234 })
    a.clear()
    expect(a.isDismissed(identity)).toBe(false)
  })

  it('builds and parses version warning notice ids', () => {
    const id = dshVersionNoticeId('0.4.0-alpha.1')
    expect(id).toBe('dsh-version:0.4.0-alpha.1')
    expect(dshVersionFromNoticeId(id)).toBe('0.4.0-alpha.1')
    expect(dshVersionFromNoticeId('compat:x')).toBeUndefined()
  })
})
