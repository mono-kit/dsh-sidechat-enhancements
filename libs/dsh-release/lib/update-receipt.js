/**
 * One-time receipt for an in-flight self-update. DSH replaces a plugin via
 * HMR before updateBundle settles; the new version reads this receipt on
 * startup to confirm the update it completed, and a restored old version
 * reads it to report a rolled-back update.
 */
/** Default lifetime of a pending update receipt. */
export const DEFAULT_UPDATE_RECEIPT_TTL_MS = 5 * 60 * 1000;
function sessionStore() {
    try {
        return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
    }
    catch {
        return undefined;
    }
}
function isReceipt(value) {
    if (value === null || typeof value !== 'object')
        return false;
    const candidate = value;
    return typeof candidate.from === 'string' && candidate.from.length > 0
        && typeof candidate.to === 'string' && candidate.to.length > 0
        && typeof candidate.startedAt === 'number' && Number.isFinite(candidate.startedAt);
}
/**
 * Create receipt persistence for one plugin identity. The caller owns the
 * storage and memory keys so multiple plugins can coexist in one page.
 * @param options - plugin-scoped storage keys and TTL.
 * @returns write/consume/clear operations for that plugin.
 */
export function createUpdateReceiptStore(options) {
    const ttlMs = options.ttlMs ?? DEFAULT_UPDATE_RECEIPT_TTL_MS;
    const carrier = globalThis;
    const fresh = (receipt, now) => {
        const age = now - receipt.startedAt;
        return age >= 0 && age <= ttlMs;
    };
    return {
        write(from, to, now = Date.now()) {
            const receipt = { from, to, startedAt: now };
            carrier[options.memoryKey] = receipt;
            try {
                sessionStore()?.setItem(options.storageKey, JSON.stringify(receipt));
            }
            catch {
                // The globalThis copy still carries the receipt across an in-page HMR update.
            }
            return receipt;
        },
        consume(now = Date.now()) {
            const memory = carrier[options.memoryKey];
            delete carrier[options.memoryKey];
            let stored;
            try {
                const storage = sessionStore();
                const raw = storage?.getItem(options.storageKey);
                if (raw !== null && raw !== undefined) {
                    storage?.removeItem(options.storageKey);
                    try {
                        stored = JSON.parse(raw);
                    }
                    catch {
                        // A malformed stored copy is ignored; the memory copy may still be usable.
                    }
                }
            }
            catch {
                // A malformed or inaccessible stored copy falls back to the in-memory copy.
            }
            for (const candidate of [memory, stored]) {
                if (isReceipt(candidate) && fresh(candidate, now))
                    return candidate;
            }
            return undefined;
        },
        clear() {
            delete carrier[options.memoryKey];
            try {
                sessionStore()?.removeItem(options.storageKey);
            }
            catch {
                // Nothing else to clear when Web Storage is unavailable.
            }
        },
    };
}
