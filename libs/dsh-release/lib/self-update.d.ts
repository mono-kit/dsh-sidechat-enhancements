/** Generic self-update discovery and installation for DSH plugin bundles. */
import { type ReleaseFetch } from './release-check.js';
import type { DshContextLike } from './dsh-version.js';
/** Identity of the installed plugin bundle that may be updated. */
export interface SelfUpdateIdentity {
    /** npm package name of the bundle. */
    readonly packageName: string;
    /** Version currently loaded by DSH. */
    readonly installedVersion: string;
}
/** A release that can replace the installed bundle from a registry. */
export interface SelfUpdateCandidate {
    readonly version: string;
    readonly registry: string;
}
/** Result of checking whether a usable newer release exists. */
export type SelfUpdateCheck = {
    readonly status: 'available';
    readonly installed: string;
    readonly candidate: SelfUpdateCandidate;
} | {
    readonly status: 'none';
    readonly latestVersion?: string;
} | {
    readonly status: 'unavailable';
    readonly reason: string;
} | {
    readonly status: 'error';
    readonly reason: string;
};
/** Result of asking DSH to install the selected release. */
export interface SelfUpdateOutcome {
    readonly ok: boolean;
    readonly restartRequired: boolean;
    readonly error?: string;
}
/** Optional overrides for the independent npm lookup. */
export interface CheckSelfUpdateOptions {
    readonly fetch?: ReleaseFetch;
    readonly registry?: string;
    readonly signal?: AbortSignal;
    readonly timeoutMs?: number;
}
/**
 * Detect a newer compatible release directly from npm metadata and each
 * release's support.json. DSH's Plugin Manager is consulted only afterwards,
 * to confirm that this installation can be updated from the registry.
 * @param ctx - context carrying `remote.pluginManager`.
 * @param dshVersion - running DSH release version.
 * @param identity - package name and installed version.
 * @param options - optional transport overrides for tests or a custom lookup.
 * @returns classified lookup result; failures never throw.
 */
export declare function checkSelfUpdate(ctx: Pick<DshContextLike, 'get'>, dshVersion: string, identity: SelfUpdateIdentity, options?: CheckSelfUpdateOptions): Promise<SelfUpdateCheck>;
/**
 * Install the chosen release through the Plugin Manager from the registry that
 * supplied the compatible release. DSH replaces the installed bundle and rolls
 * back its own removal if the target installation fails.
 * @param ctx - context carrying `remote.pluginManager`.
 * @param identity - package name and installed version.
 * @param candidate - version and registry returned by {@link checkSelfUpdate}.
 * @returns whether the update was applied and whether it needs a restart.
 */
export declare function installSelfUpdate(ctx: Pick<DshContextLike, 'get'>, identity: SelfUpdateIdentity, candidate: SelfUpdateCandidate): Promise<SelfUpdateOutcome>;
