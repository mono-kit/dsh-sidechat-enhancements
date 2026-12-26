/**
 * Resolve a DSH plugin release from npm metadata and each candidate release's
 * own support.json. This package is independent of DSH and of DSH's Plugin
 * Manager: callers only supply the package name and their DSH version.
 */
import { compareVersions, isDshVersionSupported, isValidVersion } from './semver.js';
export { isDshVersionSupported } from './semver.js';
/** Default npm registry queried for package metadata. */
export const DEFAULT_REGISTRY = 'https://registry.npmjs.org/';
/** Default immutable-ish file origins used to read a release's support.json. */
export const DEFAULT_SUPPORT_BASE_URLS = [
    'https://cdn.jsdelivr.net/npm/',
    'https://unpkg.com/',
];
const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
const DEFAULT_TIMEOUT_MS = 10_000;
function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function errorMessage(error) {
    if (error instanceof Error && error.message.trim().length > 0)
        return error.message;
    const text = String(error).trim();
    return text.length > 0 ? text : 'unknown error';
}
function normalizeBaseUrl(value) {
    try {
        const url = new URL(value);
        if (url.protocol !== 'https:' && url.protocol !== 'http:')
            return undefined;
        url.search = '';
        url.hash = '';
        return `${url.href.replace(/\/+$/u, '')}/`;
    }
    catch {
        return undefined;
    }
}
function supportPath(value) {
    const segments = value.split('/');
    if (segments.length === 0 || segments.some(segment => segment.length === 0 || segment === '.' || segment === '..')) {
        return undefined;
    }
    return segments.map(segment => encodeURIComponent(segment)).join('/');
}
function encodedPackageName(packageName) {
    return packageName.startsWith('@')
        ? `@${encodeURIComponent(packageName.slice(1)).replaceAll('%2F', '%2f')}`
        : encodeURIComponent(packageName);
}
function isBundleVersion(metadata) {
    if (!isRecord(metadata.dsh) || !isRecord(metadata.dsh.bundle))
        return false;
    return typeof metadata.dsh.bundle.patch === 'string' && metadata.dsh.bundle.patch.trim().length > 0;
}
function readPackument(value) {
    if (!isRecord(value) || !isRecord(value.versions))
        return undefined;
    const versions = new Map();
    for (const [version, metadata] of Object.entries(value.versions)) {
        if (!isValidVersion(version) || !isRecord(metadata))
            continue;
        if (metadata.deprecated !== undefined)
            continue;
        if (typeof metadata.version === 'string' && metadata.version !== version)
            continue;
        if (!isBundleVersion(metadata))
            continue;
        versions.set(version, metadata);
    }
    const distTags = value['dist-tags'];
    const latestVersion = isRecord(distTags) && typeof distTags.latest === 'string'
        ? distTags.latest
        : undefined;
    return { ...(latestVersion === undefined ? {} : { latestVersion }), versions };
}
function readSupportPolicy(value) {
    if (!isRecord(value) || !isRecord(value.dsh))
        return undefined;
    const supportedRange = value.dsh.supportedRange;
    if (typeof supportedRange !== 'string' || supportedRange.trim().length === 0)
        return undefined;
    const baseline = typeof value.dsh.baseline === 'string' && value.dsh.baseline.trim().length > 0
        ? value.dsh.baseline.trim()
        : undefined;
    let requiredPlugins;
    if (value.requiredPlugins !== undefined) {
        if (!isRecord(value.requiredPlugins))
            return undefined;
        const entries = [];
        for (const [name, requirement] of Object.entries(value.requiredPlugins)) {
            if (!isRecord(requirement) || typeof requirement.minimumVersion !== 'string')
                return undefined;
            entries.push([name, { minimumVersion: requirement.minimumVersion }]);
        }
        requiredPlugins = Object.fromEntries(entries);
    }
    return {
        supportedRange: supportedRange.trim(),
        ...(baseline === undefined ? {} : { baseline }),
        ...(requiredPlugins === undefined ? {} : { requiredPlugins }),
    };
}
/**
 * Find the newest npm release of a DSH plugin whose own support.json accepts
 * the running DSH version. npm `dist-tags` are not used for compatibility:
 * every candidate is checked against its release's published range.
 * @param options - package, running DSH version, optional installed version and transport.
 * @returns a compatible release, none when no candidate accepts the version, or an error.
 */
export async function findCompatibleRelease(options) {
    const packageName = options.packageName.trim();
    if (!PACKAGE_NAME.test(packageName)) {
        return { status: 'error', reason: `invalid npm package name: ${options.packageName}` };
    }
    const dshVersion = options.dshVersion.trim();
    if (!isValidVersion(dshVersion)) {
        return { status: 'error', reason: `invalid DSH version: ${options.dshVersion}` };
    }
    const installedVersion = options.installedVersion?.trim();
    if (installedVersion !== undefined && !isValidVersion(installedVersion)) {
        return { status: 'error', reason: `invalid installed plugin version: ${options.installedVersion}` };
    }
    const registry = normalizeBaseUrl(options.registry ?? DEFAULT_REGISTRY);
    if (registry === undefined)
        return { status: 'error', reason: `invalid npm registry: ${String(options.registry)}` };
    const supportFile = supportPath(options.supportFile ?? 'support.json');
    if (supportFile === undefined)
        return { status: 'error', reason: `invalid support file path: ${String(options.supportFile)}` };
    const bases = [];
    for (const rawBase of options.supportBaseUrls ?? DEFAULT_SUPPORT_BASE_URLS) {
        const base = normalizeBaseUrl(rawBase);
        if (base === undefined)
            return { status: 'error', reason: `invalid support metadata origin: ${rawBase}` };
        bases.push(base);
    }
    if (bases.length === 0)
        return { status: 'error', reason: 'no support metadata origin configured' };
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== 'function')
        return { status: 'error', reason: 'fetch is unavailable' };
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
        return { status: 'error', reason: `invalid timeout: ${String(options.timeoutMs)}` };
    }
    const callerSignal = options.signal;
    const controller = new AbortController();
    let timedOut = false;
    const onAbort = () => { controller.abort(); };
    if (callerSignal !== undefined) {
        if (callerSignal.aborted)
            controller.abort();
        else
            callerSignal.addEventListener('abort', onAbort, { once: true });
    }
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeoutMs);
    const cleanup = () => {
        clearTimeout(timer);
        callerSignal?.removeEventListener('abort', onAbort);
    };
    const abortedReason = () => {
        if (callerSignal?.aborted === true)
            return 'request cancelled';
        if (timedOut)
            return `request timed out after ${timeoutMs} ms`;
        return undefined;
    };
    const requestJson = async (url) => {
        const cancelled = abortedReason();
        if (cancelled !== undefined)
            return { ok: false, reason: cancelled };
        try {
            const response = await fetchImpl(url, {
                headers: { accept: 'application/json' },
                signal: controller.signal,
            });
            if (!response.ok) {
                return { ok: false, reason: `HTTP ${response.status}`, status: response.status };
            }
            try {
                return { ok: true, value: await response.json() };
            }
            catch (error) {
                return { ok: false, reason: `invalid JSON response: ${errorMessage(error)}` };
            }
        }
        catch (error) {
            return { ok: false, reason: abortedReason() ?? errorMessage(error) };
        }
    };
    try {
        const packumentUrl = `${registry}${encodedPackageName(packageName)}`;
        const fetched = await requestJson(packumentUrl);
        if (!fetched.ok) {
            return { status: 'error', reason: `could not read ${packageName} from ${registry}: ${abortedReason() ?? fetched.reason}` };
        }
        const packument = readPackument(fetched.value);
        if (packument === undefined) {
            return { status: 'error', reason: `invalid npm metadata for ${packageName}` };
        }
        const candidates = [...packument.versions.keys()]
            .filter(version => installedVersion === undefined || compareVersions(version, installedVersion) > 0)
            .sort((left, right) => compareVersions(right, left));
        const latestVersion = packument.latestVersion === undefined ? {} : { latestVersion: packument.latestVersion };
        let lastSupportProblem;
        for (const version of candidates) {
            const cancelled = abortedReason();
            if (cancelled !== undefined)
                return { status: 'error', reason: cancelled };
            let support;
            let problem;
            for (const base of bases) {
                const url = `${base}${packageName}@${encodeURIComponent(version)}/${supportFile}`;
                const candidate = await requestJson(url);
                if (candidate.ok) {
                    support = readSupportPolicy(candidate.value);
                    if (support !== undefined)
                        break;
                    problem = `invalid support metadata at ${url}`;
                }
                else if (candidate.status !== 404) {
                    problem = candidate.reason;
                }
                if (abortedReason() !== undefined)
                    break;
            }
            if (support === undefined) {
                const cancelled = abortedReason();
                if (cancelled !== undefined)
                    return { status: 'error', reason: cancelled };
                if (problem !== undefined)
                    lastSupportProblem = `${packageName}@${version}: ${problem}`;
                continue;
            }
            if (isDshVersionSupported(dshVersion, support.supportedRange)) {
                return {
                    status: 'found',
                    release: { name: packageName, version, registry, support },
                    ...latestVersion,
                };
            }
        }
        if (lastSupportProblem !== undefined)
            return { status: 'error', reason: lastSupportProblem };
        return { status: 'none', ...latestVersion };
    }
    finally {
        cleanup();
    }
}
