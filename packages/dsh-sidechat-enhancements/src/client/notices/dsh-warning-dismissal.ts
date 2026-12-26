/** Sidechat-bound configuration for the shared warning-dismissal store. */
import {
  createWarningDismissalStore,
  dshVersionFromNoticeId,
  dshVersionNoticeId,
  type DismissalStorage,
  type WarningDismissal,
  type WarningDismissalIdentity,
  type WarningDismissalStore,
} from '@monozx/dsh-notices';

/** localStorage key owned by this bundle for the DSH release warning. */
export const DSH_WARNING_DISMISSAL_STORAGE_KEY = 'sidechat-enhancements:dsh-warning-dismissal';

export { dshVersionFromNoticeId, dshVersionNoticeId };
export type { DismissalStorage };
export type DshWarningDismissal = WarningDismissal;
export type DshWarningIdentity = WarningDismissalIdentity;

/** The store shared by the notice controller and the notice host. */
export const dshWarningDismissalStore: WarningDismissalStore = createWarningDismissalStore({
  storageKey: DSH_WARNING_DISMISSAL_STORAGE_KEY,
});

/** Read the current dismissal record. */
export function readDshWarningDismissal(
  storage?: DismissalStorage,
): DshWarningDismissal | undefined {
  return dshWarningDismissalStore.read(storage);
}

/** Whether the warning was dismissed for this exact DSH and plugin version. */
export function isDshWarningDismissed(
  identity: DshWarningIdentity,
  storage?: DismissalStorage,
): boolean {
  return dshWarningDismissalStore.isDismissed(identity, storage);
}

/** Persist the user's dismissal. */
export function dismissDshWarning(
  identity: DshWarningIdentity,
  dismissedAt: number = Date.now(),
  storage?: DismissalStorage,
): void {
  dshWarningDismissalStore.dismiss(identity, dismissedAt, storage);
}

/** Remove the persisted dismissal record. */
export function clearDshWarningDismissal(storage?: DismissalStorage): void {
  dshWarningDismissalStore.clear(storage);
}
