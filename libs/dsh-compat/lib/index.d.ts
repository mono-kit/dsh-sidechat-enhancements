import type { CompatStatusStore } from './status.js';
export { createCompatStatusStore } from './status.js';
export type { CompatFeatureStatus, CompatStatusPhase, CompatStatusUpdate } from './status.js';
export type { CompatStatusStore };
export * from './runtime-checks.js';
export * from './issues.js';
type CapabilityGroups = Readonly<Record<string, readonly string[]>>;
/** Feature-specific sub-shapes checked in addition to the service-level surfaces. */
export interface CompatCapabilities {
    /**
     * Dot paths from the Context into an object, followed by the methods the
     * feature calls. A missing path or method disables the feature.
     */
    readonly required?: CapabilityGroups;
    /**
     * Optional capabilities. An absent path or method is allowed; a present value
     * of the wrong type disables the feature so it cannot fail later at call time.
     */
    readonly optional?: CapabilityGroups;
}
/** Names of the runtime service surfaces that have a compatibility checker. */
export declare function listDshCompatSurfaces(): readonly string[];
/**
 * Wrap a DSH Context without changing its API shape.
 *
 * The wrapper intercepts only the pieces needed for compatibility:
 * - `ctx.inject(deps, callback)` validates adapted services before invoking the
 *   callback, so a feature does not mount when its required shape changed. The
 *   callback receives a wrapped Context, including contexts created below it.
 * - `ctx.get(name)` returns `undefined` for an adapted Remote namespace that is
 *   missing required methods, letting optional features degrade as if absent.
 * - Every other property/method is delegated to the original Context, with
 *   functions bound to the original so Cordis internals keep working.
 *
 * @param ctx - original DSH Context (or a test stand-in with the same shape).
 * @returns a wrapped Context with the same type.
 */
export declare function wrapDshContext<C extends object>(ctx: C): C;
/** Compatibility policy for one independently mountable feature. */
export type CompatPolicy = 'optional' | 'core';
/** Event passed to a feature or plugin compatibility callback. */
export interface CompatEvent {
    /** Feature key, or the core feature that blocked the plugin. */
    readonly feature: string;
    /** Why the primary mount is unavailable or why a fallback/ warning was used. */
    readonly reason: string;
}
/** Declaration for one independently mountable feature. */
export interface CompatFeature<Ctx> {
    /** Missing optional features are skipped; a missing core feature blocks the plugin. Defaults to optional. */
    readonly policy?: CompatPolicy;
    /** DSH service names injected into this feature's own Cordis child scope. */
    readonly requires?: readonly string[];
    /** Functional sub-shapes beyond whole-service checks, separate from Cordis injection names. */
    readonly capabilities?: CompatCapabilities;
    /** Standard DSH feature entry point. It receives a normal DSH-shaped Context. */
    readonly mount: (ctx: Ctx) => unknown;
    /** Optional simpler implementation used when the primary API contract is unavailable. */
    readonly fallback?: (ctx: Ctx) => unknown;
    /** Called once when the feature becomes disabled with a reason. */
    readonly onDisabled?: (event: CompatEvent) => void;
    /** Called when the primary contract is unavailable but a fallback carries the feature. */
    readonly onWarning?: (event: CompatEvent) => void;
}
/** One plugin-local compatibility declaration. */
export interface CompatDefinition<Ctx> {
    readonly features: Readonly<Record<string, CompatFeature<Ctx>>>;
    /** Called when a core feature is unavailable; no business feature is mounted then. */
    readonly onBlocked?: (event: CompatEvent) => void;
}
/** Options for one mount run. */
export interface RunCompatOptions {
    /** Optional render-free status sink; omitting it keeps the existing behavior. */
    readonly status?: CompatStatusStore;
}
/**
 * Declare one feature per independently degradable behavior.
 *
 * The object is read by {@link runCompat}; business modules stay unaware of it.
 */
export declare function defineCompat<Ctx>(definition: CompatDefinition<Ctx>): CompatDefinition<Ctx>;
/** Static feature metadata kept in the single plugin manifest (`src/compat.manifest.ts`). */
export interface DshCompatManifestFeature {
    readonly policy?: CompatPolicy;
    readonly requires?: readonly string[];
    readonly capabilities?: CompatCapabilities;
}
/** One runtime half of a plugin compatibility manifest. */
export interface DshCompatManifestSection {
    readonly features: Readonly<Record<string, DshCompatManifestFeature>>;
}
/** A plugin's single hand-written manifest; generated per-runtime files bind `mount` from markers. */
export interface DshCompatManifest {
    readonly host?: DshCompatManifestSection;
    readonly client?: DshCompatManifestSection;
}
/**
 * Declare the host/client feature manifest consumed by the compat build
 * generator. `mount` fields are resolved from `@compat-feature` source markers;
 * this helper is intentionally data-only.
 */
export declare function defineDshCompatManifest<const M extends DshCompatManifest>(manifest: M): M;
/**
 * Mount each declared feature in its own Cordis child Fiber, preflight its
 * required DSH API shape, and run per-feature fallback/hooks on failure.
 *
 * The gate keeps a reference to each feature Fiber; this is what allows a
 * later compatibility failure (or plugin disposal) to remove that feature's
 * slots, listeners and timers without any feature-specific cleanup code.
 *
 * @param ctx - DSH plugin Context (wrapped or raw).
 * @param compat - declaration returned by {@link defineCompat}.
 * @returns a disposer for all feature scopes; Cordis also owns them as children.
 */
export declare function runCompat<Ctx extends object>(ctx: Ctx, compat: CompatDefinition<Ctx>, options?: RunCompatOptions): () => void;
