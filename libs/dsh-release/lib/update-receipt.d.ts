/**
 * One-time receipt for an in-flight self-update. DSH replaces a plugin via
 * HMR before updateBundle settles; the new version reads this receipt on
 * startup to confirm the update it completed, and a restored old version
 * reads it to report a rolled-back update.
 */
/** Default lifetime of a pending update receipt. */
export declare const DEFAULT_UPDATE_RECEIPT_TTL_MS: number;
/** Target release recorded before calling Plugin Manager updateBundle. */
export interface UpdateReceipt {
    readonly from: string;
    readonly to: string;
    readonly startedAt: number;
}
/** Configuration for one plugin's receipt persistence. */
export interface UpdateReceiptStoreOptions {
    /** sessionStorage key owned by this plugin bundle. */
    readonly storageKey: string;
    /** globalThis property used when Web Storage is unavailable. */
    readonly memoryKey: string;
    /** Maximum receipt age; defaults to five minutes. */
    readonly ttlMs?: number;
}
/** Per-plugin receipt persistence with isolated storage and memory keys. */
export interface UpdateReceiptStore {
    write(from: string, to: string, now?: number): UpdateReceipt;
    consume(now?: number): UpdateReceipt | undefined;
    clear(): void;
}
/**
 * Create receipt persistence for one plugin identity. The caller owns the
 * storage and memory keys so multiple plugins can coexist in one page.
 * @param options - plugin-scoped storage keys and TTL.
 * @returns write/consume/clear operations for that plugin.
 */
export declare function createUpdateReceiptStore(options: UpdateReceiptStoreOptions): UpdateReceiptStore;
