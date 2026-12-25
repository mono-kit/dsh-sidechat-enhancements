/**
 * Render-free status records for compatible feature mounts.
 *
 * The store is a plain observable data container: it has no React, DOM, locale
 * or DSH runtime dependency. A plugin owns one instance, passes it to
 * {@link runCompat}, and renders the snapshot with its own UI.
 */
/** Lifecycle state of one compat-managed feature. */
export type CompatStatusPhase = 'pending' | 'active' | 'disabled' | 'fallback';
/** One feature's current compatibility state. */
export interface CompatFeatureStatus {
    /** Feature id from the compat declaration. */
    readonly feature: string;
    /** Current lifecycle state. */
    readonly phase: CompatStatusPhase;
    /** Effective policy; omitted declarations behave as `optional`. */
    readonly policy: 'optional' | 'core';
    /** Services the feature waits for. */
    readonly requires: readonly string[];
    /** Required services that are not currently available. */
    readonly missing: readonly string[];
    /** Why the feature was disabled or fell back, when applicable. */
    readonly reason?: string;
}
/** Partial update accepted by the store. Passing `reason: undefined` clears it. */
export interface CompatStatusUpdate {
    readonly phase?: CompatStatusPhase;
    readonly policy?: 'optional' | 'core';
    readonly requires?: readonly string[];
    readonly missing?: readonly string[];
    readonly reason?: string;
}
/** Observable, immutable snapshots of feature compatibility states. */
export interface CompatStatusStore {
    /** Current snapshot; replaced on every change. */
    getSnapshot(): readonly CompatFeatureStatus[];
    /** Subscribe to changes; returns an unsubscribe function. */
    subscribe(listener: () => void): () => void;
    /** Merge one feature's state, creating a pending entry when absent. */
    update(feature: string, update: CompatStatusUpdate): void;
    /** Remove every entry; useful when a plugin tears down or in tests. */
    reset(): void;
}
/**
 * Create one plugin-owned compatibility status store.
 *
 * The store is intentionally instance-based. Bundling it into separate plugin
 * artifacts creates separate instances, not a cross-plugin singleton.
 * @returns an empty observable store.
 */
export declare function createCompatStatusStore(): CompatStatusStore;
