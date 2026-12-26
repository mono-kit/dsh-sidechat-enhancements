/** Generic self-update discovery and installation for DSH plugin bundles. */
import { findCompatibleRelease, type ReleaseFetch } from './release-check.js'
import type { DshContextLike } from './dsh-version.js'

/** Identity of the installed plugin bundle that may be updated. */
export interface SelfUpdateIdentity {
  /** npm package name of the bundle. */
  readonly packageName: string
  /** Version currently loaded by DSH. */
  readonly installedVersion: string
}

/** A release that can replace the installed bundle from a registry. */
export interface SelfUpdateCandidate {
  readonly version: string
  readonly registry: string
}

/** Result of checking whether a usable newer release exists. */
export type SelfUpdateCheck =
  | { readonly status: 'available'; readonly installed: string; readonly candidate: SelfUpdateCandidate }
  | { readonly status: 'none'; readonly latestVersion?: string }
  | { readonly status: 'unavailable'; readonly reason: string }
  | { readonly status: 'error'; readonly reason: string }

/** Result of asking DSH to install the selected release. */
export interface SelfUpdateOutcome {
  readonly ok: boolean
  readonly restartRequired: boolean
  readonly error?: string
}

/** Optional overrides for the independent npm lookup. */
export interface CheckSelfUpdateOptions {
  readonly fetch?: ReleaseFetch
  readonly registry?: string
  readonly signal?: AbortSignal
  readonly timeoutMs?: number
}

interface RemoteProblem {
  readonly code?: string
  readonly message?: string
  readonly diagnostic?: string
}

type ManagerResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: RemoteProblem }

interface UpdatableBundle {
  readonly name: string
  /** DSH reports `registry` only for an npm-installed, updatable bundle. */
  readonly update?: 'registry' | 'git'
}

interface SelfUpdateManager {
  listBundles(): Promise<ManagerResult<readonly UpdatableBundle[]>>
  updateBundle(
    name: string,
    version: string,
    options?: { readonly registry?: string },
  ): Promise<ManagerResult<{
    readonly step: 'check' | 'remove' | 'install'
    readonly to: string
    readonly result: {
      readonly application: string
      readonly error?: RemoteProblem
    }
  }>>
}

function managerOf(ctx: Pick<DshContextLike, 'get'>): SelfUpdateManager | undefined {
  try {
    const read = ctx.get.bind(ctx) as (name: string) => unknown
    return read('remote.pluginManager') as SelfUpdateManager | undefined
  } catch {
    return undefined
  }
}

function problemText(problem: RemoteProblem | undefined): string | undefined {
  const text = problem?.diagnostic?.trim() || problem?.message?.trim() || problem?.code?.trim()
  return text === undefined || text.length === 0 ? undefined : text
}

function errorText(error: unknown): string {
  return error instanceof Error && error.message.trim().length > 0 ? error.message : String(error)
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
export async function checkSelfUpdate(
  ctx: Pick<DshContextLike, 'get'>,
  dshVersion: string,
  identity: SelfUpdateIdentity,
  options: CheckSelfUpdateOptions = {},
): Promise<SelfUpdateCheck> {
  const detection = await findCompatibleRelease({
    packageName: identity.packageName,
    dshVersion,
    installedVersion: identity.installedVersion,
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    ...(options.registry === undefined ? {} : { registry: options.registry }),
    ...(options.signal === undefined ? {} : { signal: options.signal }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
  })
  if (detection.status === 'error') return { status: 'error', reason: detection.reason }
  if (detection.status === 'none') {
    return {
      status: 'none',
      ...(detection.latestVersion === undefined ? {} : { latestVersion: detection.latestVersion }),
    }
  }
  const candidate: SelfUpdateCandidate = {
    version: detection.release.version,
    registry: detection.release.registry,
  }
  const manager = managerOf(ctx)
  if (manager === undefined || typeof manager.listBundles !== 'function') {
    return { status: 'unavailable', reason: 'Plugin Manager is unavailable' }
  }
  try {
    const answer = await manager.listBundles()
    if (!answer.ok) {
      return { status: 'unavailable', reason: problemText(answer.error) ?? 'Plugin Manager request failed' }
    }
    const bundle = answer.value.find(item => item.name === identity.packageName)
    if (bundle?.update !== 'registry') {
      return { status: 'unavailable', reason: 'this installation is not updatable from the npm registry' }
    }
    return { status: 'available', installed: identity.installedVersion, candidate }
  } catch (error) {
    return { status: 'unavailable', reason: errorText(error) }
  }
}

/**
 * Install the chosen release through the Plugin Manager from the registry that
 * supplied the compatible release. DSH replaces the installed bundle and rolls
 * back its own removal if the target installation fails.
 * @param ctx - context carrying `remote.pluginManager`.
 * @param identity - package name and installed version.
 * @param candidate - version and registry returned by {@link checkSelfUpdate}.
 * @returns whether the update was applied and whether it needs a restart.
 */
export async function installSelfUpdate(
  ctx: Pick<DshContextLike, 'get'>,
  identity: SelfUpdateIdentity,
  candidate: SelfUpdateCandidate,
): Promise<SelfUpdateOutcome> {
  const failed = (error: string): SelfUpdateOutcome => ({ ok: false, restartRequired: false, error })
  const manager = managerOf(ctx)
  if (manager === undefined) return failed('Plugin Manager is unavailable')
  try {
    const answer = await manager.updateBundle(identity.packageName, candidate.version, { registry: candidate.registry })
    if (!answer.ok) return failed(problemText(answer.error) ?? 'Plugin Manager request failed')
    const { step, result } = answer.value
    if (step !== 'install') return failed(problemText(result.error) ?? `Update stopped at ${step}`)
    if (result.application === 'failed' || result.application === 'cancelled' || result.application === 'overridden') {
      return failed(problemText(result.error) ?? `Update ${result.application}`)
    }
    return { ok: true, restartRequired: result.application === 'restart-required' }
  } catch (error) {
    return failed(errorText(error))
  }
}
