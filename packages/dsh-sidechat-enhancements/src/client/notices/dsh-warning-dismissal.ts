/**
 * Browser-local dismissal for the unsupported-DSH warning. The record is tied
 * to the running DSH release and this package's installed version, so either
 * changing re-arms the warning. Plugin unmount clears it for a live
 * enable/disable/uninstall/update; a page refresh does not unmount the bundle.
 */

/** localStorage key owned by this bundle for the DSH release warning. */
export const DSH_WARNING_DISMISSAL_STORAGE_KEY = 'sidechat-enhancements:dsh-warning-dismissal';

/** Prefix of the sticky notice id for an unsupported DSH release. */
export const DSH_VERSION_NOTICE_PREFIX = 'dsh-version:';

const DISMISSAL_SCHEMA = 1;

/** The browser storage methods needed by the dismissal record. */
export type DismissalStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Versions that identify one warning context. */
export interface DshWarningIdentity {
  /** Running DSH release that was warned about. */
  readonly dshVersion: string;
  /** Installed side-chat enhancement version that showed the warning. */
  readonly pluginVersion: string;
}

/** Persisted acknowledgement of the warning for one identity. */
export interface DshWarningDismissal extends DshWarningIdentity {
  readonly schema: typeof DISMISSAL_SCHEMA;
  /** Milliseconds since the Unix epoch. */
  readonly dismissedAt: number;
}

function defaultStorage(): DismissalStorage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function isDismissal(value: unknown): value is DshWarningDismissal {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as Partial<DshWarningDismissal>;
  return candidate.schema === DISMISSAL_SCHEMA
    && typeof candidate.dshVersion === 'string' && candidate.dshVersion.length > 0
    && typeof candidate.pluginVersion === 'string' && candidate.pluginVersion.length > 0
    && typeof candidate.dismissedAt === 'number' && Number.isFinite(candidate.dismissedAt);
}

/** Build the sticky notice id for an unsupported DSH release. */
export function dshVersionNoticeId(dshVersion: string): string {
  return `${DSH_VERSION_NOTICE_PREFIX}${dshVersion}`;
}

/** Extract the warned DSH release from a version-warning notice id. */
export function dshVersionFromNoticeId(id: string): string | undefined {
  if (!id.startsWith(DSH_VERSION_NOTICE_PREFIX)) return undefined;
  const version = id.slice(DSH_VERSION_NOTICE_PREFIX.length);
  return version.length > 0 ? version : undefined;
}

/**
 * Read the current dismissal record. Malformed JSON, unknown schemas and
 * inaccessible storage all behave like no record.
 * @param storage - browser storage, injectable for tests.
 * @returns the valid record, or undefined.
 */
export function readDshWarningDismissal(
  storage: DismissalStorage | undefined = defaultStorage(),
): DshWarningDismissal | undefined {
  try {
    const raw = storage?.getItem(DSH_WARNING_DISMISSAL_STORAGE_KEY);
    if (raw === null || raw === undefined) return undefined;
    const parsed: unknown = JSON.parse(raw);
    return isDismissal(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Whether the warning was dismissed for this exact DSH and plugin version.
 * @param identity - the running versions.
 * @param storage - browser storage, injectable for tests.
 * @returns true only when the persisted record matches both versions.
 */
export function isDshWarningDismissed(
  identity: DshWarningIdentity,
  storage: DismissalStorage | undefined = defaultStorage(),
): boolean {
  const record = readDshWarningDismissal(storage);
  return record !== undefined
    && record.dshVersion === identity.dshVersion
    && record.pluginVersion === identity.pluginVersion;
}

/**
 * Persist the user's dismissal. A storage failure never breaks the notice or
 * the rest of the bundle; it only loses persistence for the next page load.
 * @param identity - versions the acknowledgement applies to.
 * @param dismissedAt - clock, injectable for tests.
 * @param storage - browser storage, injectable for tests.
 */
export function dismissDshWarning(
  identity: DshWarningIdentity,
  dismissedAt: number = Date.now(),
  storage: DismissalStorage | undefined = defaultStorage(),
): void {
  const record: DshWarningDismissal = {
    schema: DISMISSAL_SCHEMA,
    dshVersion: identity.dshVersion,
    pluginVersion: identity.pluginVersion,
    dismissedAt,
  };
  try {
    storage?.setItem(DSH_WARNING_DISMISSAL_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // The current page keeps its in-memory dismissal when storage is unavailable.
  }
}

/**
 * Remove the dismissal record. Called when the bundle is torn down so a later
 * enable, reinstall or update warns again; a normal page refresh keeps it.
 * @param storage - browser storage, injectable for tests.
 */
export function clearDshWarningDismissal(storage: DismissalStorage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(DSH_WARNING_DISMISSAL_STORAGE_KEY);
  } catch {
    // Nothing else to clear when Web Storage is unavailable.
  }
}
