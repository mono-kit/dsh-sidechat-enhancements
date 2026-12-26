/** Compat and release checks project into the shared notice center. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { wrapDshContext } from '@monozx/dsh-compat'
import { compatStatus } from '../src/client/compat-status.ts'
import { noticeCenter } from '../src/client/notices/center.ts'
import {
  dismissDshWarning,
  isDshWarningDismissed,
} from '../src/client/notices/dsh-warning-dismissal.ts'
import { startNoticeSources } from '../src/client/notices/index.tsx'
import { clearUpdateReceipt, consumeUpdateReceipt, writeUpdateReceipt } from '../src/client/notices/update-receipt.ts'
import { SELF_VERSION } from '../src/client/notices/updater.ts'

const { findCompatibleReleaseMock } = vi.hoisted(() => ({ findCompatibleReleaseMock: vi.fn() }))
vi.mock('@monozx/dsh-release', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@monozx/dsh-release')>()
  return {
    ...actual,
    findCompatibleRelease: findCompatibleReleaseMock,
    checkSelfUpdate: async (
      ctx: { get?: (name: string) => unknown },
      dshVersion: string,
      identity: { packageName: string; installedVersion: string },
    ) => {
      const detection = await findCompatibleReleaseMock({
        packageName: identity.packageName,
        dshVersion,
        installedVersion: identity.installedVersion,
      })
      if (detection.status === 'error') return { status: 'error', reason: detection.reason }
      if (detection.status === 'none') {
        return {
          status: 'none',
          ...(detection.latestVersion === undefined ? {} : { latestVersion: detection.latestVersion }),
        }
      }
      const candidate = {
        version: detection.release.version,
        registry: detection.release.registry,
      }
      const manager = ctx.get?.('remote.pluginManager') as {
        listBundles?: () => Promise<{ ok: boolean; value?: Array<{ name: string; update?: string }>; error?: { code?: string; message?: string; diagnostic?: string } }>
      } | undefined
      if (manager?.listBundles === undefined) return { status: 'unavailable', reason: 'Plugin Manager is unavailable' }
      const answer = await manager.listBundles()
      if (!answer.ok) {
        const error = answer.error
        return {
          status: 'unavailable',
          reason: error?.diagnostic ?? error?.message ?? error?.code ?? 'Plugin Manager request failed',
        }
      }
      const bundle = answer.value?.find(item => item.name === identity.packageName)
      if (bundle?.update !== 'registry') {
        return { status: 'unavailable', reason: 'this installation is not updatable from the npm registry' }
      }
      return { status: 'available', installed: identity.installedVersion, candidate }
    },
  }
})

type SourceContext = Parameters<typeof startNoticeSources>[0]

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
    clear: () => { values.clear() },
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() { return values.size },
  }
}

let storage: Storage

const COPY: Record<string, string> = {
  dshUpdateAction: 'Update to {version}',
  dshUpdateBusy: 'Updating to {version}…',
  dshUpdateComplete: 'Updated to {version}',
  dshUpdateFailed: 'Could not update to {version}',
  dshVersionDetail: 'Running DSH: {current}\nDeclared support: {supported} (validated baseline: {baseline})',
  dshUpdateAvailable: 'Update available: {version}',
  featureShortcut: 'Shortcuts',
  featureClosedHistory: 'Closed history',
  featureActivity: 'Activity',
  phasePending: 'Waiting',
  phaseDisabled: 'Disabled',
  phaseFallback: 'Fallback',
}

function translate(key: string): string {
  return COPY[key] ?? key
}

function contextWithVersion(version?: string, manager?: unknown): SourceContext {
  return {
    get: (name: string) => {
      if (name === 'remote.pluginManager') return manager
      return name === 'modules' && version !== undefined
        ? { manifest: { release: { version } } }
        : undefined
    },
  } as unknown as SourceContext
}

let disposers: Array<() => void> = []

function start(ctx: SourceContext, t: (key: string) => string = translate): void {
  disposers.push(startNoticeSources(ctx, t))
}

const REGISTRY = 'https://registry.npmjs.org/'
const CANDIDATE_RELEASE = {
  name: '@monozx/dsh-sidechat-enhancements',
  version: '0.4.1',
  registry: REGISTRY,
  support: { supportedRange: '^0.4.0-alpha.1' },
}

function availableDetection(): void {
  findCompatibleReleaseMock.mockResolvedValue({
    status: 'found',
    release: CANDIDATE_RELEASE,
    latestVersion: '0.4.1',
  })
}

function availableManager(updateBundle?: ReturnType<typeof vi.fn>) {
  return {
    listBundles: vi.fn(async () => ({
      ok: true as const,
      value: [{ name: '@monozx/dsh-sidechat-enhancements', update: 'registry' }],
    })),
    ...updateBundle === undefined ? {} : { updateBundle },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage)
  noticeCenter.clear()
  compatStatus.reset()
  clearUpdateReceipt()
  findCompatibleReleaseMock.mockReset()
  findCompatibleReleaseMock.mockResolvedValue({ status: 'none' })
})

afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
  noticeCenter.clear()
  compatStatus.reset()
  clearUpdateReceipt()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('startNoticeSources', () => {
  it('aggregates compat issues into one sticky notice and removes it when resolved', async () => {
    start(contextWithVersion())
    compatStatus.update('shortcut', {
      phase: 'pending', requires: ['shortcuts'], missing: ['shortcuts'],
    })
    compatStatus.update('closed-history', {
      phase: 'disabled', requires: [], missing: [], reason: 'sidebarRight: method missing',
    })

    await vi.advanceTimersByTimeAsync(1499)
    expect(noticeCenter.getSnapshot()).toEqual([])
    await vi.advanceTimersByTimeAsync(1)

    const notices = noticeCenter.getSnapshot()
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({
      policy: 'sticky',
      tone: 'warning',
      message: 'unavailable',
      dismissible: true,
    })
    expect(notices[0]?.id).toContain('compat:')
    expect(notices[0]?.title).toContain('Shortcuts — Waiting (missing: shortcuts)')
    expect(notices[0]?.title).toContain('Closed history — Disabled (sidebarRight: method missing)')

    compatStatus.update('shortcut', { phase: 'active', missing: [] })
    compatStatus.update('closed-history', { phase: 'active', missing: [] })
    expect(noticeCenter.getSnapshot()).toEqual([])
  })

  it('shows a version warning for an unsupported DSH release after the settle delay', async () => {
    start(contextWithVersion('0.4.0-alpha.1'))
    expect(noticeCenter.getSnapshot()).toEqual([])
    await vi.advanceTimersByTimeAsync(1499)
    expect(noticeCenter.getSnapshot()).toEqual([])
    await vi.advanceTimersByTimeAsync(1)

    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: 'dsh-version:0.4.0-alpha.1',
      policy: 'sticky',
      tone: 'warning',
      message: 'dshVersionUnsupported',
      title: 'Running DSH: 0.4.0-alpha.1\nDeclared support: ^0.3.0-rc.2 (validated baseline: 0.3.0-rc.2)',
    })])
  })

  it('folds compat issues into the unsupported-version warning instead of stacking a second notice', async () => {
    start(contextWithVersion('0.4.0-alpha.1'))
    compatStatus.update('activity', {
      phase: 'disabled', requires: [], missing: [], reason: 'mark missing',
    })

    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toHaveLength(1)
    const notice = noticeCenter.getSnapshot()[0]
    expect(notice).toMatchObject({
      id: 'dsh-version:0.4.0-alpha.1',
      tone: 'warning',
      message: 'dshVersionUnsupportedIncompatible',
    })
    expect(notice?.id).not.toContain('compat:')
    expect(notice?.title).toContain('Running DSH: 0.4.0-alpha.1')
    expect(notice?.title).toContain('Declared support: ^0.3.0-rc.2 (validated baseline: 0.3.0-rc.2)')
    expect(notice?.title).toContain('Activity — Disabled (mark missing)')

    compatStatus.update('activity', { phase: 'fallback', reason: 'fallback mode' })
    expect(noticeCenter.getSnapshot()).toHaveLength(1)
    expect(noticeCenter.getSnapshot()[0]?.title).toContain('Activity — Fallback (fallback mode)')

    compatStatus.update('activity', { phase: 'active', missing: [] })
    expect(noticeCenter.getSnapshot()).toHaveLength(1)
    expect(noticeCenter.getSnapshot()[0]).toMatchObject({
      message: 'dshVersionUnsupported',
      title: 'Running DSH: 0.4.0-alpha.1\nDeclared support: ^0.3.0-rc.2 (validated baseline: 0.3.0-rc.2)',
    })
  })

  it('does not show a separate compat banner when the unsupported-version warning was dismissed', async () => {
    dismissDshWarning({ dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }, 1234, storage)
    start(contextWithVersion('0.4.0-alpha.1'))
    compatStatus.update('activity', { phase: 'disabled', reason: 'mark missing' })
    await vi.advanceTimersByTimeAsync(1600)
    expect(findCompatibleReleaseMock).toHaveBeenCalledOnce()
    expect(noticeCenter.getSnapshot()).toEqual([])
  })

  it('checks for a compatible release in the background after dismissal without showing the static warning', async () => {
    dismissDshWarning({ dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }, 1234, storage)
    start(contextWithVersion('0.4.0-alpha.1'))
    expect(noticeCenter.getSnapshot()).toEqual([])
    expect(findCompatibleReleaseMock).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1500)
    await vi.advanceTimersByTimeAsync(0)
    expect(findCompatibleReleaseMock).toHaveBeenCalledExactlyOnceWith({
      packageName: '@monozx/dsh-sidechat-enhancements',
      dshVersion: '0.4.0-alpha.1',
      installedVersion: SELF_VERSION,
    })
    expect(noticeCenter.getSnapshot()).toEqual([])
  })

  it('shows the update warning again after dismissal when a compatible release exists', async () => {
    dismissDshWarning({ dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }, 1234, storage)
    availableDetection()
    start(contextWithVersion('0.4.0-alpha.1', availableManager()))
    expect(noticeCenter.getSnapshot()).toEqual([])

    await vi.advanceTimersByTimeAsync(1500)
    await vi.advanceTimersByTimeAsync(0)
    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: 'dsh-version:0.4.0-alpha.1',
      tone: 'warning',
      title: expect.stringContaining('Update available: 0.4.1'),
      action: expect.objectContaining({ label: 'Update to 0.4.1' }),
    })])
  })

  it('re-shows the candidate warning when the static warning is dismissed before the lookup finishes', async () => {
    let resolveDetection: ((value: unknown) => void) | undefined
    findCompatibleReleaseMock.mockReturnValue(new Promise((resolve) => { resolveDetection = resolve }))
    start(contextWithVersion('0.4.0-alpha.1', availableManager()))
    await vi.advanceTimersByTimeAsync(1500)
    const id = 'dsh-version:0.4.0-alpha.1'
    expect(noticeCenter.getSnapshot()).toHaveLength(1)

    noticeCenter.dismiss(id)
    dismissDshWarning({ dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }, 1234, storage)
    expect(noticeCenter.getSnapshot()).toEqual([])

    resolveDetection?.({
      status: 'found',
      release: CANDIDATE_RELEASE,
      latestVersion: '0.4.1',
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id,
      action: expect.objectContaining({ label: 'Update to 0.4.1' }),
    })])
  })

  it('reads the release through the compat-wrapped context', async () => {
    const wrapped = wrapDshContext(contextWithVersion('0.4.0-alpha.1')) as unknown as SourceContext
    start(wrapped)
    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: 'dsh-version:0.4.0-alpha.1',
    })])
  })

  it('offers a compatible release detected from npm on the unsupported DSH warning', async () => {
    availableDetection()
    const manager = availableManager()
    start(contextWithVersion('0.4.0-alpha.1', manager))
    await vi.advanceTimersByTimeAsync(1500)
    const notice = noticeCenter.getSnapshot()[0]
    expect(findCompatibleReleaseMock).toHaveBeenCalledExactlyOnceWith({
      packageName: '@monozx/dsh-sidechat-enhancements',
      dshVersion: '0.4.0-alpha.1',
      installedVersion: SELF_VERSION,
    })
    expect(manager.listBundles).toHaveBeenCalledOnce()
    expect(notice).toMatchObject({
      id: 'dsh-version:0.4.0-alpha.1',
      tone: 'warning',
      title: expect.stringContaining('Update available: 0.4.1'),
      action: { label: 'Update to 0.4.1' },
    })
  })

  it('confirms a completed update when the replacement bundle starts', async () => {
    writeUpdateReceipt('0.3.0', SELF_VERSION)
    start(contextWithVersion('0.4.0-alpha.1'))
    expect(noticeCenter.getSnapshot()[0]).toMatchObject({
      id: `self-update:${SELF_VERSION}`,
      tone: 'success',
      message: `Updated to ${SELF_VERSION}`,
    })
    expect(consumeUpdateReceipt()).toBeUndefined()
    expect(noticeCenter.getSnapshot().filter(notice => notice.id.startsWith('self-update:'))).toHaveLength(1)
  })

  it('reports a rolled-back update and still offers the compatible release on the warning', async () => {
    availableDetection()
    writeUpdateReceipt(SELF_VERSION, '0.4.1')
    start(contextWithVersion('0.4.0-alpha.1', availableManager()))
    expect(noticeCenter.getSnapshot()[0]).toMatchObject({
      id: 'self-update-failed:0.4.1',
      tone: 'error',
      message: 'Could not update to 0.4.1',
    })
    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'self-update-failed:0.4.1', tone: 'error' }),
      expect.objectContaining({
        id: 'dsh-version:0.4.0-alpha.1',
        action: expect.objectContaining({ label: 'Update to 0.4.1' }),
      }),
    ]))
  })

  it('keeps the warning non-actionable when DSH cannot update the local install', async () => {
    availableDetection()
    const manager = {
      listBundles: vi.fn(async () => ({
        ok: true as const,
        value: [{ name: '@monozx/dsh-sidechat-enhancements', source: 'file:/tmp/sidechat.tgz' }],
      })),
    }
    start(contextWithVersion('0.4.0-alpha.1', manager))
    await vi.advanceTimersByTimeAsync(1500)
    await vi.advanceTimersByTimeAsync(0)
    const notice = noticeCenter.getSnapshot()[0]
    expect(notice).toMatchObject({ message: 'dshVersionUnsupported', tone: 'warning' })
    expect(notice?.action).toBeUndefined()
    expect(findCompatibleReleaseMock).toHaveBeenCalledOnce()
    expect(manager.listBundles).toHaveBeenCalledOnce()
  })

  it('installs the chosen release from the listed registry and reports progress', async () => {
    availableDetection()
    let resolveUpdate: ((value: unknown) => void) | undefined
    const pending = new Promise(resolve => { resolveUpdate = resolve })
    const updateBundle = vi.fn(() => pending)
    const manager = availableManager(updateBundle)
    start(contextWithVersion('0.4.0-alpha.1', manager))
    await vi.advanceTimersByTimeAsync(1500)

    noticeCenter.getSnapshot()[0]?.action?.onClick()
    await vi.advanceTimersByTimeAsync(0)
    expect(updateBundle).toHaveBeenCalledExactlyOnceWith('@monozx/dsh-sidechat-enhancements', '0.4.1', { registry: REGISTRY })
    expect(noticeCenter.getSnapshot()[0]).toMatchObject({
      message: 'Updating to 0.4.1…', tone: 'warning', dismissible: false,
    })
    expect(noticeCenter.getSnapshot()[0]?.action).toBeUndefined()
    expect(consumeUpdateReceipt()).toEqual({ from: SELF_VERSION, to: '0.4.1', startedAt: expect.any(Number) })

    resolveUpdate?.({
      ok: true,
      value: { from: '0.3.1', to: '0.4.1', step: 'install', result: { application: 'applied' } },
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(noticeCenter.getSnapshot()[0]).toMatchObject({
      id: 'dsh-version:0.4.0-alpha.1', message: 'Updated to 0.4.1', tone: 'success',
    })
    expect(noticeCenter.getSnapshot()[0]?.action).toBeUndefined()
  })

  it('keeps a retry action when installing the chosen release fails', async () => {
    availableDetection()
    const updateBundle = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        value: {
          from: '0.3.1', to: '0.4.1', step: 'install',
          result: { application: 'failed', error: { diagnostic: 'registry rejected 0.4.1' } },
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        value: { from: '0.3.1', to: '0.4.1', step: 'install', result: { application: 'applied' } },
      })
    start(contextWithVersion('0.4.0-alpha.1', availableManager(updateBundle)))
    await vi.advanceTimersByTimeAsync(1500)

    noticeCenter.getSnapshot()[0]?.action?.onClick()
    await vi.advanceTimersByTimeAsync(0)
    const failed = noticeCenter.getSnapshot()[0]
    expect(consumeUpdateReceipt()).toBeUndefined()
    expect(failed).toMatchObject({
      message: 'Could not update to 0.4.1', tone: 'error', title: 'registry rejected 0.4.1',
      action: { label: 'Update to 0.4.1' },
    })

    failed?.action?.onClick()
    await vi.advanceTimersByTimeAsync(0)
    expect(updateBundle).toHaveBeenCalledTimes(2)
    expect(noticeCenter.getSnapshot()[0]).toMatchObject({ message: 'Updated to 0.4.1', tone: 'success' })
  })

  it('does not warn for a supported or unadvertised DSH release', async () => {
    start(contextWithVersion('0.3.0-rc.2'))
    start(contextWithVersion())
    await vi.advanceTimersByTimeAsync(1600)
    expect(findCompatibleReleaseMock).not.toHaveBeenCalled()
    expect(noticeCenter.getSnapshot()).toEqual([])
  })

  it('cleans up pending timers and emitted notices on dispose', async () => {
    start(contextWithVersion('0.4.0-alpha.1'))
    disposers.pop()?.()
    await vi.advanceTimersByTimeAsync(2000)
    expect(noticeCenter.getSnapshot()).toEqual([])
  })

  it('keeps a matching dismissal across a simulated page refresh', async () => {
    dismissDshWarning({ dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }, 1234, storage)

    start(contextWithVersion('0.4.0-alpha.1'))
    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toEqual([])
    expect(isDshWarningDismissed({ dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }, storage)).toBe(true)

    noticeCenter.clear()
    start(contextWithVersion('0.4.0-alpha.1'))
    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toEqual([])
  })

  it('warns again when the DSH release changes', async () => {
    dismissDshWarning({ dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }, 1234, storage)

    start(contextWithVersion('0.4.0-alpha.2'))
    await vi.advanceTimersByTimeAsync(1500)

    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: 'dsh-version:0.4.0-alpha.2',
      message: 'dshVersionUnsupported',
    })])
  })

  it('warns again when the plugin version changes', async () => {
    dismissDshWarning({ dshVersion: '0.4.0-alpha.1', pluginVersion: '0.3.0' }, 1234, storage)

    start(contextWithVersion('0.4.0-alpha.1'))
    await vi.advanceTimersByTimeAsync(1500)

    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: 'dsh-version:0.4.0-alpha.1',
      message: 'dshVersionUnsupported',
    })])
  })

  it('clears the dismissal on plugin teardown so a later enable warns again', async () => {
    const identity = { dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }
    dismissDshWarning(identity, 1234, storage)
    start(contextWithVersion('0.4.0-alpha.1'))
    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toEqual([])

    disposers.pop()?.()
    expect(isDshWarningDismissed(identity, storage)).toBe(false)

    start(contextWithVersion('0.4.0-alpha.1'))
    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: 'dsh-version:0.4.0-alpha.1',
      message: 'dshVersionUnsupported',
    })])
  })

  it('keeps the dismissal when teardown follows pagehide', async () => {
    const page = new EventTarget()
    vi.stubGlobal('window', page)
    const identity = { dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }
    dismissDshWarning(identity, 1234, storage)
    start(contextWithVersion('0.4.0-alpha.1'))
    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toEqual([])

    page.dispatchEvent(new Event('pagehide'))
    disposers.pop()?.()

    expect(isDshWarningDismissed(identity, storage)).toBe(true)
  })
})
