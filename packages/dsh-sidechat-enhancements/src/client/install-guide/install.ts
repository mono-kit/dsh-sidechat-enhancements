/** Explicit user-consented installation/activation of the official side-chat plugin. */
import type { ClientContext } from '../context.ts';
import { en } from '../locales.ts';
import type { BundleInfo, ChangeResult, TypertRemoteNamespaceMap } from '../../../types';
import { dismissInstallFeedback, showInstallFeedback } from '../notices/center.ts';
import { hasOfficialSideChatRemote } from '../official-sidechat-remote.ts';
import {
  OFFICIAL_MIN_VERSION, OFFICIAL_PACKAGE, OFFICIAL_VERSION, officialSideChat, officialVersionAtLeast,
} from './state.ts';

/** Official generated Host plugin-manager Remote used by the fallback card. */
type PluginManagerRemote = TypertRemoteNamespaceMap['pluginManager'];

/** The installation facts the bundle page renders for the official plugin. */
export interface OfficialSideChatStatus {
  /** Whether the plugin-manager Remote is available at all. */
  readonly manager: boolean
  readonly installed: boolean
  readonly enabled: boolean
  /** Whether the official Remote namespace is currently mounted. */
  readonly active: boolean
  readonly version?: string
  /** The version the Host catalog pairs with this DSH build. */
  readonly expected: string
  /** The minimum declared by the root version file. */
  readonly minimum: string
  readonly error?: string
}

/** Wait this long for the official client Remote after a successful change. */
const ACTIVATION_WAIT_MS = 4500

/** The one installation currently running, shared by every installer entry point. */
let activeInstall: Promise<void> | null = null

/** Identity of the current installation attempt; stale timers compare against it. */
let installAttempt = 0

/** Pending activation timeout, cleared by a later attempt or feature teardown. */
let activationTimer: ReturnType<typeof setTimeout> | undefined

/** Drop the pending activation timeout so it cannot report on a later attempt. */
function clearActivationTimer(): void {
  if (activationTimer === undefined) return
  clearTimeout(activationTimer)
  activationTimer = undefined
}

/** Invalidate the pending activation watch, for example when the guide feature unloads. */
export function cancelOfficialSideChatActivationWatch(): void {
  installAttempt += 1
  clearActivationTimer()
}

/** Reset the shared install state between tests or a fresh Client apply. */
export function resetOfficialSideChatInstallState(): void {
  cancelOfficialSideChatActivationWatch()
  activeInstall = null
}

/**
 * Whether the installed official plugin satisfies this enhancement's minimum
 * contract. Newer versions are supported even when the catalog target is older;
 * matching the catalog is only an installation concern.
 * @param status - inspected official-plugin state.
 * @returns true when the installed version is known and at least the minimum.
 */
export function officialSideChatMeetsMinimum(status: OfficialSideChatStatus): boolean {
  return status.version !== undefined && officialVersionAtLeast(status.version, status.minimum)
}

/**
 * Whether the official plugin is enabled, active, in sync and supported.
 * @param status - inspected official-plugin state.
 * @returns true only for a healthy, supported plugin.
 */
export function officialSideChatReady(status: OfficialSideChatStatus): boolean {
  return status.installed && status.active && status.enabled && officialSideChatMeetsMinimum(status)
}

/** Render the human-readable part of a plugin-manager or Remote failure. */
function managementErrorText(t: (key: string) => string, error: {
  readonly code?: string
  readonly message?: string
  readonly diagnostic?: string
}): string {
  return error.diagnostic?.trim() || error.message?.trim() || error.code || t('officialManagerRequestFailed')
}

/** Throw when a change was accepted as a request but failed to apply. */
function assertApplied(change: ChangeResult, fallback: string, t: (key: string) => string): boolean {
  const { application } = change
  if (application === 'failed' || application === 'overridden' || application === 'cancelled') {
    throw new Error(change.error === undefined ? fallback : managementErrorText(t, change.error))
  }
  return application === 'restart-required'
}

/** Build a registry spec pinned to the catalog version; preseve local/git specs. */
function installSpecOf(bundle: BundleInfo | undefined, version: string): string {
  const raw = bundle?.installTarget?.spec ?? OFFICIAL_PACKAGE
  if (raw === OFFICIAL_PACKAGE) return `${OFFICIAL_PACKAGE}@${version}`
  if (raw.startsWith(`${OFFICIAL_PACKAGE}@`)) return raw
  return raw
}

/**
 * Read the official bundle's install/enable/version state without changing it.
 * @param ctx - Client context carrying the plugin-manager Remote.
 * @param t - bundle translator for the fallback error text.
 * @returns the current status, including a missing-manager or list error.
 */
export async function inspectOfficialSideChat(
  ctx: ClientContext,
  t: (key: string) => string = (key) => en[key],
): Promise<OfficialSideChatStatus> {
  const read = ctx.get.bind(ctx) as (name: string) => unknown;
  const active = hasOfficialSideChatRemote(ctx);
  const manager = read('remote.pluginManager') as PluginManagerRemote | undefined;
  if (manager === undefined) {
    return { manager: false, installed: false, enabled: false, active, expected: OFFICIAL_VERSION, minimum: OFFICIAL_MIN_VERSION };
  }
  try {
    const listed = await manager.listBundles({ names: [OFFICIAL_PACKAGE] });
    if (!listed.ok) {
      return { manager: true, installed: false, enabled: false, active, expected: OFFICIAL_VERSION, minimum: OFFICIAL_MIN_VERSION, error: managementErrorText(t, listed.error) };
    }
    const bundle = listed.value.find(entry => entry.name === OFFICIAL_PACKAGE);
    const expected = bundle?.installTarget?.version ?? OFFICIAL_VERSION;
    const installed = bundle?.installed === true;
    const version = bundle?.version;
    return {
      manager: true,
      installed,
      enabled: bundle?.enabled === true,
      active,
      ...(version === undefined ? {} : { version }),
      expected,
      minimum: OFFICIAL_MIN_VERSION,
    };
  } catch (error) {
    return {
      manager: true, installed: false, enabled: false, active, expected: OFFICIAL_VERSION, minimum: OFFICIAL_MIN_VERSION,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Install or enable the official side-chat bundle after the user clicks the
 * fallback card. Never runs during activation.
 * @param ctx - Client context carrying the plugin-manager Remote.
 * @param t - bundle translator for user-visible copy.
 * @param options - `force` also installs when a namespace is already active.
 * @returns completion of the installation/activation attempt.
 */
export function installOfficialSideChat(
  ctx: ClientContext,
  t: (key: string) => string,
  options: { readonly force?: boolean } = {},
): Promise<void> {
  if (activeInstall !== null) return activeInstall
  const run = installOnce(ctx, t, options).finally(() => {
    if (activeInstall === run) activeInstall = null
  })
  activeInstall = run
  return run
}

/** Run one installation attempt; callers share it through `installOfficialSideChat`. */
async function installOnce(
  ctx: ClientContext,
  t: (key: string) => string,
  options: { readonly force?: boolean } = {},
): Promise<void> {
  const read = ctx.get.bind(ctx) as (name: string) => unknown
  if (!options.force && hasOfficialSideChatRemote(ctx)) {
    officialSideChat.markAvailable()
    return
  }
  const manager = read('remote.pluginManager') as PluginManagerRemote | undefined
  if (manager === undefined) {
    officialSideChat.markFailed(t('installUnavailable'))
    showInstallFeedback(t('installUnavailable'), undefined, 'error')
    return
  }
  dismissInstallFeedback()
  clearActivationTimer()
  const attempt = ++installAttempt
  officialSideChat.beginInstall()
  try {
    const listed = await manager.listBundles({ names: [OFFICIAL_PACKAGE] })
    if (!listed.ok) throw new Error(managementErrorText(t, listed.error))
    const bundle = listed.value.find(entry => entry.name === OFFICIAL_PACKAGE)
    const expected = bundle?.installTarget?.version ?? OFFICIAL_VERSION
    const installed = bundle?.installed === true
    const installedSupported = installed && bundle.version !== undefined
      && officialVersionAtLeast(bundle.version)
    const needsTarget = !installed || !installedSupported
    if (needsTarget && !officialVersionAtLeast(expected)) {
      const message = `${t('installBelowMinimum')} (>= ${OFFICIAL_MIN_VERSION})`
      officialSideChat.markFailed(message)
      showInstallFeedback(message, undefined, 'error')
      return
    }
    let message: string
    let restart = false
    if (installed && !installedSupported) {
      // DSH's updateBundle removes the installed version, installs the target
      // and restores the previous version if installation fails. Calling
      // installBundle directly is refused with "already-installed" while HMR is
      // active, so replace an unsupported old version through the update API.
      // Never replace a newer version that already meets the minimum.
      // The generated Remote validates the argument count: pass the optional
      // options slot explicitly so updateBundle reaches the Host RPC.
      const updated = await manager.updateBundle(OFFICIAL_PACKAGE, expected, undefined)
      if (!updated.ok) throw new Error(managementErrorText(t, updated.error))
      if (updated.value.step !== 'install') {
        const failure = updated.value.result.error
        throw new Error(failure === undefined ? t('installFailed') : managementErrorText(t, failure))
      }
      restart = assertApplied(updated.value.result, t('installFailed'), t)
      message = restart ? t('installRestart') : t('installSuccess')
    } else if (!installed) {
      const spec = installSpecOf(bundle, expected)
      const result = await manager.installBundle(spec, {
        expected: { name: OFFICIAL_PACKAGE, version: expected },
        enabled: true,
      })
      if (!result.ok) throw new Error(managementErrorText(t, result.error))
      restart = assertApplied(result.value, t('installFailed'), t)
      message = restart ? t('installRestart') : t('installSuccess')
    } else {
      // The installed version already meets the minimum: distinguish disabled
      // from an enabled bundle whose Remote failed to activate.
      const enabled = await manager.setBundleEnabled(OFFICIAL_PACKAGE, true)
      if (!enabled.ok) throw new Error(managementErrorText(t, enabled.error))
      restart = assertApplied(enabled.value, t('installFailed'), t)
      message = bundle.enabled
        ? t('installAlreadyEnabled')
        : restart ? t('installRestart') : t('installSuccess')
    }
    officialSideChat.markInstalled()
    showInstallFeedback(message, undefined, restart ? 'neutral' : 'success')
    // A restart-required change is saved but cannot activate in this process.
    // Do not watch for activation (or later report that it timed out): the
    // notice already tells the user to restart DSH.
    if (restart) return
    activationTimer = globalThis.setTimeout(() => {
      activationTimer = undefined
      if (attempt !== installAttempt) return
      if (officialSideChat.getSnapshot().status !== 'installed') return
      officialSideChat.markFailed(t('installActivationTimeout'))
      showInstallFeedback(t('installActivationTimeout'), undefined, 'error')
    }, ACTIVATION_WAIT_MS)
    return
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    officialSideChat.markFailed(message)
      showInstallFeedback(t('installFailed'), undefined, 'error')
    ctx.logger?.warn(`side-chat: official plugin installation failed (${message})`)
  }
}
