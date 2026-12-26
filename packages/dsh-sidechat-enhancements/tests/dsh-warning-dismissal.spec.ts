/** Persistence rules for the unsupported-DSH warning dismissal. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DSH_WARNING_DISMISSAL_STORAGE_KEY,
  clearDshWarningDismissal,
  dismissDshWarning,
  dshVersionFromNoticeId,
  dshVersionNoticeId,
  isDshWarningDismissed,
  readDshWarningDismissal,
  type DismissalStorage,
} from '../src/client/notices/dsh-warning-dismissal.ts'

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
    clear: () => { values.clear() },
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() { return values.size },
  }
}

const IDENTITY = { dshVersion: '0.4.0-alpha.1', pluginVersion: '0.3.1' }

afterEach(() => { vi.unstubAllGlobals() })

describe('DSH warning dismissal storage', () => {
  it('round-trips a dismissal record under the bundle-owned key', () => {
    const storage = memoryStorage()
    expect(readDshWarningDismissal(storage)).toBeUndefined()
    expect(isDshWarningDismissed(IDENTITY, storage)).toBe(false)

    dismissDshWarning(IDENTITY, 1234, storage)

    expect(JSON.parse(storage.getItem(DSH_WARNING_DISMISSAL_STORAGE_KEY) ?? 'null')).toEqual({
      schema: 1,
      dshVersion: '0.4.0-alpha.1',
      pluginVersion: '0.3.1',
      dismissedAt: 1234,
    })
    expect(readDshWarningDismissal(storage)).toEqual({
      schema: 1,
      dshVersion: '0.4.0-alpha.1',
      pluginVersion: '0.3.1',
      dismissedAt: 1234,
    })
    expect(isDshWarningDismissed(IDENTITY, storage)).toBe(true)
  })

  it('invalidates the record when either DSH or the plugin version changes', () => {
    const storage = memoryStorage()
    dismissDshWarning(IDENTITY, 1234, storage)

    expect(isDshWarningDismissed({ ...IDENTITY, dshVersion: '0.4.0-alpha.2' }, storage)).toBe(false)
    expect(isDshWarningDismissed({ ...IDENTITY, pluginVersion: '0.3.2' }, storage)).toBe(false)
    expect(isDshWarningDismissed(IDENTITY, storage)).toBe(true)
  })

  it('clears only the dismissal key', () => {
    const storage = memoryStorage()
    storage.setItem('unrelated', 'keep')
    dismissDshWarning(IDENTITY, 1234, storage)

    clearDshWarningDismissal(storage)

    expect(isDshWarningDismissed(IDENTITY, storage)).toBe(false)
    expect(storage.getItem('unrelated')).toBe('keep')
  })

  it('treats malformed or unknown records as not dismissed', () => {
    const storage = memoryStorage()
    storage.setItem(DSH_WARNING_DISMISSAL_STORAGE_KEY, '{')
    expect(readDshWarningDismissal(storage)).toBeUndefined()
    expect(isDshWarningDismissed(IDENTITY, storage)).toBe(false)

    storage.setItem(DSH_WARNING_DISMISSAL_STORAGE_KEY, JSON.stringify({ ...IDENTITY, schema: 2, dismissedAt: 1 }))
    expect(readDshWarningDismissal(storage)).toBeUndefined()

    storage.setItem(DSH_WARNING_DISMISSAL_STORAGE_KEY, JSON.stringify({ schema: 1, dshVersion: '', pluginVersion: '0.3.1', dismissedAt: 1 }))
    expect(readDshWarningDismissal(storage)).toBeUndefined()
  })

  it('never throws when Web Storage is unavailable or failing', () => {
    const broken: DismissalStorage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('quota') },
      removeItem: () => { throw new Error('blocked') },
    }
    expect(readDshWarningDismissal(broken)).toBeUndefined()
    expect(isDshWarningDismissed(IDENTITY, broken)).toBe(false)
    expect(() => { dismissDshWarning(IDENTITY, 1234, broken) }).not.toThrow()
    expect(() => { clearDshWarningDismissal(broken) }).not.toThrow()
    expect(readDshWarningDismissal(undefined)).toBeUndefined()
    expect(() => { dismissDshWarning(IDENTITY, 1234, undefined) }).not.toThrow()
    expect(() => { clearDshWarningDismissal(undefined) }).not.toThrow()
  })

  it('uses the page localStorage by default', () => {
    const storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)

    dismissDshWarning(IDENTITY, 1234)
    expect(storage.getItem(DSH_WARNING_DISMISSAL_STORAGE_KEY)).not.toBeNull()
    expect(isDshWarningDismissed(IDENTITY)).toBe(true)

    clearDshWarningDismissal()
    expect(readDshWarningDismissal()).toBeUndefined()
  })

  it('maps version notice ids without accepting unrelated notices', () => {
    const id = dshVersionNoticeId('0.4.0-alpha.1')
    expect(id).toBe('dsh-version:0.4.0-alpha.1')
    expect(dshVersionFromNoticeId(id)).toBe('0.4.0-alpha.1')
    expect(dshVersionFromNoticeId('dsh-version:')).toBeUndefined()
    expect(dshVersionFromNoticeId('compat:unsupported')).toBeUndefined()
  })
})
