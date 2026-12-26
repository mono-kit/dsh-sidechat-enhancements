/** Browser-local dismissal state for DSH compatibility warnings. */

const DISMISSAL_SCHEMA = 1
/** Prefix of sticky notice ids for unsupported DSH releases. */
export const DSH_VERSION_NOTICE_PREFIX = 'dsh-version:'

/** Storage methods required by the dismissal record. */
export type DismissalStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Versions that identify one warning context. */
export interface WarningDismissalIdentity {
  readonly dshVersion: string
  readonly pluginVersion: string
}

/** Persisted acknowledgement for one warning context. */
export interface WarningDismissal extends WarningDismissalIdentity {
  readonly schema: typeof DISMISSAL_SCHEMA
  readonly dismissedAt: number
}

/** Per-plugin warning dismissal store. */
export interface WarningDismissalStore {
  read(storage?: DismissalStorage): WarningDismissal | undefined
  isDismissed(identity: WarningDismissalIdentity, storage?: DismissalStorage): boolean
  dismiss(identity: WarningDismissalIdentity, dismissedAt?: number, storage?: DismissalStorage): void
  clear(storage?: DismissalStorage): void
}

/** Options for one plugin's dismissal storage. */
export interface WarningDismissalStoreOptions {
  /** localStorage key owned by this plugin. */
  readonly storageKey: string
  /** Optional fixed storage; default resolves global localStorage per call. */
  readonly storage?: DismissalStorage
}

function defaultStorage(): DismissalStorage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

function isDismissal(value: unknown): value is WarningDismissal {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as Partial<WarningDismissal>
  return candidate.schema === DISMISSAL_SCHEMA
    && typeof candidate.dshVersion === 'string' && candidate.dshVersion.length > 0
    && typeof candidate.pluginVersion === 'string' && candidate.pluginVersion.length > 0
    && typeof candidate.dismissedAt === 'number' && Number.isFinite(candidate.dismissedAt)
}

/** Build the sticky notice id for an unsupported DSH release. */
export function dshVersionNoticeId(dshVersion: string): string {
  return `${DSH_VERSION_NOTICE_PREFIX}${dshVersion}`
}

/** Extract the warned DSH release from a version-warning notice id. */
export function dshVersionFromNoticeId(id: string): string | undefined {
  if (!id.startsWith(DSH_VERSION_NOTICE_PREFIX)) return undefined
  const version = id.slice(DSH_VERSION_NOTICE_PREFIX.length)
  return version.length > 0 ? version : undefined
}

/**
 * Create per-plugin warning dismissal storage. Each plugin owns a distinct
 * storage key so multiple bundles can keep independent acknowledgements.
 * @param options - plugin-scoped storage key and optional fixed storage.
 * @returns read/isDismissed/dismiss/clear operations.
 */
export function createWarningDismissalStore(options: WarningDismissalStoreOptions): WarningDismissalStore {
  const resolveStorage = (storage: DismissalStorage | undefined): DismissalStorage | undefined =>
    storage ?? options.storage ?? defaultStorage()

  return {
    read(storage?: DismissalStorage): WarningDismissal | undefined {
      try {
        const raw = resolveStorage(storage)?.getItem(options.storageKey)
        if (raw === null || raw === undefined) return undefined
        const parsed: unknown = JSON.parse(raw)
        return isDismissal(parsed) ? parsed : undefined
      } catch {
        return undefined
      }
    },

    isDismissed(identity: WarningDismissalIdentity, storage?: DismissalStorage): boolean {
      const record = this.read(storage)
      return record !== undefined
        && record.dshVersion === identity.dshVersion
        && record.pluginVersion === identity.pluginVersion
    },

    dismiss(
      identity: WarningDismissalIdentity,
      dismissedAt: number = Date.now(),
      storage?: DismissalStorage,
    ): void {
      const record: WarningDismissal = {
        schema: DISMISSAL_SCHEMA,
        dshVersion: identity.dshVersion,
        pluginVersion: identity.pluginVersion,
        dismissedAt,
      }
      try {
        resolveStorage(storage)?.setItem(options.storageKey, JSON.stringify(record))
      } catch {
        // The current page keeps its in-memory dismissal when storage is unavailable.
      }
    },

    clear(storage?: DismissalStorage): void {
      try {
        resolveStorage(storage)?.removeItem(options.storageKey)
      } catch {
        // Nothing else to clear when Web Storage is unavailable.
      }
    },
  }
}
