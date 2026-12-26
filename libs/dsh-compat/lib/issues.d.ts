/** User-facing projection of compat feature states into actionable issues. */
import type { CompatFeatureStatus } from './status.js';
/** One feature state that deserves a user-facing notice. */
export interface CompatStatusIssue {
    readonly feature: string;
    readonly phase: 'pending' | 'disabled' | 'fallback';
    readonly detail: string;
}
/** Locale keys for the user-facing names of supported optional features. */
export declare const COMPAT_FEATURE_KEYS: Readonly<Record<string, string>>;
/** Locale keys for the phases a feature can be in when it deserves a notice. */
export declare const COMPAT_PHASE_KEYS: Readonly<Record<CompatStatusIssue['phase'], string>>;
/** Options controlling which compat states are projected as notices. */
export interface CollectCompatIssuesOptions {
    /** Feature ids the caller handles separately or intentionally hides. */
    readonly excludeFeatures?: readonly string[];
}
/**
 * Project statuses into the states a user can act on: a missing required
 * service, an unavailable contract, or a feature that runs through a fallback.
 * @param snapshot - current compat status entries.
 * @param options - feature exclusions.
 * @returns issues in declaration order.
 */
export declare function collectCompatIssues(snapshot: readonly CompatFeatureStatus[], options?: CollectCompatIssuesOptions): readonly CompatStatusIssue[];
/**
 * Format compat issues as visible, localized detail lines for notice bodies.
 * @param issues - issues collected from the compat status store.
 * @param t - notice translator.
 * @returns one line per affected feature, with its phase and technical reason.
 */
export declare function formatCompatIssues(issues: readonly CompatStatusIssue[], t: (key: string) => string): string;
