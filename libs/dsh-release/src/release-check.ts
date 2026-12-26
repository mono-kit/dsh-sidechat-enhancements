/**
 * Resolve a DSH plugin release from npm metadata and each candidate release's
 * own support.json. This package is independent of DSH and of DSH's Plugin
 * Manager: callers only supply the package name and their DSH version.
 */
import { compareVersions, isDshVersionSupported, isValidVersion } from './semver.js'

export { isDshVersionSupported } from './semver.js'

/** Default npm registry queried for package metadata. */
export const DEFAULT_REGISTRY = 'https://registry.npmjs.org/'

/** Default immutable-ish file origins used to read a release's support.json. */
export const DEFAULT_SUPPORT_BASE_URLS = [
  'https://cdn.jsdelivr.net/npm/',
  'https://unpkg.com/',
] as const

/** The response shape this library needs from fetch. */
export interface ReleaseResponse {
  readonly ok: boolean
  readonly status: number
  json(): Promise<unknown>
}

/** The request init shape this library passes to fetch. */
export interface ReleaseRequestInit {
  readonly headers?: Readonly<Record<string, string>>
  readonly signal?: AbortSignal
}

/** Fetch-compatible implementation; defaults to globalThis.fetch. */
export type ReleaseFetch = (url: string, init?: ReleaseRequestInit) => Promise<ReleaseResponse>

/** The compatibility policy a released plugin publishes in support.json. */
export interface DshSupportPolicy {
  /** Exact or caret range of DSH versions the release supports. */
  readonly supportedRange: string
  /** DSH release the plugin build was validated against, when declared. */
  readonly baseline?: string
  /** Minimum versions of other plugins this release requires, when declared. */
  readonly requiredPlugins?: Readonly<Record<string, { readonly minimumVersion: string }>>
}

/** A published plugin release whose own support.json accepts the running DSH version. */
export interface CompatiblePluginRelease {
  readonly name: string
  readonly version: string
  /** Normalized npm registry that supplied the package metadata. */
  readonly registry: string
  /** Policy read from the candidate release's support.json. */
  readonly support: DshSupportPolicy
}

/** Result of looking for the newest release compatible with the running DSH version. */
export type CompatibleReleaseResult =
  | {
    readonly status: 'found'
    readonly release: CompatiblePluginRelease
    /** The npm latest dist-tag observed alongside the release, for diagnostics. */
    readonly latestVersion?: string
  }
  | {
    readonly status: 'none'
    readonly latestVersion?: string
  }
  | {
    readonly status: 'error'
    readonly reason: string
  }

/** Inputs for {@link findCompatibleRelease}. */
export interface FindCompatibleReleaseOptions {
  /** npm package name of the DSH plugin bundle. */
  readonly packageName: string
  /** Running DSH version, such as `0.4.0-alpha.1`. */
  readonly dshVersion: string
  /**
   * Installed plugin version. When supplied, only releases newer than this are
   * considered. Omit it to find the newest release compatible with the DSH line.
   */
  readonly installedVersion?: string
  /** npm registry base URL; defaults to the public npm registry. */
  readonly registry?: string
  /** Path of the support policy inside the package; defaults to `support.json`. */
  readonly supportFile?: string
  /** Origins that serve package files; tried in order. */
  readonly supportBaseUrls?: readonly string[]
  /** Fetch implementation, injectable for tests or a custom transport. */
  readonly fetch?: ReleaseFetch
  /** Caller cancellation for the whole lookup. */
  readonly signal?: AbortSignal
  /** Overall time budget in milliseconds; defaults to 10 seconds. */
  readonly timeoutMs?: number
}

const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/
const DEFAULT_TIMEOUT_MS = 10_000

interface FetchedJsonOk {
  readonly ok: true
  readonly value: unknown
}

interface FetchedJsonFailed {
  readonly ok: false
  readonly reason: string
  readonly status?: number
}

type FetchedJson = FetchedJsonOk | FetchedJsonFailed

interface Packument {
  readonly latestVersion?: string
  readonly versions: ReadonlyMap<string, Readonly<Record<string, unknown>>>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message
  const text = String(error).trim()
  return text.length > 0 ? text : 'unknown error'
}

function normalizeBaseUrl(value: string): string | undefined {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined
    url.search = ''
    url.hash = ''
    return `${url.href.replace(/\/+$/u, '')}/`
  } catch {
    return undefined
  }
}

function supportPath(value: string): string | undefined {
  const segments = value.split('/')
  if (segments.length === 0 || segments.some(segment => segment.length === 0 || segment === '.' || segment === '..')) {
    return undefined
  }
  return segments.map(segment => encodeURIComponent(segment)).join('/')
}

function encodedPackageName(packageName: string): string {
  return packageName.startsWith('@')
    ? `@${encodeURIComponent(packageName.slice(1)).replaceAll('%2F', '%2f')}`
    : encodeURIComponent(packageName)
}

function isBundleVersion(metadata: Readonly<Record<string, unknown>>): boolean {
  if (!isRecord(metadata.dsh) || !isRecord(metadata.dsh.bundle)) return false
  return typeof metadata.dsh.bundle.patch === 'string' && metadata.dsh.bundle.patch.trim().length > 0
}

function readPackument(value: unknown): Packument | undefined {
  if (!isRecord(value) || !isRecord(value.versions)) return undefined
  const versions = new Map<string, Readonly<Record<string, unknown>>>()
  for (const [version, metadata] of Object.entries(value.versions)) {
    if (!isValidVersion(version) || !isRecord(metadata)) continue
    if (metadata.deprecated !== undefined) continue
    if (typeof metadata.version === 'string' && metadata.version !== version) continue
    if (!isBundleVersion(metadata)) continue
    versions.set(version, metadata)
  }
  const distTags = value['dist-tags']
  const latestVersion = isRecord(distTags) && typeof distTags.latest === 'string'
    ? distTags.latest
    : undefined
  return { ...(latestVersion === undefined ? {} : { latestVersion }), versions }
}

function readSupportPolicy(value: unknown): DshSupportPolicy | undefined {
  if (!isRecord(value) || !isRecord(value.dsh)) return undefined
  const supportedRange = value.dsh.supportedRange
  if (typeof supportedRange !== 'string' || supportedRange.trim().length === 0) return undefined
  const baseline = typeof value.dsh.baseline === 'string' && value.dsh.baseline.trim().length > 0
    ? value.dsh.baseline.trim()
    : undefined
  let requiredPlugins: Record<string, { readonly minimumVersion: string }> | undefined
  if (value.requiredPlugins !== undefined) {
    if (!isRecord(value.requiredPlugins)) return undefined
    const entries: Array<[string, { minimumVersion: string }]> = []
    for (const [name, requirement] of Object.entries(value.requiredPlugins)) {
      if (!isRecord(requirement) || typeof requirement.minimumVersion !== 'string') return undefined
      entries.push([name, { minimumVersion: requirement.minimumVersion }])
    }
    requiredPlugins = Object.fromEntries(entries)
  }
  return {
    supportedRange: supportedRange.trim(),
    ...(baseline === undefined ? {} : { baseline }),
    ...(requiredPlugins === undefined ? {} : { requiredPlugins }),
  }
}

/**
 * Find the newest npm release of a DSH plugin whose own support.json accepts
 * the running DSH version. npm `dist-tags` are not used for compatibility:
 * every candidate is checked against its release's published range.
 * @param options - package, running DSH version, optional installed version and transport.
 * @returns a compatible release, none when no candidate accepts the version, or an error.
 */
export async function findCompatibleRelease(
  options: FindCompatibleReleaseOptions,
): Promise<CompatibleReleaseResult> {
  const packageName = options.packageName.trim()
  if (!PACKAGE_NAME.test(packageName)) {
    return { status: 'error', reason: `invalid npm package name: ${options.packageName}` }
  }
  const dshVersion = options.dshVersion.trim()
  if (!isValidVersion(dshVersion)) {
    return { status: 'error', reason: `invalid DSH version: ${options.dshVersion}` }
  }
  const installedVersion = options.installedVersion?.trim()
  if (installedVersion !== undefined && !isValidVersion(installedVersion)) {
    return { status: 'error', reason: `invalid installed plugin version: ${options.installedVersion}` }
  }
  const registry = normalizeBaseUrl(options.registry ?? DEFAULT_REGISTRY)
  if (registry === undefined) return { status: 'error', reason: `invalid npm registry: ${String(options.registry)}` }
  const supportFile = supportPath(options.supportFile ?? 'support.json')
  if (supportFile === undefined) return { status: 'error', reason: `invalid support file path: ${String(options.supportFile)}` }
  const bases: string[] = []
  for (const rawBase of options.supportBaseUrls ?? DEFAULT_SUPPORT_BASE_URLS) {
    const base = normalizeBaseUrl(rawBase)
    if (base === undefined) return { status: 'error', reason: `invalid support metadata origin: ${rawBase}` }
    bases.push(base)
  }
  if (bases.length === 0) return { status: 'error', reason: 'no support metadata origin configured' }
  const fetchImpl = options.fetch ?? (globalThis.fetch as unknown as ReleaseFetch | undefined)
  if (typeof fetchImpl !== 'function') return { status: 'error', reason: 'fetch is unavailable' }
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return { status: 'error', reason: `invalid timeout: ${String(options.timeoutMs)}` }
  }

  const callerSignal = options.signal
  const controller = new AbortController()
  let timedOut = false
  const onAbort = (): void => { controller.abort() }
  if (callerSignal !== undefined) {
    if (callerSignal.aborted) controller.abort()
    else callerSignal.addEventListener('abort', onAbort, { once: true })
  }
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const cleanup = (): void => {
    clearTimeout(timer)
    callerSignal?.removeEventListener('abort', onAbort)
  }
  const abortedReason = (): string | undefined => {
    if (callerSignal?.aborted === true) return 'request cancelled'
    if (timedOut) return `request timed out after ${timeoutMs} ms`
    return undefined
  }
  const requestJson = async (url: string): Promise<FetchedJson> => {
    const cancelled = abortedReason()
    if (cancelled !== undefined) return { ok: false, reason: cancelled }
    try {
      const response = await fetchImpl(url, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      })
      if (!response.ok) {
        return { ok: false, reason: `HTTP ${response.status}`, status: response.status }
      }
      try {
        return { ok: true, value: await response.json() }
      } catch (error) {
        return { ok: false, reason: `invalid JSON response: ${errorMessage(error)}` }
      }
    } catch (error) {
      return { ok: false, reason: abortedReason() ?? errorMessage(error) }
    }
  }

  try {
    const packumentUrl = `${registry}${encodedPackageName(packageName)}`
    const fetched = await requestJson(packumentUrl)
    if (!fetched.ok) {
      return { status: 'error', reason: `could not read ${packageName} from ${registry}: ${abortedReason() ?? fetched.reason}` }
    }
    const packument = readPackument(fetched.value)
    if (packument === undefined) {
      return { status: 'error', reason: `invalid npm metadata for ${packageName}` }
    }
    const candidates = [...packument.versions.keys()]
      .filter(version => installedVersion === undefined || compareVersions(version, installedVersion) > 0)
      .sort((left, right) => compareVersions(right, left))
    const latestVersion = packument.latestVersion === undefined ? {} : { latestVersion: packument.latestVersion }
    let lastSupportProblem: string | undefined
    for (const version of candidates) {
      const cancelled = abortedReason()
      if (cancelled !== undefined) return { status: 'error', reason: cancelled }
      let support: DshSupportPolicy | undefined
      let problem: string | undefined
      for (const base of bases) {
        const url = `${base}${packageName}@${encodeURIComponent(version)}/${supportFile}`
        const candidate = await requestJson(url)
        if (candidate.ok) {
          support = readSupportPolicy(candidate.value)
          if (support !== undefined) break
          problem = `invalid support metadata at ${url}`
        } else if (candidate.status !== 404) {
          problem = candidate.reason
        }
        if (abortedReason() !== undefined) break
      }
      if (support === undefined) {
        const cancelled = abortedReason()
        if (cancelled !== undefined) return { status: 'error', reason: cancelled }
        if (problem !== undefined) lastSupportProblem = `${packageName}@${version}: ${problem}`
        continue
      }
      if (isDshVersionSupported(dshVersion, support.supportedRange)) {
        return {
          status: 'found',
          release: { name: packageName, version, registry, support },
          ...latestVersion,
        }
      }
    }
    if (lastSupportProblem !== undefined) return { status: 'error', reason: lastSupportProblem }
    return { status: 'none', ...latestVersion }
  } finally {
    cleanup()
  }
}
