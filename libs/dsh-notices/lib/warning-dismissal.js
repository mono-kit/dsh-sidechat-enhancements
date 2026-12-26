/** Browser-local dismissal state for DSH compatibility warnings. */
const DISMISSAL_SCHEMA = 1;
/** Prefix of sticky notice ids for unsupported DSH releases. */
export const DSH_VERSION_NOTICE_PREFIX = 'dsh-version:';
function defaultStorage() {
    try {
        return typeof localStorage === 'undefined' ? undefined : localStorage;
    }
    catch {
        return undefined;
    }
}
function isDismissal(value) {
    if (value === null || typeof value !== 'object')
        return false;
    const candidate = value;
    return candidate.schema === DISMISSAL_SCHEMA
        && typeof candidate.dshVersion === 'string' && candidate.dshVersion.length > 0
        && typeof candidate.pluginVersion === 'string' && candidate.pluginVersion.length > 0
        && typeof candidate.dismissedAt === 'number' && Number.isFinite(candidate.dismissedAt);
}
/** Build the sticky notice id for an unsupported DSH release. */
export function dshVersionNoticeId(dshVersion) {
    return `${DSH_VERSION_NOTICE_PREFIX}${dshVersion}`;
}
/** Extract the warned DSH release from a version-warning notice id. */
export function dshVersionFromNoticeId(id) {
    if (!id.startsWith(DSH_VERSION_NOTICE_PREFIX))
        return undefined;
    const version = id.slice(DSH_VERSION_NOTICE_PREFIX.length);
    return version.length > 0 ? version : undefined;
}
/**
 * Create per-plugin warning dismissal storage. Each plugin owns a distinct
 * storage key so multiple bundles can keep independent acknowledgements.
 * @param options - plugin-scoped storage key and optional fixed storage.
 * @returns read/isDismissed/dismiss/clear operations.
 */
export function createWarningDismissalStore(options) {
    const resolveStorage = (storage) => storage ?? options.storage ?? defaultStorage();
    return {
        read(storage) {
            try {
                const raw = resolveStorage(storage)?.getItem(options.storageKey);
                if (raw === null || raw === undefined)
                    return undefined;
                const parsed = JSON.parse(raw);
                return isDismissal(parsed) ? parsed : undefined;
            }
            catch {
                return undefined;
            }
        },
        isDismissed(identity, storage) {
            const record = this.read(storage);
            return record !== undefined
                && record.dshVersion === identity.dshVersion
                && record.pluginVersion === identity.pluginVersion;
        },
        dismiss(identity, dismissedAt = Date.now(), storage) {
            const record = {
                schema: DISMISSAL_SCHEMA,
                dshVersion: identity.dshVersion,
                pluginVersion: identity.pluginVersion,
                dismissedAt,
            };
            try {
                resolveStorage(storage)?.setItem(options.storageKey, JSON.stringify(record));
            }
            catch {
                // The current page keeps its in-memory dismissal when storage is unavailable.
            }
        },
        clear(storage) {
            try {
                resolveStorage(storage)?.removeItem(options.storageKey);
            }
            catch {
                // Nothing else to clear when Web Storage is unavailable.
            }
        },
    };
}
