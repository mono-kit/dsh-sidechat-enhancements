/**
 * One-time receipt for an in-flight self-update. DSH replaces a plugin via
 * HMR before updateBundle settles; the new version reads this receipt on
 * startup to confirm the update it completed, and a restored old version
 * reads it to report a rolled-back update.
 */

/** Default lifetime of a pending update receipt. */
export const DEFAULT_UPDATE_RECEIPT_TTL_MS = 5 * 60 * 1000

/** Target release recorded before calling Plugin Manager updateBundle. */
export interface UpdateReceipt {
  readonly from: string
  readonly to: string
  readonly startedAt: number
}

interface ReceiptStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Configuration for one plugin's receipt persistence. */
export interface UpdateReceiptStoreOptions {
  /** sessionStorage key owned by this plugin bundle. */
  readonly storageKey: string
  /** globalThis property used when Web Storage is unavailable. */
  readonly memoryKey: string
  /** Maximum receipt age; defaults to five minutes. */
  readonly ttlMs?: number
}

/** Per-plugin receipt persistence with isolated storage and memory keys. */
export interface UpdateReceiptStore {
  write(from: string, to: string, now?: number): UpdateReceipt
  consume(now?: number): UpdateReceipt | undefined
  clear(): void
}

function sessionStore(): ReceiptStorage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage
  } catch {
    return undefined
  }
}

function isReceipt(value: unknown): value is UpdateReceipt {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as Partial<UpdateReceipt>
  return typeof candidate.from === 'string' && candidate.from.length > 0
    && typeof candidate.to === 'string' && candidate.to.length > 0
    && typeof candidate.startedAt === 'number' && Number.isFinite(candidate.startedAt)
}

/**
 * Create receipt persistence for one plugin identity. The caller owns the
 * storage and memory keys so multiple plugins can coexist in one page.
 * @param options - plugin-scoped storage keys and TTL.
 * @returns write/consume/clear operations for that plugin.
 */
export function createUpdateReceiptStore(options: UpdateReceiptStoreOptions): UpdateReceiptStore {
  const ttlMs = options.ttlMs ?? DEFAULT_UPDATE_RECEIPT_TTL_MS
  const carrier = globalThis as Record<string, unknown>
  const fresh = (receipt: UpdateReceipt, now: number): boolean => {
    const age = now - receipt.startedAt
    return age >= 0 && age <= ttlMs
  }

  return {
    write(from: string, to: string, now: number = Date.now()): UpdateReceipt {
      const receipt: UpdateReceipt = { from, to, startedAt: now }
      carrier[options.memoryKey] = receipt
      try {
        sessionStore()?.setItem(options.storageKey, JSON.stringify(receipt))
      } catch {
        // The globalThis copy still carries the receipt across an in-page HMR update.
      }
      return receipt
    },

    consume(now: number = Date.now()): UpdateReceipt | undefined {
      const memory = carrier[options.memoryKey]
      delete carrier[options.memoryKey]
      let stored: unknown
      try {
        const storage = sessionStore()
        const raw = storage?.getItem(options.storageKey)
        if (raw !== null && raw !== undefined) {
          storage?.removeItem(options.storageKey)
          try {
            stored = JSON.parse(raw) as unknown
          } catch {
            // A malformed stored copy is ignored; the memory copy may still be usable.
          }
        }
      } catch {
        // A malformed or inaccessible stored copy falls back to the in-memory copy.
      }
      for (const candidate of [memory, stored]) {
        if (isReceipt(candidate) && fresh(candidate, now)) return candidate
      }
      return undefined
    },

    clear(): void {
      delete carrier[options.memoryKey]
      try {
        sessionStore()?.removeItem(options.storageKey)
      } catch {
        // Nothing else to clear when Web Storage is unavailable.
      }
    },
  }
}
