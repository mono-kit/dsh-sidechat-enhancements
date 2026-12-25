/**
 * Render-free status records for compatible feature mounts.
 *
 * The store is a plain observable data container: it has no React, DOM, locale
 * or DSH runtime dependency. A plugin owns one instance, passes it to
 * {@link runCompat}, and renders the snapshot with its own UI.
 */

/** Lifecycle state of one compat-managed feature. */
export type CompatStatusPhase = 'pending' | 'active' | 'disabled' | 'fallback'

/** One feature's current compatibility state. */
export interface CompatFeatureStatus {
  /** Feature id from the compat declaration. */
  readonly feature: string
  /** Current lifecycle state. */
  readonly phase: CompatStatusPhase
  /** Effective policy; omitted declarations behave as `optional`. */
  readonly policy: 'optional' | 'core'
  /** Services the feature waits for. */
  readonly requires: readonly string[]
  /** Required services that are not currently available. */
  readonly missing: readonly string[]
  /** Why the feature was disabled or fell back, when applicable. */
  readonly reason?: string
}

/** Partial update accepted by the store. Passing `reason: undefined` clears it. */
export interface CompatStatusUpdate {
  readonly phase?: CompatStatusPhase
  readonly policy?: 'optional' | 'core'
  readonly requires?: readonly string[]
  readonly missing?: readonly string[]
  readonly reason?: string
}

/** Observable, immutable snapshots of feature compatibility states. */
export interface CompatStatusStore {
  /** Current snapshot; replaced on every change. */
  getSnapshot(): readonly CompatFeatureStatus[]
  /** Subscribe to changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void
  /** Merge one feature's state, creating a pending entry when absent. */
  update(feature: string, update: CompatStatusUpdate): void
  /** Remove every entry; useful when a plugin tears down or in tests. */
  reset(): void
}

function sameStrings(left: readonly string[] | undefined, right: readonly string[] | undefined): boolean {
  if (left === right) return true
  if (left === undefined || right === undefined || left.length !== right.length) return false
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false
  }
  return true
}

function sameStatus(left: CompatFeatureStatus | undefined, right: CompatFeatureStatus): boolean {
  return left !== undefined
    && left.phase === right.phase
    && left.policy === right.policy
    && left.reason === right.reason
    && sameStrings(left.requires, right.requires)
    && sameStrings(left.missing, right.missing)
}

/**
 * Create one plugin-owned compatibility status store.
 *
 * The store is intentionally instance-based. Bundling it into separate plugin
 * artifacts creates separate instances, not a cross-plugin singleton.
 * @returns an empty observable store.
 */
export function createCompatStatusStore(): CompatStatusStore {
  let snapshot: readonly CompatFeatureStatus[] = []
  const listeners = new Set<() => void>()

  const notify = (): void => {
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch {
        // One faulty UI subscriber must not prevent other subscribers from seeing status.
      }
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    update(feature: string, update: CompatStatusUpdate): void {
      const index = snapshot.findIndex(entry => entry.feature === feature)
      const previous = index === -1 ? undefined : snapshot[index]
      const merged = {
        ...(previous ?? {}),
        ...update,
        feature,
        phase: update.phase ?? previous?.phase ?? 'pending',
        policy: update.policy ?? previous?.policy ?? 'optional',
        requires: update.requires ?? previous?.requires ?? [],
        missing: update.missing ?? previous?.missing ?? [],
      }
      const next: CompatFeatureStatus = {
        feature,
        phase: merged.phase,
        policy: merged.policy,
        requires: [...merged.requires],
        missing: [...merged.missing],
        ...(merged.reason === undefined ? {} : { reason: merged.reason }),
      }
      if (sameStatus(previous, next)) return
      snapshot = index === -1
        ? [...snapshot, next]
        : snapshot.map((entry, at) => at === index ? next : entry)
      notify()
    },
    reset(): void {
      if (snapshot.length === 0) return
      snapshot = []
      notify()
    },
  }
}
