/** Availability and in-flight state of the official side-chat plugin. */
import officialSideChatConfig from '../../../official-sidechat.version.json';

/** Official package that provides the side-chat Remote and tab. */
export const OFFICIAL_PACKAGE = officialSideChatConfig.package;

/** Lowest official version this bundle supports; update the root JSON file. */
export const OFFICIAL_MIN_VERSION = officialSideChatConfig.minimumVersion;

/** Catalog-less fallback: never lower than the supported minimum. */
export const OFFICIAL_VERSION = OFFICIAL_MIN_VERSION;

/** Parsed semantic version used for the minimum comparison. */
interface ParsedVersion {
  readonly main: readonly number[];
  readonly prerelease: readonly string[];
}

/** Parse the strict `major.minor.patch[-prerelease][+build]` versions the catalog uses. */
function parseVersion(value: string): ParsedVersion | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value.trim());
  if (match === null) return null;
  return {
    main: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4]?.split('.') ?? [],
  };
}

/** Compare one SemVer prerelease identifier set; `null` means invalid input. */
function comparePrerelease(left: readonly string[], right: readonly string[]): number | null {
  if (left.length === 0 && right.length === 0) return 0;
  if (left.length === 0) return 1;
  if (right.length === 0) return -1;
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const a = left[index];
    const b = right[index];
    if (a === undefined) return -1;
    if (b === undefined) return 1;
    const numericA = /^\d+$/.test(a);
    const numericB = /^\d+$/.test(b);
    if (numericA && numericB) {
      const difference = Number(a) - Number(b);
      if (difference !== 0) return difference < 0 ? -1 : 1;
    } else if (numericA !== numericB) {
      return numericA ? -1 : 1;
    } else if (a !== b) {
      return a < b ? -1 : 1;
    }
  }
  return 0;
}

/**
 * Whether an official version meets the root-file minimum. Invalid versions
 * are unsupported rather than silently accepted.
 * @param version - installed or catalog target version.
 * @param minimum - minimum to compare against, defaults to the root JSON file.
 * @returns true when `version >= minimum` by SemVer precedence.
 */
export function officialVersionAtLeast(version: string, minimum: string = OFFICIAL_MIN_VERSION): boolean {
  const left = parseVersion(version);
  const right = parseVersion(minimum);
  if (left === null || right === null) return false;
  for (let index = 0; index < 3; index += 1) {
    const difference = (left.main[index] ?? 0) - (right.main[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  const compared = comparePrerelease(left.prerelease, right.prerelease);
  return compared !== null && compared >= 0;
}

/** Availability lifecycle shown by the official-plugin status UI. */
export type OfficialSideChatStatus = 'unknown' | 'missing' | 'available' | 'installing' | 'installed' | 'failed'

/** One observable availability snapshot. */
export interface OfficialSideChatSnapshot {
  /** Current lifecycle state. */
  readonly status: OfficialSideChatStatus
  /** Last installation failure, when any. */
  readonly error: string | null
}

/** Tiny observable store for the official plugin's availability. */
class OfficialSideChatStore {
  private snapshot: OfficialSideChatSnapshot = { status: 'unknown', error: null }
  private readonly listeners = new Set<() => void>()

  /** Current snapshot. */
  readonly getSnapshot = (): OfficialSideChatSnapshot => this.snapshot

  /**
   * Subscribe to availability changes.
   * @param listener - change callback.
   * @returns unsubscribe.
   */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** Reset for tests or a fresh connection. */
  reset(): void { this.set({ status: 'unknown', error: null }) }

  /** Mark the official Remote available. */
  markAvailable(): void { this.set({ status: 'available', error: null }) }

  /** Mark the official plugin absent after the startup wait. */
  markMissing(): void {
    const status = this.snapshot.status;
    if (status !== 'unknown' && status !== 'available') return;
    this.set({ status: 'missing', error: null });
  }

  /** Mark an explicit installation in flight. */
  beginInstall(): void { this.set({ status: 'installing', error: null }) }

  /** Mark installation accepted; activation may still be pending. */
  markInstalled(): void { this.set({ status: 'installed', error: null }) }

  /** Mark an installation or activation failure. */
  markFailed(error: string): void { this.set({ status: 'failed', error }) }

  /** Replace the snapshot and notify. */
  private set(snapshot: OfficialSideChatSnapshot): void {
    this.snapshot = snapshot
    for (const listener of [...this.listeners]) listener()
  }
}

/** Process-wide official-plugin availability store. */
export const officialSideChat = new OfficialSideChatStore()
