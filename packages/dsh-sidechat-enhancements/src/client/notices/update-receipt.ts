/**
 * One-time receipt for an in-flight self-update. DSH replaces this plugin via
 * HMR before updateBundle settles, which unmounts the old notice host. The new
 * version reads this receipt on startup to confirm the update it completed;
 * the restored old version reads it to report a rolled-back update.
 */

/** Receipt storage key owned by this bundle in the tab's sessionStorage. */
export const UPDATE_RECEIPT_STORAGE_KEY = 'sidechat-enhancements:self-update-receipt';

/** A stale receipt must not surface after an unrelated reload. */
export const UPDATE_RECEIPT_TTL_MS = 5 * 60 * 1000;

const MEMORY_KEY = '__monozxSidechatUpdateReceipt';

/** Target release recorded before calling Plugin Manager updateBundle. */
export interface UpdateReceipt {
  readonly from: string;
  readonly to: string;
  readonly startedAt: number;
}

interface ReceiptCarrier {
  __monozxSidechatUpdateReceipt?: unknown;
}

interface ReceiptStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function carrier(): ReceiptCarrier {
  return globalThis as ReceiptCarrier;
}

function sessionStore(): ReceiptStorage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

function isReceipt(value: unknown): value is UpdateReceipt {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as Partial<UpdateReceipt>;
  return typeof candidate.from === 'string' && candidate.from.length > 0
    && typeof candidate.to === 'string' && candidate.to.length > 0
    && typeof candidate.startedAt === 'number' && Number.isFinite(candidate.startedAt);
}

function fresh(receipt: UpdateReceipt, now: number): boolean {
  const age = now - receipt.startedAt;
  return age >= 0 && age <= UPDATE_RECEIPT_TTL_MS;
}

/**
 * Persist the pending update before Plugin Manager removes the running bundle.
 * The globalThis copy survives same-document HMR when Web Storage is unavailable.
 * @param from - currently running package version.
 * @param to - target package version.
 * @param now - start time, injectable for tests.
 * @returns the stored receipt.
 */
export function writeUpdateReceipt(from: string, to: string, now: number = Date.now()): UpdateReceipt {
  const receipt: UpdateReceipt = { from, to, startedAt: now };
  carrier().__monozxSidechatUpdateReceipt = receipt;
  try {
    sessionStore()?.setItem(UPDATE_RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
  } catch {
    // The globalThis copy still carries the receipt across an in-page HMR update.
  }
  return receipt;
}

/**
 * Read and consume the pending update receipt exactly once.
 * @param now - clock used for the TTL check, injectable for tests.
 * @returns the fresh receipt, or undefined when absent, malformed or stale.
 */
export function consumeUpdateReceipt(now: number = Date.now()): UpdateReceipt | undefined {
  const holder = carrier();
  const memory = holder.__monozxSidechatUpdateReceipt;
  delete holder.__monozxSidechatUpdateReceipt;
  let stored: unknown;
  try {
    const storage = sessionStore();
    const raw = storage?.getItem(UPDATE_RECEIPT_STORAGE_KEY);
    if (raw !== null && raw !== undefined) {
      storage?.removeItem(UPDATE_RECEIPT_STORAGE_KEY);
      try {
        stored = JSON.parse(raw) as unknown;
      } catch {
        // A malformed stored copy is ignored; the memory copy may still be usable.
      }
    }
  } catch {
    // A malformed or inaccessible stored copy falls back to the in-memory copy.
  }
  const candidates = [memory, stored];
  for (const candidate of candidates) {
    if (isReceipt(candidate) && fresh(candidate, now)) return candidate;
  }
  return undefined;
}

/** Drop a pending receipt after the old version handled a synchronous failure. */
export function clearUpdateReceipt(): void {
  delete carrier().__monozxSidechatUpdateReceipt;
  try {
    sessionStore()?.removeItem(UPDATE_RECEIPT_STORAGE_KEY);
  } catch {
    // Nothing else to clear when Web Storage is unavailable.
  }
}
