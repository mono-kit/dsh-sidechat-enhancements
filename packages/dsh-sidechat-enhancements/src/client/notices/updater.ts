/** Discover and install a newer sidechat build published for the running DSH line. */
import packageManifest from '../../../package.json';
import type { ClientContext } from '../context.ts';

/** Package whose compatible release is offered by the DSH version warning. */
export const SELF_PACKAGE = '@monozx/dsh-sidechat-enhancements';

/** Version of the currently running sidechat bundle. */
export const SELF_VERSION = packageManifest.version;

/** One published candidate as reported by DSH's registry lookup. */
export interface SelfUpdateVersion {
  readonly version: string;
  readonly tags: readonly string[];
  readonly prerelease: boolean;
  readonly deprecated?: string;
  readonly bundle: boolean;
  readonly incompatible?: unknown;
}

/** The subset of `pluginManager.listVersions()` the self-update check relies on. */
export type SelfUpdateVersionList =
  | {
    readonly status: 'listed';
    readonly installed: string;
    readonly registry: string | null;
    readonly versions: readonly SelfUpdateVersion[];
  }
  | {
    readonly status: 'refused';
    readonly problem: string;
    readonly reason: string;
  };

/** A release that can replace the installed bundle from a registry. */
export interface SelfUpdateCandidate {
  readonly version: string;
  readonly registry: string | null;
}

/** Result of checking whether a usable newer release exists. */
export type SelfUpdateCheck =
  | { readonly status: 'available'; readonly installed: string; readonly candidate: SelfUpdateCandidate }
  | { readonly status: 'none' }
  | { readonly status: 'unavailable'; readonly reason: string }
  | { readonly status: 'error'; readonly reason: string };

/** Result of asking DSH to install the selected release. */
export interface SelfUpdateOutcome {
  readonly ok: boolean;
  readonly restartRequired: boolean;
  readonly error?: string;
}

interface RemoteProblem {
  readonly code?: string;
  readonly message?: string;
  readonly diagnostic?: string;
}

type ManagerResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: RemoteProblem };

interface SelfUpdateManager {
  listVersions(name: string, options?: Record<string, never>): Promise<ManagerResult<SelfUpdateVersionList>>;
  updateBundle(
    name: string,
    version: string,
    options?: { readonly registry?: string | null },
  ): Promise<ManagerResult<{
    readonly step: 'check' | 'remove' | 'install';
    readonly to: string;
    readonly result: {
      readonly application: string;
      readonly error?: RemoteProblem;
    };
  }>>;
}

function managerOf(ctx: Pick<ClientContext, 'get'>): SelfUpdateManager | undefined {
  try {
    const read = ctx.get.bind(ctx) as (name: string) => unknown;
    return read('remote.pluginManager') as SelfUpdateManager | undefined;
  } catch {
    return undefined;
  }
}

function problemText(problem: RemoteProblem | undefined): string | undefined {
  const text = problem?.diagnostic?.trim() || problem?.message?.trim() || problem?.code?.trim();
  return text === undefined || text.length === 0 ? undefined : text;
}

function errorText(error: unknown): string {
  return error instanceof Error && error.message.trim().length > 0 ? error.message : String(error);
}

/**
 * Derive the npm dist-tag that marks releases for a DSH release line.
 * @param dshVersion - running DSH release version.
 * @returns `dsh-<major>.<minor>`, or undefined when the version is not valid.
 */
export function releaseTagForDsh(dshVersion: string): string | undefined {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(dshVersion.trim());
  if (match === null) return undefined;
  return `dsh-${Number(match[1])}.${Number(match[2])}`;
}

/**
 * Pick the newest stable, non-deprecated bundle tagged for the running DSH line.
 * DSH already omits versions that are not newer than the installed release.
 * @param list - result of DSH's registry version listing.
 * @param dshVersion - running DSH release version.
 * @returns the installable candidate, or undefined when none matches.
 */
export function selectSelfUpdate(
  list: SelfUpdateVersionList,
  dshVersion: string,
): SelfUpdateCandidate | undefined {
  if (list.status !== 'listed') return undefined;
  const tag = releaseTagForDsh(dshVersion);
  if (tag === undefined) return undefined;
  const version = list.versions.find(candidate => candidate.version !== list.installed
    && candidate.bundle
    && !candidate.prerelease
    && candidate.deprecated === undefined
    && candidate.incompatible === undefined
    && candidate.tags.includes(tag));
  return version === undefined ? undefined : { version: version.version, registry: list.registry };
}

/**
 * Ask DSH's Plugin Manager whether the registry offers a compatible newer build.
 * Non-registry installs are not updatable through this path and report unavailable.
 * @param ctx - Client context carrying `remote.pluginManager`.
 * @param dshVersion - running DSH release version.
 * @returns classified lookup result; failures never throw.
 */
export async function checkSelfUpdate(
  ctx: Pick<ClientContext, 'get'>,
  dshVersion: string,
): Promise<SelfUpdateCheck> {
  const manager = managerOf(ctx);
  if (manager === undefined) return { status: 'unavailable', reason: 'Plugin Manager is unavailable' };
  try {
    const answer = await manager.listVersions(SELF_PACKAGE, {});
    if (!answer.ok) return { status: 'error', reason: problemText(answer.error) ?? 'Plugin Manager request failed' };
    const list = answer.value;
    if (list.status === 'refused') {
      return {
        status: list.problem === 'not-updatable' ? 'unavailable' : 'error',
        reason: list.reason,
      };
    }
    const candidate = selectSelfUpdate(list, dshVersion);
    return candidate === undefined
      ? { status: 'none' }
      : { status: 'available', installed: list.installed, candidate };
  } catch (error) {
    return { status: 'error', reason: errorText(error) };
  }
}

/**
 * Install the chosen release through the Plugin Manager from the registry that
 * supplied the version list. DSH replaces the installed bundle and rolls back
 * its own removal if the target installation fails.
 * @param ctx - Client context carrying `remote.pluginManager`.
 * @param candidate - version and registry returned by {@link checkSelfUpdate}.
 * @returns whether the update was applied and whether it needs a restart.
 */
export async function installSelfUpdate(
  ctx: Pick<ClientContext, 'get'>,
  candidate: SelfUpdateCandidate,
): Promise<SelfUpdateOutcome> {
  const failed = (error: string): SelfUpdateOutcome => ({ ok: false, restartRequired: false, error });
  const manager = managerOf(ctx);
  if (manager === undefined) return failed('Plugin Manager is unavailable');
  try {
    const answer = await manager.updateBundle(SELF_PACKAGE, candidate.version, { registry: candidate.registry });
    if (!answer.ok) return failed(problemText(answer.error) ?? 'Plugin Manager request failed');
    const { step, result } = answer.value;
    if (step !== 'install') return failed(problemText(result.error) ?? `Update stopped at ${step}`);
    if (result.application === 'failed' || result.application === 'cancelled' || result.application === 'overridden') {
      return failed(problemText(result.error) ?? `Update ${result.application}`);
    }
    return { ok: true, restartRequired: result.application === 'restart-required' };
  } catch (error) {
    return failed(errorText(error));
  }
}
