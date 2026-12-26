/** Cross-HMR update receipts survive the old notice host and are consumed once. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  UPDATE_RECEIPT_STORAGE_KEY,
  UPDATE_RECEIPT_TTL_MS,
  clearUpdateReceipt,
  consumeUpdateReceipt,
  writeUpdateReceipt,
} from '../src/client/notices/update-receipt.ts'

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

beforeEach(() => { clearUpdateReceipt() })
afterEach(() => {
  clearUpdateReceipt()
  vi.unstubAllGlobals()
})

describe('update receipt', () => {
  it('survives losing the sessionStorage copy through the globalThis fallback and is consumed once', () => {
    const storage = memoryStorage()
    vi.stubGlobal('sessionStorage', storage)
    const receipt = writeUpdateReceipt('0.3.1', '0.4.0', 1000)
    expect(JSON.parse(storage.getItem(UPDATE_RECEIPT_STORAGE_KEY) ?? 'null')).toEqual(receipt)
    storage.removeItem(UPDATE_RECEIPT_STORAGE_KEY)
    expect(consumeUpdateReceipt(1001)).toEqual(receipt)
    expect(consumeUpdateReceipt(1002)).toBeUndefined()
  })

  it('uses an in-memory receipt when Web Storage is unavailable', () => {
    vi.stubGlobal('sessionStorage', undefined)
    const receipt = writeUpdateReceipt('0.3.1', '0.4.0', 1000)
    expect(consumeUpdateReceipt(1001)).toEqual(receipt)
    expect(consumeUpdateReceipt(1001)).toBeUndefined()
  })

  it('ignores stale or malformed receipts and clears them', () => {
    const stale = { from: '0.3.1', to: '0.4.0', startedAt: 1000 }
    const storage = memoryStorage()
    storage.setItem(UPDATE_RECEIPT_STORAGE_KEY, JSON.stringify(stale))
    vi.stubGlobal('sessionStorage', storage)
    expect(consumeUpdateReceipt(1000 + UPDATE_RECEIPT_TTL_MS + 1)).toBeUndefined()
    expect(storage.getItem(UPDATE_RECEIPT_STORAGE_KEY)).toBeNull()

    storage.setItem(UPDATE_RECEIPT_STORAGE_KEY, '{not-json')
    expect(consumeUpdateReceipt(1001)).toBeUndefined()
    expect(storage.getItem(UPDATE_RECEIPT_STORAGE_KEY)).toBeNull()
  })

  it('clears both copies explicitly', () => {
    const storage = memoryStorage()
    vi.stubGlobal('sessionStorage', storage)
    writeUpdateReceipt('0.3.1', '0.4.0', 1000)
    clearUpdateReceipt()
    expect(storage.getItem(UPDATE_RECEIPT_STORAGE_KEY)).toBeNull()
    expect(consumeUpdateReceipt(1001)).toBeUndefined()
  })

  it('keeps the HMR fallback when storage calls throw', () => {
    const broken: Storage = {
      getItem: () => { throw new Error('storage disabled') },
      setItem: () => { throw new Error('storage disabled') },
      removeItem: () => { throw new Error('storage disabled') },
      clear: () => { throw new Error('storage disabled') },
      key: () => null,
      length: 0,
    }
    vi.stubGlobal('sessionStorage', broken)
    const receipt = writeUpdateReceipt('0.3.1', '0.4.0', 1000)
    expect(consumeUpdateReceipt(1001)).toEqual(receipt)
    expect(consumeUpdateReceipt(1002)).toBeUndefined()
  })
})
