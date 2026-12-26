import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_UPDATE_RECEIPT_TTL_MS, createUpdateReceiptStore } from '../src/index.ts'

function memoryStorage() {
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

let storage: Storage
beforeEach(() => {
  storage = memoryStorage() as Storage
  vi.stubGlobal('sessionStorage', storage)
})
afterEach(() => { vi.unstubAllGlobals() })

describe('createUpdateReceiptStore', () => {
  it('uses isolated storage and memory keys, consumes once and enforces TTL', () => {
    const a = createUpdateReceiptStore({ storageKey: 'a:receipt', memoryKey: 'a:memory', ttlMs: 100 })
    const b = createUpdateReceiptStore({ storageKey: 'b:receipt', memoryKey: 'b:memory', ttlMs: 100 })
    const receipt = a.write('1.0.0', '1.1.0', 1000)
    expect(JSON.parse(storage.getItem('a:receipt') ?? 'null')).toEqual(receipt)
    expect(b.consume(1001)).toBeUndefined()
    expect(a.consume(1001)).toEqual(receipt)
    expect(a.consume(1002)).toBeUndefined()
    a.write('1.0.0', '1.1.0', 2000)
    expect((globalThis as Record<string, unknown>)['a:memory']).toBeDefined()
    storage.removeItem('a:receipt')
    expect(a.consume(2001)).toEqual({ from: '1.0.0', to: '1.1.0', startedAt: 2000 })
    a.write('1.0.0', '1.1.0', 3000)
    expect(a.consume(3000 + 100 + 1)).toBeUndefined()
    a.clear()
    expect(storage.getItem('a:receipt')).toBeNull()
    expect(DEFAULT_UPDATE_RECEIPT_TTL_MS).toBe(5 * 60 * 1000)
  })
})
