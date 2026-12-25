/**
 * Shared state and operations for the Plugins-page status panel and the
 * installation guide. Both entry points inspect the same plugin-manager state,
 * follow the same events, and start the same single-flight install action.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { ClientContext } from '../context.ts'
import {
  inspectOfficialSideChat, installOfficialSideChat, officialSideChatMeetsMinimum,
  officialSideChatReady, type OfficialSideChatStatus,
} from './install.ts'
import { officialActionText } from './status-copy.ts'
import { officialSideChat, officialVersionAtLeast } from './state.ts'

/** Outcome of one inspection, also suitable for a Check-again result notice. */
export interface OfficialSideChatRefreshResult {
  readonly ok: boolean
  readonly status?: OfficialSideChatStatus
  readonly error?: string
}

/** State and actions shared by the guide dialog and the Plugins-page panel. */
export interface OfficialSideChatStatusController {
  readonly status: OfficialSideChatStatus | null
  readonly error: string | null
  readonly busy: boolean
  readonly checking: boolean
  readonly checkResult: 'success' | 'error' | null
  readonly unavailable: boolean
  readonly settled: boolean
  /** Installing or updating is required but the catalog target is below the minimum. */
  readonly targetBlocked: boolean
  readonly actionLabel: string
  readonly canAct: boolean
  readonly canCheck: boolean
  refresh(): Promise<OfficialSideChatRefreshResult>
  runCheck(): Promise<OfficialSideChatRefreshResult>
  runAction(): Promise<void>
}

/**
 * Inspect the official plugin, keep the latest status fresh, and expose its
 * install/check operations.
 * @param ctx - Client root carrying the Remote and event surfaces.
 * @param t - bundle translator.
 * @param active - whether this view is visible and should keep itself fresh.
 * @returns the controller rendered by the guide and panel.
 */
export function useOfficialSideChatStatus(
  ctx: ClientContext,
  t: (key: string) => string,
  active = true,
): OfficialSideChatStatusController {
  const [status, setStatus] = useState<OfficialSideChatStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState(false)
  const [checkResult, setCheckResult] = useState<'success' | 'error' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (): Promise<OfficialSideChatRefreshResult> => {
    try {
      const next = await inspectOfficialSideChat(ctx, t)
      setStatus(next)
      setError(null)
      if (!next.manager) return { ok: false, error: t('officialManagerUnavailable') }
      if (next.error !== undefined) return { ok: false, error: next.error }
      return { ok: true, status: next }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      setError(message)
      return { ok: false, error: message }
    }
  }, [ctx, t])

  useEffect(() => {
    if (!active) return
    let disposed = false
    const run = (): void => { if (!disposed) void refresh() }
    run()
    const offChanged = ctx.remote.$on('plugin-manager/changed', run)
    const offReset = ctx.on('connection/reset', run)
    return () => {
      disposed = true
      offChanged()
      offReset()
    }
  }, [active, ctx, refresh])

  // A successful install can activate the official Remote without another
  // plugin-manager event; refresh a visible view when availability flips.
  const availability = useSyncExternalStore(officialSideChat.subscribe, officialSideChat.getSnapshot)
  useEffect(() => {
    if (active && availability.status === 'available') void refresh()
  }, [active, availability.status, refresh])

  const runCheck = useCallback(async (): Promise<OfficialSideChatRefreshResult> => {
    setChecking(true)
    setCheckResult(null)
    try {
      const result = await refresh()
      setCheckResult(result.ok ? 'success' : 'error')
      return result
    } finally {
      setChecking(false)
    }
  }, [refresh])

  const runAction = useCallback(async (): Promise<void> => {
    setBusy(true)
    setError(null)
    setCheckResult(null)
    try {
      await installOfficialSideChat(ctx, t, { force: true })
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setBusy(false)
    }
  }, [ctx, refresh, t])

  const unavailable = status?.manager === false || status?.error !== undefined || error !== null
  const settled = status !== null && officialSideChatReady(status)
  const targetSupported = status === null || officialVersionAtLeast(status.expected)
  const needsTarget = status !== null && (!status.installed || !officialSideChatMeetsMinimum(status))
  const targetBlocked = needsTarget && !targetSupported
  const actionLabel = busy
    ? t('installInstalling')
    : status === null
      ? t('officialChecking')
        : unavailable
          ? t('officialManagerUnavailable')
          : !targetBlocked
            ? officialActionText(status, t)
            : t('officialStatusTargetBelowMinimum')
  const canAct = !busy && status !== null && !unavailable && !targetBlocked && !settled
  const canCheck = !checking && !busy
    && status !== null && status.installed && status.enabled && officialSideChatMeetsMinimum(status)

  return {
    status, error, busy, checking, checkResult,
    unavailable, settled, targetBlocked, actionLabel, canAct, canCheck,
    refresh, runCheck, runAction,
  }
}
