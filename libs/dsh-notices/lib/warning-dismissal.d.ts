/** Browser-local dismissal state for DSH compatibility warnings. */
declare const DISMISSAL_SCHEMA = 1;
/** Prefix of sticky notice ids for unsupported DSH releases. */
export declare const DSH_VERSION_NOTICE_PREFIX = "dsh-version:";
/** Storage methods required by the dismissal record. */
export type DismissalStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/** Versions that identify one warning context. */
export interface WarningDismissalIdentity {
    readonly dshVersion: string;
    readonly pluginVersion: string;
}
/** Persisted acknowledgement for one warning context. */
export interface WarningDismissal extends WarningDismissalIdentity {
    readonly schema: typeof DISMISSAL_SCHEMA;
    readonly dismissedAt: number;
}
/** Per-plugin warning dismissal store. */
export interface WarningDismissalStore {
    read(storage?: DismissalStorage): WarningDismissal | undefined;
    isDismissed(identity: WarningDismissalIdentity, storage?: DismissalStorage): boolean;
    dismiss(identity: WarningDismissalIdentity, dismissedAt?: number, storage?: DismissalStorage): void;
    clear(storage?: DismissalStorage): void;
}
/** Options for one plugin's dismissal storage. */
export interface WarningDismissalStoreOptions {
    /** localStorage key owned by this plugin. */
    readonly storageKey: string;
    /** Optional fixed storage; default resolves global localStorage per call. */
    readonly storage?: DismissalStorage;
}
/** Build the sticky notice id for an unsupported DSH release. */
export declare function dshVersionNoticeId(dshVersion: string): string;
/** Extract the warned DSH release from a version-warning notice id. */
export declare function dshVersionFromNoticeId(id: string): string | undefined;
/**
 * Create per-plugin warning dismissal storage. Each plugin owns a distinct
 * storage key so multiple bundles can keep independent acknowledgements.
 * @param options - plugin-scoped storage key and optional fixed storage.
 * @returns read/isDismissed/dismiss/clear operations.
 */
export declare function createWarningDismissalStore(options: WarningDismissalStoreOptions): WarningDismissalStore;
export {};
