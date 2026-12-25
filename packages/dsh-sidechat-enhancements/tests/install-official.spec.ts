/** Explicit official-plugin installation through the plugin-manager Remote. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cancelOfficialSideChatActivationWatch, inspectOfficialSideChat, installOfficialSideChat,
  officialSideChatReady, resetOfficialSideChatInstallState, type OfficialSideChatStatus,
} from '../src/client/install-guide/install.ts'
import { officialActionText, officialStatusText } from '../src/client/install-guide/Panel.tsx'
import {
  OFFICIAL_MIN_VERSION, OFFICIAL_PACKAGE, OFFICIAL_VERSION, officialSideChat, officialVersionAtLeast,
} from '../src/client/install-guide/state.ts'

/** Fake Client context exposing only the plugin-manager surface under test. */
function fakeClient(manager: unknown) {
  return {
    remote: { pluginManager: manager },
    get: (name: string) => name === 'remote.pluginManager' ? manager : undefined,
    logger: { warn: vi.fn() },
  } as never
}

const t = (key: string): string => key

beforeEach(() => { officialSideChat.reset() })
afterEach(() => {
  resetOfficialSideChatInstallState()
  vi.useRealTimers()
})

describe('official minimum version', () => {
  it('accepts the minimum and newer versions but rejects older or invalid versions', () => {
    expect(officialVersionAtLeast(OFFICIAL_MIN_VERSION)).toBe(true)
    expect(officialVersionAtLeast('0.4.0-alpha.2')).toBe(true)
    expect(officialVersionAtLeast('0.4.0')).toBe(true)
    expect(officialVersionAtLeast('0.4.1-alpha.1')).toBe(true)
    expect(officialVersionAtLeast('0.3.0-rc.1')).toBe(false)
    expect(officialVersionAtLeast('0.3.0-rc.5')).toBe(true)
    expect(officialVersionAtLeast('0.2.3')).toBe(false)
    expect(officialVersionAtLeast('not-a-version')).toBe(false)
  })

  it('orders prereleases, stable releases and build metadata by SemVer precedence', () => {
    expect(officialVersionAtLeast(`${OFFICIAL_MIN_VERSION}+build.1`)).toBe(true)
    expect(officialVersionAtLeast('0.3.0-rc.1', '0.3.0')).toBe(false)
    expect(officialVersionAtLeast('0.3.0', '0.3.0-rc.2')).toBe(true)
  })
})

describe('installOfficialSideChat', () => {
  it('refuses to install a catalog target below the minimum version', async () => {
    const installBundle = vi.fn()
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: false, enabled: false,
          installTarget: { spec: OFFICIAL_PACKAGE, version: '0.2.3-alpha.3' },
        }],
      }),
      installBundle,
    }), t)
    expect(installBundle).not.toHaveBeenCalled()
    expect(officialSideChat.getSnapshot().status).toBe('failed')
    expect(officialSideChat.getSnapshot().error).toContain('installBelowMinimum')
  })

  it('installs and enables the official bundle with the pinned version', async () => {
    const installBundle = vi.fn(async () => ({ ok: true as const, value: { application: 'applied' } }))
    const setBundleEnabled = vi.fn(async () => ({ ok: true as const, value: {} }))
    const manager = {
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: false, enabled: false,
          installTarget: { spec: `${OFFICIAL_PACKAGE}@${OFFICIAL_VERSION}`, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle,
      setBundleEnabled,
    }
    await installOfficialSideChat(fakeClient(manager), t)
    expect(installBundle).toHaveBeenCalledWith(
      `${OFFICIAL_PACKAGE}@${OFFICIAL_VERSION}`,
      { expected: { name: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION }, enabled: true },
    )
    expect(officialSideChat.getSnapshot().status).toBe('installed')
  })

  it('pins a bare catalog spec to the catalog version', async () => {
    const installBundle = vi.fn(async (_spec: string, _options: object) => ({ ok: true as const, value: { application: 'applied' } }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: false, enabled: false,
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle,
    }), t)
    expect(installBundle.mock.calls[0]?.[0]).toBe(`${OFFICIAL_PACKAGE}@${OFFICIAL_VERSION}`)
  })

  it('reports a failed application instead of marking it installed', async () => {
    const installBundle = vi.fn(async () => ({
      ok: true as const,
      value: { application: 'failed' as const, error: { code: 'operation-error', diagnostic: 'registry mismatch' } },
    }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({ ok: true as const, value: [{ name: OFFICIAL_PACKAGE, installed: false, enabled: false }] }),
      installBundle,
    }), t)
    expect(officialSideChat.getSnapshot()).toMatchObject({ status: 'failed', error: 'registry mismatch' })
  })

  it('updates an installed bundle below the supported minimum', async () => {
    const installBundle = vi.fn()
    const updateBundle = vi.fn(async (_name: string, _version: string) => ({
      ok: true as const,
      value: {
        from: '0.3.0-rc.1', to: OFFICIAL_VERSION, step: 'install' as const,
        result: { application: 'applied' as const },
      },
    }))
    const setBundleEnabled = vi.fn()
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.3.0-rc.1',
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle,
      updateBundle,
      setBundleEnabled,
    }), t, { force: true })
    expect(updateBundle).toHaveBeenCalledExactlyOnceWith(OFFICIAL_PACKAGE, OFFICIAL_VERSION, undefined)
    expect(installBundle).not.toHaveBeenCalled()
    expect(setBundleEnabled).not.toHaveBeenCalled()
    expect(officialSideChat.getSnapshot().status).toBe('installed')
  })

  it('reports a failed update step without claiming the target installed', async () => {
    const installBundle = vi.fn()
    const updateBundle = vi.fn(async () => ({
      ok: true as const,
      value: {
        from: '0.3.0-rc.1', to: OFFICIAL_VERSION, step: 'remove' as const,
        result: { application: 'failed' as const, error: { code: 'bundle-in-use', diagnostic: 'official bundle is still active' } },
      },
    }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.3.0-rc.1',
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle,
      updateBundle,
    }), t, { force: true })
    expect(updateBundle).toHaveBeenCalledOnce()
    expect(installBundle).not.toHaveBeenCalled()
    expect(officialSideChat.getSnapshot()).toMatchObject({
      status: 'failed', error: 'official bundle is still active',
    })
  })

  it('reports a failed update installation instead of marking it installed', async () => {
    const updateBundle = vi.fn(async () => ({
      ok: true as const,
      value: {
        from: '0.3.0-rc.1', to: OFFICIAL_VERSION, step: 'install' as const,
        result: { application: 'failed' as const, error: { code: 'operation-error', diagnostic: 'registry unavailable' } },
        restore: { application: 'applied' as const },
      },
    }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.3.0-rc.1',
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle: vi.fn(),
      updateBundle,
    }), t, { force: true })
    expect(officialSideChat.getSnapshot()).toMatchObject({
      status: 'failed', error: 'registry unavailable',
    })
  })

  it('does not arm an activation watch when an update requires restart', async () => {
    vi.useFakeTimers()
    const updateBundle = vi.fn(async () => ({
      ok: true as const,
      value: {
        from: '0.3.0-rc.1', to: OFFICIAL_VERSION, step: 'install' as const,
        result: { application: 'restart-required' as const, restartReason: 'no-hmr' },
      },
    }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.3.0-rc.1',
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle: vi.fn(),
      updateBundle,
    }), t, { force: true })
    expect(officialSideChat.getSnapshot().status).toBe('installed')
    await vi.advanceTimersByTimeAsync(5000)
    expect(officialSideChat.getSnapshot().status).toBe('installed')
  })

  it('reports a rejected update RPC as a failure', async () => {
    const updateBundle = vi.fn(async () => ({
      ok: false as const,
      error: { message: 'plugin manager unavailable' },
    }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.3.0-rc.1',
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle: vi.fn(),
      updateBundle,
    }), t, { force: true })
    expect(officialSideChat.getSnapshot()).toMatchObject({
      status: 'failed', error: 'plugin manager unavailable',
    })
  })

  it('asks the plugin manager only for the official bundle', async () => {
    const listBundles = vi.fn(async () => ({ ok: true as const, value: [] }))
    await inspectOfficialSideChat(fakeClient({ listBundles }))
    expect(listBundles).toHaveBeenCalledExactlyOnceWith({ names: [OFFICIAL_PACKAGE] })
  })

  it('reports install/version/activation state without changing it', async () => {
    const status = await inspectOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: OFFICIAL_VERSION,
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
    }))
    expect(status).toMatchObject({
      manager: true, installed: true, enabled: true, active: false,
      version: OFFICIAL_VERSION, expected: OFFICIAL_VERSION,
    })
  })

  it('does not replace a newer installed version with an older catalog target', async () => {
    const installBundle = vi.fn()
    const updateBundle = vi.fn()
    const setBundleEnabled = vi.fn(async () => ({ ok: true as const, value: { application: 'applied' as const } }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.4.0-alpha.1',
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle,
      updateBundle,
      setBundleEnabled,
    }), t, { force: true })
    expect(updateBundle).not.toHaveBeenCalled()
    expect(installBundle).not.toHaveBeenCalled()
    expect(setBundleEnabled).toHaveBeenCalledExactlyOnceWith(OFFICIAL_PACKAGE, true)
    expect(officialSideChat.getSnapshot().status).toBe('installed')
  })

  it('enables a supported installed version even when the catalog target is below the minimum', async () => {
    const installBundle = vi.fn()
    const updateBundle = vi.fn()
    const setBundleEnabled = vi.fn(async () => ({ ok: true as const, value: { application: 'applied' as const } }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: true, enabled: false, version: '0.4.0-alpha.1',
          installTarget: { spec: OFFICIAL_PACKAGE, version: '0.2.3-alpha.4' },
        }],
      }),
      installBundle,
      updateBundle,
      setBundleEnabled,
    }), t, { force: true })
    expect(updateBundle).not.toHaveBeenCalled()
    expect(installBundle).not.toHaveBeenCalled()
    expect(setBundleEnabled).toHaveBeenCalledExactlyOnceWith(OFFICIAL_PACKAGE, true)
    expect(officialSideChat.getSnapshot().status).toBe('installed')
  })

  it('enables an installed but disabled bundle without reinstalling', async () => {
    const installBundle = vi.fn()
    const setBundleEnabled = vi.fn(async () => ({ ok: true as const, value: {} }))
    await installOfficialSideChat(fakeClient({
      listBundles: async () => ({ ok: true as const, value: [{ name: OFFICIAL_PACKAGE, installed: true, enabled: false, version: OFFICIAL_VERSION }] }),
      installBundle,
      setBundleEnabled,
    }), t)
    expect(installBundle).not.toHaveBeenCalled()
    expect(setBundleEnabled).toHaveBeenCalledWith(OFFICIAL_PACKAGE, true)
    expect(officialSideChat.getSnapshot().status).toBe('installed')
  })

  it('reports a profile without the plugin-manager Remote', async () => {
    await installOfficialSideChat(fakeClient(undefined), t)
    expect(officialSideChat.getSnapshot().status).toBe('failed')
    expect(officialSideChat.getSnapshot().error).toBe('installUnavailable')
  })

  it('does not install when the Remote is already present', async () => {
    const installBundle = vi.fn()
    await installOfficialSideChat({ remote: { sidechat: {}, pluginManager: { installBundle } }, get: (name: string) => name === 'remote.sidechat' ? {} : undefined } as never, t)
    expect(installBundle).not.toHaveBeenCalled()
    expect(officialSideChat.getSnapshot().status).toBe('available')
  })
})


describe('official sidechat status copy', () => {
  const healthy: OfficialSideChatStatus = {
    manager: true, installed: true, enabled: true, active: true,
    version: OFFICIAL_VERSION, expected: OFFICIAL_VERSION, minimum: OFFICIAL_MIN_VERSION,
  }

  it('maps each state to the matching status and action label', () => {
    expect(officialStatusText({ ...healthy, installed: false, version: undefined }, t)).toBe('officialStatusNotInstalled')
    expect(officialActionText({ ...healthy, installed: false, version: undefined }, t)).toBe('officialActionInstall')

    expect(officialStatusText({ ...healthy, version: '0.2.3-alpha.4' }, t)).toBe('officialStatusBelowMinimum')
    expect(officialActionText({ ...healthy, version: '0.2.3-alpha.4' }, t)).toBe('officialActionUpdate')

    expect(officialStatusText({ ...healthy, version: '0.4.0-alpha.1' }, t)).toBe('officialStatusRunning')
    expect(officialActionText({ ...healthy, version: '0.4.0-alpha.1' }, t)).toBe('officialStatusRunning')

    expect(officialStatusText({ ...healthy, enabled: false }, t)).toBe('officialStatusDisabled')
    expect(officialActionText({ ...healthy, enabled: false }, t)).toBe('officialActionEnable')

    expect(officialStatusText({ ...healthy, active: false }, t)).toBe('officialStatusPending')
    expect(officialActionText({ ...healthy, active: false }, t)).toBe('officialActionActivate')

    expect(officialStatusText(healthy, t)).toBe('officialStatusRunning')
    expect(officialActionText(healthy, t)).toBe('officialStatusRunning')
  })

  it('does not call the plugin ready while a required minimum is not satisfied', () => {
    expect(officialSideChatReady(healthy)).toBe(true)
    expect(officialSideChatReady({
      ...healthy, version: '0.4.0-alpha.1', expected: OFFICIAL_MIN_VERSION,
    })).toBe(true)
    expect(officialSideChatReady({ ...healthy, active: false })).toBe(false)
    expect(officialSideChatReady({ ...healthy, enabled: false })).toBe(false)
    expect(officialSideChatReady({ ...healthy, version: undefined })).toBe(false)
    expect(officialSideChatReady({ ...healthy, version: '0.2.3-alpha.4' })).toBe(false)
    expect(officialSideChatReady({
      ...healthy, version: '0.2.3-alpha.4', expected: '0.2.3-alpha.4',
    })).toBe(false)
  })
})

describe('install single-flight and activation watch', () => {
  it('shares one in-flight installation between concurrent callers', async () => {
    let release: (value: unknown) => void = () => {}
    const listed = new Promise(resolve => { release = resolve })
    const listBundles = vi.fn(() => listed)
    const installBundle = vi.fn(async () => ({ ok: true as const, value: { application: 'applied' } }))
    const ctx = fakeClient({
      listBundles,
      installBundle,
      setBundleEnabled: vi.fn(async () => ({ ok: true as const, value: {} })),
    })

    const first = installOfficialSideChat(ctx, t)
    const second = installOfficialSideChat(ctx, t)
    expect(listBundles).toHaveBeenCalledOnce()

    release({
      ok: true as const,
      value: [{
        name: OFFICIAL_PACKAGE, installed: false, enabled: false,
        installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
      }],
    })
    await Promise.all([first, second])

    expect(listBundles).toHaveBeenCalledOnce()
    expect(installBundle).toHaveBeenCalledOnce()
  })

  it('clears an older activation timeout when a newer installation attempt starts', async () => {
    vi.useFakeTimers()
    const installBundle = vi.fn(async () => ({ ok: true as const, value: { application: 'applied' } }))
    const ctx = fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{ name: OFFICIAL_PACKAGE, installed: false, enabled: false }],
      }),
      installBundle,
      setBundleEnabled: vi.fn(),
    })

    await installOfficialSideChat(ctx, t)
    await vi.advanceTimersByTimeAsync(2000)
    await installOfficialSideChat(ctx, t)
    // The first attempt's timer would have fired at 4.5s from its start.
    await vi.advanceTimersByTimeAsync(3000)
    expect(officialSideChat.getSnapshot().status).toBe('installed')
    await vi.advanceTimersByTimeAsync(1500)
    expect(officialSideChat.getSnapshot()).toMatchObject({
      status: 'failed', error: 'installActivationTimeout',
    })
  })

  it('does not arm an activation timeout for a change that requires a restart', async () => {
    vi.useFakeTimers()
    const ctx = fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{
          name: OFFICIAL_PACKAGE, installed: false, enabled: false,
          installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
        }],
      }),
      installBundle: vi.fn(async () => ({
        ok: true as const,
        value: { application: 'restart-required' as const, restartReason: 'no-hmr' },
      })),
      setBundleEnabled: vi.fn(),
    })

    await installOfficialSideChat(ctx, t)
    expect(officialSideChat.getSnapshot().status).toBe('installed')
    await vi.advanceTimersByTimeAsync(5000)
    expect(officialSideChat.getSnapshot().status).toBe('installed')
  })

  it('cancels the pending activation timeout when the guide feature unloads', async () => {
    vi.useFakeTimers()
    const ctx = fakeClient({
      listBundles: async () => ({
        ok: true as const,
        value: [{ name: OFFICIAL_PACKAGE, installed: false, enabled: false }],
      }),
      installBundle: vi.fn(async () => ({ ok: true as const, value: { application: 'applied' } })),
      setBundleEnabled: vi.fn(),
    })
    await installOfficialSideChat(ctx, t)
    cancelOfficialSideChatActivationWatch()
    await vi.advanceTimersByTimeAsync(5000)
    expect(officialSideChat.getSnapshot().status).toBe('installed')
  })
})

describe('inspectOfficialSideChat failure reporting', () => {
  it('reports an unavailable manager without claiming the plugin is missing', async () => {
    const status = await inspectOfficialSideChat({ get: () => undefined, logger: { warn: vi.fn() } } as never)
    expect(status).toMatchObject({ manager: false, installed: false, active: false })
    expect(status.error).toBeUndefined()
  })

  it('carries a plugin-manager list failure instead of returning a malformed installed state', async () => {
    const status = await inspectOfficialSideChat(fakeClient({
      listBundles: async () => ({ ok: false as const, error: { code: 'list-failed', message: 'catalog unavailable' } }),
    }))
    expect(status).toMatchObject({ manager: true, installed: false, enabled: false, active: false, error: 'catalog unavailable' })
  })

  it('keeps an active official Remote visible even when the manager list fails', async () => {
    const manager = {
      listBundles: async () => ({ ok: false as const, error: { code: 'list-failed', message: 'catalog unavailable' } }),
    }
    const ctx = {
      get: (name: string) => name === 'remote.pluginManager' ? manager : name === 'remote.sidechat' ? {} : undefined,
      logger: { warn: vi.fn() },
    } as never
    const status = await inspectOfficialSideChat(ctx)
    expect(status).toMatchObject({ manager: true, active: true, error: 'catalog unavailable' })
  })

  it('uses translated fallback copy when a plugin-manager error has no detail', async () => {
    const status = await inspectOfficialSideChat(fakeClient({
      listBundles: async () => ({ ok: false as const, error: {} }),
    }), key => `<${key}>`)
    expect(status.error).toBe('<officialManagerRequestFailed>')
  })
})
