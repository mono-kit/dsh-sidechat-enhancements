import { describe, expect, it, vi } from 'vitest'
import { defineCompat, runCompat } from '../src/index.ts'

interface Fiber {
  dispose: ReturnType<typeof vi.fn>
}

/** Minimal Cordis-like context whose inject resolves immediately with the same raw context. */
function fixture(services: Record<string, unknown> = {}) {
  const fibers: Fiber[] = []
  const mounts: string[] = []
  const ctx: Record<string, any> = {
    ...services,
    get: (name: string) => services[name],
    inject: (deps: string[], callback: (child: unknown) => unknown) => {
      const ok = deps.every(name => services[name] !== undefined)
      if (ok) callback(ctx)
      const fiber = { dispose: vi.fn() }
      fibers.push(fiber)
      return fiber
    },
    logger: { warn: vi.fn() },
  }
  return { ctx, fibers, mounts }
}

const validSessionTitle = {
  get: vi.fn(),
  refresh: vi.fn(),
  rename: vi.fn(),
  registration: undefined,
}

describe('defineCompat and runCompat', () => {
  it('keeps one declaration per feature and lets defineCompat return it unchanged', () => {
    const declaration = defineCompat<Record<string, unknown>>({
      features: { feature: { requires: ['sessionTitle'], mount: vi.fn() } },
    })
    expect(declaration.features.feature.policy).toBeUndefined()
    expect(declaration.features.feature.requires).toEqual(['sessionTitle'])
  })

  it('mounts a supported feature once with a wrapped context and disposes its fiber', () => {
    const { ctx, fibers } = fixture({ sessionTitle: validSessionTitle })
    const mount = vi.fn()
    const declaration = defineCompat({
      features: { hero: { requires: ['sessionTitle'], mount } },
    })
    const dispose = runCompat(ctx, declaration)
    expect(mount).toHaveBeenCalledOnce()
    expect(mount.mock.calls[0]?.[0]).not.toBe(ctx)
    expect(fibers).toHaveLength(1)
    dispose()
    expect(fibers[0]?.dispose).toHaveBeenCalledOnce()
  })

  it('uses a registered fallback and reports a warning when the primary API shape changed', () => {
    const { ctx } = fixture({ sessionTitle: { get: vi.fn() } })
    const mount = vi.fn()
    const fallback = vi.fn()
    const onDisabled = vi.fn()
    const onWarning = vi.fn()
    const declaration = defineCompat({
      features: {
        hero: { requires: ['sessionTitle'], mount, fallback, onDisabled, onWarning },
      },
    })
    runCompat(ctx, declaration)
    expect(mount).not.toHaveBeenCalled()
    expect(fallback).toHaveBeenCalledOnce()
    expect(onDisabled).not.toHaveBeenCalled()
    expect(onWarning).toHaveBeenCalledWith(expect.objectContaining({ feature: 'hero' }))
    expect(onWarning.mock.calls[0]?.[0].reason).toContain('sessionTitle')
  })

  it('calls onDisabled and skips the mount when no fallback exists', () => {
    const { ctx } = fixture({ sessionTitle: { get: vi.fn() } })
    const mount = vi.fn()
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({ features: { hero: { requires: ['sessionTitle'], mount, onDisabled } } }))
    expect(mount).not.toHaveBeenCalled()
    expect(onDisabled).toHaveBeenCalledWith(expect.objectContaining({ feature: 'hero' }))
    expect(onDisabled.mock.calls[0]?.[0].reason).toContain('sessionTitle')
  })

  it('turns a fallback throw into a disabled feature without a fallback warning', () => {
    const { ctx } = fixture({ sessionTitle: { get: vi.fn() } })
    const mount = vi.fn()
    const onDisabled = vi.fn()
    const onWarning = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        hero: {
          requires: ['sessionTitle'], mount, onDisabled, onWarning,
          fallback: () => { throw new Error('fallback exploded') },
        },
      },
    }))
    expect(mount).not.toHaveBeenCalled()
    expect(onWarning).not.toHaveBeenCalled()
    expect(onDisabled).toHaveBeenCalledWith(expect.objectContaining({ feature: 'hero' }))
    expect(onDisabled.mock.calls[0]?.[0].reason).toContain('fallback failed: fallback exploded')
  })

  it('passes through an unknown requirement when the runtime service is present', () => {
    const { ctx } = fixture({ customSurface: { value: 42 } })
    const mount = vi.fn()
    runCompat(ctx, defineCompat({
      features: { hero: { requires: ['customSurface'], mount } },
    }))
    expect(mount).toHaveBeenCalledOnce()
    expect(mount.mock.calls[0]?.[0].get('customSurface')).toEqual({ value: 42 })
  })

  it('checks required feature capabilities below a service without treating them as inject names', () => {
    const status = { getSnapshot: vi.fn(), subscribe: vi.fn() }
    const { ctx } = fixture({
      uiSession: { sessionStatus: status },
      sessions: { list: { getSnapshot: vi.fn(), subscribe: vi.fn() } },
      sidebarRight: { openTabs: { getSnapshot: vi.fn(), subscribe: vi.fn() }, mounted: { getSnapshot: vi.fn(), subscribe: vi.fn() } },
    })
    const mount = vi.fn()
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        activity: {
          requires: ['uiSession', 'sessions', 'sidebarRight'],
          capabilities: {
            required: {
              'uiSession.sessionStatus': ['getSnapshot', 'subscribe'],
              'sessions.list': ['getSnapshot', 'subscribe'],
              'sidebarRight.mounted': ['getSnapshot', 'subscribe'],
            },
          },
          mount,
          onDisabled,
        },
      },
    }))
    expect(mount).toHaveBeenCalledOnce()
    expect(onDisabled).not.toHaveBeenCalled()
  })

  it('resolves association-style service keys and nested properties without `in` or extra child injection', () => {
    const status = {
      getSnapshot: vi.fn(),
      subscribe: vi.fn(),
      mark: vi.fn(),
      readingReady: { getSnapshot: vi.fn(), subscribe: vi.fn() },
    }
    // DSH's associated-service proxy exposes `sessionStatus` through a get trap;
    // an un-injected property read throws and `in` is false on the raw proxy.
    const uiSession = new Proxy<Record<string, unknown>>({}, {
      get(_target, property) {
        if (property === 'sessionStatus') throw new Error('cannot get property "uiSession:sessionStatus" without inject')
        return undefined
      },
      has: () => false,
    })
    const { ctx } = fixture({
      uiSession,
      'uiSession.sessionStatus': status,
      sidebarRight: {
        openTabs: { getSnapshot: vi.fn(), subscribe: vi.fn() },
        mounted: { getSnapshot: vi.fn(), subscribe: vi.fn() },
      },
    })
    const mount = vi.fn()
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        activity: {
          requires: ['uiSession', 'sidebarRight'],
          capabilities: {
            required: {
              'uiSession.sessionStatus': ['getSnapshot', 'subscribe'],
              'uiSession.sessionStatus.readingReady': ['getSnapshot', 'subscribe'],
              'sidebarRight.mounted': ['getSnapshot', 'subscribe'],
            },
            optional: {
              'uiSession.sessionStatus': ['mark'],
              'sidebarRight': ['isExpanded', 'active'],
            },
          },
          mount,
          onDisabled,
        },
      },
    }))
    expect(mount).toHaveBeenCalledOnce()
    expect(onDisabled).not.toHaveBeenCalled()
  })

  it('reports a missing association-style capability without throwing from the parent property', () => {
    const uiSession = new Proxy<Record<string, unknown>>({}, {
      get(_target, property) {
        if (property === 'sessionStatus') throw new Error('cannot get property "uiSession:sessionStatus" without inject')
        return undefined
      },
      has: () => false,
    })
    const { ctx } = fixture({ uiSession })
    const mount = vi.fn()
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        activity: {
          requires: ['uiSession'],
          capabilities: { required: { 'uiSession.sessionStatus': ['getSnapshot', 'subscribe'] } },
          mount,
          onDisabled,
        },
      },
    }))
    expect(mount).not.toHaveBeenCalled()
    expect(onDisabled).toHaveBeenCalledWith(expect.objectContaining({
      feature: 'activity',
      reason: 'uiSession.sessionStatus: required capability is missing',
    }))
  })

  it('skips a feature when a required capability method is missing', () => {
    const { ctx } = fixture({
      sidebarRight: { openTabs: { getSnapshot: vi.fn(), subscribe: vi.fn() }, mounted: { getSnapshot: vi.fn() } },
    })
    const mount = vi.fn()
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        activity: {
          requires: ['sidebarRight'],
          capabilities: { required: { 'sidebarRight.mounted': ['getSnapshot', 'subscribe'] } },
          mount,
          onDisabled,
        },
      },
    }))
    expect(mount).not.toHaveBeenCalled()
    expect(onDisabled).toHaveBeenCalledWith(expect.objectContaining({
      feature: 'activity',
      reason: expect.stringContaining('sidebarRight.mounted.subscribe: required method is missing'),
    }))
  })

  it('allows an absent optional capability while the feature still mounts', () => {
    const { ctx } = fixture({ uiSession: { sessionStatus: { getSnapshot: vi.fn(), subscribe: vi.fn() } } })
    const mount = vi.fn()
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        activity: {
          requires: ['uiSession'],
          capabilities: {
            required: { 'uiSession.sessionStatus': ['getSnapshot', 'subscribe'] },
            optional: { 'uiSession.sessionStatus': ['mark'] },
          },
          mount,
          onDisabled,
        },
      },
    }))
    expect(mount).toHaveBeenCalledOnce()
    expect(onDisabled).not.toHaveBeenCalled()
  })

  it('rejects a present optional capability with the wrong type', () => {
    const { ctx } = fixture({
      uiSession: { sessionStatus: { getSnapshot: vi.fn(), subscribe: vi.fn(), mark: 'not-a-function' } },
    })
    const mount = vi.fn()
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        activity: {
          requires: ['uiSession'],
          capabilities: { optional: { 'uiSession.sessionStatus': ['mark'] } },
          mount,
          onDisabled,
        },
      },
    }))
    expect(mount).not.toHaveBeenCalled()
    expect(onDisabled).toHaveBeenCalledWith(expect.objectContaining({
      reason: expect.stringContaining('uiSession.sessionStatus.mark: optional method is not a function'),
    }))
  })

  it('checks capabilities on core features before mounting any sibling', () => {
    const shortcuts = { edit: vi.fn(), describeBinding: vi.fn() }
    const { ctx } = fixture({ shortcuts, sessionTitle: validSessionTitle })
    const mount = vi.fn()
    const onBlocked = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        core: {
          policy: 'core',
          requires: ['sessionTitle'],
          capabilities: { required: { sessionTitle: ['missingMethod'] } },
          mount,
        },
      },
      onBlocked,
    }))
    expect(mount).not.toHaveBeenCalled()
    expect(onBlocked).toHaveBeenCalledWith(expect.objectContaining({
      reason: expect.stringContaining('sessionTitle.missingMethod: required method is missing'),
    }))
  })

  it('ignores a throwing disabled hook and still mounts sibling features', () => {
    const { ctx } = fixture({
      sessionTitle: { get: vi.fn() },
      shortcuts: { edit: vi.fn(), describeBinding: vi.fn() },
    })
    const sibling = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        broken: { requires: ['sessionTitle'], mount: vi.fn(), onDisabled: () => { throw new Error('hook exploded') } },
        sibling: { requires: ['shortcuts'], mount: sibling },
      },
    }))
    expect(sibling).toHaveBeenCalledOnce()
  })

  it('blocks all feature mounts when a core requirement is unavailable', () => {
    const { ctx } = fixture({ sessionTitle: { get: vi.fn() }, shortcuts: { edit: vi.fn(), describeBinding: vi.fn() } })
    const mountCore = vi.fn()
    const mountOptional = vi.fn()
    const onBlocked = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        core: { policy: 'core', requires: ['sessionTitle'], mount: mountCore },
        optional: { requires: ['shortcuts'], mount: mountOptional },
      },
      onBlocked,
    }))
    expect(mountCore).not.toHaveBeenCalled()
    expect(mountOptional).not.toHaveBeenCalled()
    expect(onBlocked).toHaveBeenCalledWith(expect.objectContaining({ feature: 'core' }))
  })

  it('turns a mount error into a disabled feature and disposes its fiber asynchronously', async () => {
    const { ctx, fibers } = fixture({ sessionTitle: validSessionTitle })
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        hero: { requires: ['sessionTitle'], mount: () => { throw new Error('boom') }, onDisabled },
      },
    }))
    await Promise.resolve()
    expect(onDisabled).toHaveBeenCalledWith(expect.objectContaining({ feature: 'hero' }))
    expect(onDisabled.mock.calls[0]?.[0].reason).toContain('mount failed')
    // cleanup is scheduled after the inject callback returns its Fiber
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(fibers[0]?.dispose).toHaveBeenCalled()
  })

  it('turns an asynchronous mount rejection into a disabled feature and disposes its fiber', async () => {
    const { ctx, fibers } = fixture({ sessionTitle: validSessionTitle })
    const onDisabled = vi.fn()
    runCompat(ctx, defineCompat({
      features: {
        hero: {
          requires: ['sessionTitle'],
          mount: () => Promise.reject(new Error('async boom')),
          onDisabled,
        },
      },
    }))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(onDisabled).toHaveBeenCalledOnce()
    expect(onDisabled).toHaveBeenCalledWith(expect.objectContaining({ feature: 'hero' }))
    expect(onDisabled.mock.calls[0]?.[0].reason).toContain('mount failed: async boom')
    expect(fibers[0]?.dispose).toHaveBeenCalled()
  })
})
