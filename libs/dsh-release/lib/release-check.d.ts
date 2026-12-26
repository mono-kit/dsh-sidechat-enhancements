export { isDshVersionSupported } from './semver.js';
/** Default npm registry queried for package metadata. */
export declare const DEFAULT_REGISTRY = "https://registry.npmjs.org/";
/** Default immutable-ish file origins used to read a release's support.json. */
export declare const DEFAULT_SUPPORT_BASE_URLS: readonly ["https://cdn.jsdelivr.net/npm/", "https://unpkg.com/"];
/** The response shape this library needs from fetch. */
export interface ReleaseResponse {
    readonly ok: boolean;
    readonly status: number;
    json(): Promise<unknown>;
}
/** The request init shape this library passes to fetch. */
export interface ReleaseRequestInit {
    readonly headers?: Readonly<Record<string, string>>;
    readonly signal?: AbortSignal;
}
/** Fetch-compatible implementation; defaults to globalThis.fetch. */
export type ReleaseFetch = (url: string, init?: ReleaseRequestInit) => Promise<ReleaseResponse>;
/** The compatibility policy a released plugin publishes in support.json. */
export interface DshSupportPolicy {
    /** Exact or caret range of DSH versions the release supports. */
    readonly supportedRange: string;
    /** DSH release the plugin build was validated against, when declared. */
    readonly baseline?: string;
    /** Minimum versions of other plugins this release requires, when declared. */
    readonly requiredPlugins?: Readonly<Record<string, {
        readonly minimumVersion: string;
    }>>;
}
/** A published plugin release whose own support.json accepts the running DSH version. */
export interface CompatiblePluginRelease {
    readonly name: string;
    readonly version: string;
    /** Normalized npm registry that supplied the package metadata. */
    readonly registry: string;
    /** Policy read from the candidate release's support.json. */
    readonly support: DshSupportPolicy;
}
/** Result of looking for the newest release compatible with the running DSH version. */
export type CompatibleReleaseResult = {
    readonly status: 'found';
    readonly release: CompatiblePluginRelease;
    /** The npm latest dist-tag observed alongside the release, for diagnostics. */
    readonly latestVersion?: string;
} | {
    readonly status: 'none';
    readonly latestVersion?: string;
} | {
    readonly status: 'error';
    readonly reason: string;
};
/** Inputs for {@link findCompatibleRelease}. */
export interface FindCompatibleReleaseOptions {
    /** npm package name of the DSH plugin bundle. */
    readonly packageName: string;
    /** Running DSH version, such as `0.4.0-alpha.1`. */
    readonly dshVersion: string;
    /**
     * Installed plugin version. When supplied, only releases newer than this are
     * considered. Omit it to find the newest release compatible with the DSH line.
     */
    readonly installedVersion?: string;
    /** npm registry base URL; defaults to the public npm registry. */
    readonly registry?: string;
    /** Path of the support policy inside the package; defaults to `support.json`. */
    readonly supportFile?: string;
    /** Origins that serve package files; tried in order. */
    readonly supportBaseUrls?: readonly string[];
    /** Fetch implementation, injectable for tests or a custom transport. */
    readonly fetch?: ReleaseFetch;
    /** Caller cancellation for the whole lookup. */
    readonly signal?: AbortSignal;
    /** Overall time budget in milliseconds; defaults to 10 seconds. */
    readonly timeoutMs?: number;
}
/**
 * Find the newest npm release of a DSH plugin whose own support.json accepts
 * the running DSH version. npm `dist-tags` are not used for compatibility:
 * every candidate is checked against its release's published range.
 * @param options - package, running DSH version, optional installed version and transport.
 * @returns a compatible release, none when no candidate accepts the version, or an error.
 */
export declare function findCompatibleRelease(options: FindCompatibleReleaseOptions): Promise<CompatibleReleaseResult>;
