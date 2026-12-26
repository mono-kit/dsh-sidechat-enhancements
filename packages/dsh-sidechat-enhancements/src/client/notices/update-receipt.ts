/** Sidechat-bound configuration for the shared update-receipt store. */
import {
  DEFAULT_UPDATE_RECEIPT_TTL_MS,
  createUpdateReceiptStore,
  type UpdateReceipt,
} from '@monozx/dsh-release';

/** Receipt storage key owned by this bundle in the tab's sessionStorage. */
export const UPDATE_RECEIPT_STORAGE_KEY = 'sidechat-enhancements:self-update-receipt';

/** Maximum age of a pending receipt. */
export const UPDATE_RECEIPT_TTL_MS = DEFAULT_UPDATE_RECEIPT_TTL_MS;

const memoryKey = '__monozxSidechatUpdateReceipt';
const store = createUpdateReceiptStore({
  storageKey: UPDATE_RECEIPT_STORAGE_KEY,
  memoryKey,
  ttlMs: UPDATE_RECEIPT_TTL_MS,
});

/** Sidechat-bound store shared with the notice controller and update panel. */
export const updateReceiptStore = store;

export type { UpdateReceipt };

/** Persist a pending self-update receipt before HMR removes this bundle. */
export function writeUpdateReceipt(
  from: string,
  to: string,
  now: number = Date.now(),
): UpdateReceipt {
  return store.write(from, to, now);
}

/** Read and consume the pending self-update receipt exactly once. */
export function consumeUpdateReceipt(now: number = Date.now()): UpdateReceipt | undefined {
  return store.consume(now);
}

/** Drop a pending receipt after the old version handled a synchronous failure. */
export function clearUpdateReceipt(): void {
  store.clear();
}
