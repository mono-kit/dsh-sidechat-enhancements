import { describe, expect, it, vi } from 'vitest'
import { createCompatStatusStore, defineCompat, runCompat } from '../src/index.ts'

interface PendingInjection {
  readonly deps: readonly string[]
  readonly callback: (child: unknown) => unknown
}

function fixture(initial: Record<string, unknown> = {}) {
  const services: Record<string, unknown> = { ...initial }
  const pending: PendingInjection[] = []
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>()
  const fibers: Array<{ dispose: ReturnType<typeof vi.fn> }> = []
  const ctx: Record<string, any> = {
    get: (name: string) => services[name],
    inject: (deps: readonly string[], callback: (child: unknown) => unknown) => {
      if (deps.every(name => services[name] !== undefined)) callback(ctx)
      else pending.push({ deps, callback })
      const fiber = { dispose: vi.fn() }
      fibers.push(fiber)
      return fiber
    },
    on: (event: string, listener: (...args: unknown[]) => void) => {
      const set = listeners.get(event) ?? new Set()
      set.add(listener)
      listeners.set(event, set)
      return () => { set.delete(listener) }
    },
    logger: { warn: vi.fn() },
  }
  const provide = (name: string, value: unknown): void => {
    services[name] = value
    for (const listener of [...(listeners.get('internal/service') ?? [])]) listener(name, value)
    for (const entry of pending.splice(0)) {
      if (entry.deps.every(dep => services[dep] !== undefined)) entry.callback(ctx)
      else pending.push(entry)
    }
  }
  return { ctx, services, pending, listeners, fibers, provide }
}

describe('createCompatStatusStore', () => {
  it('publishes immutable snapshots only when the status changes', () => {
    const store = createCompatStatusStore()
    const listener = vi.fn()
    const off = store.subscribe(listener)

    store.update('hero', { phase: 'pending', requires: ['sessionTitle'], missing: ['sessionTitle'] })
    const first = store.getSnapshot()
    expect(first).toEqual([{
      feature: 'hero', phase: 'pending', policy: 'optional',
      requires: ['sessionTitle'], missing: ['sessionTitle'],
    }])
    expect(listener).toHaveBeenCalledTimes(1)

    store.update('hero', { phase: 'pending', requires: ['sessionTitle'], missing: ['sessionTitle'] })
    expect(listener).toHaveBeenCalledTimes(1)

    store.update('hero', { phase: 'active', missing: [], reason: undefined })
    expect(store.getSnapshot()).not.toBe(first)
    expect(first[0]?.phase).toBe('pending')
    expect(store.getSnapshot()).toEqual([{
      feature: 'hero', phase: 'active', policy: 'optional',
      requires: ['sessionTitle'], missing: [],
    }])
    expect(listener).toHaveBeenCalledTimes(2)

    off()
    store.reset()
    expect(listener).toHaveBeenCalledTimes(2)
    expect(store.getSnapshot()).toEqual([])
  })
})

describe('runCompat status integration', () => {
  it('reports a missing required service and activates when it appears', () => {
    const store = createCompatStatusStore()
    const { ctx, provide, pending } = fixture()
    const mount = vi.fn()
    const dispose = runCompat(ctx, defineCompat({
      features: { hero: { requires: ['customSurface'], mount } },
    }), { status: store })

    expect(store.getSnapshot()).toEqual([{
      feature: 'hero', phase: 'pending', policy: 'optional',
      requires: ['customSurface'], missing: ['customSurface'],
    }])
    expect(mount).not.toHaveBeenCalled()
    expect(pending).toHaveLength(1)

    provide('customSurface', { value: 42 })
    expect(mount).toHaveBeenCalledOnce()
    expect(store.getSnapshot()).toEqual([{
      feature: 'hero', phase: 'active', policy: 'optional',
      requires: ['customSurface'], missing: [],
    }])
    dispose()
  })

  it('records an unsupported shape as disabled with its reason', () => {
    const store = createCompatStatusStore()
    const { ctx } = fixture({ sessionTitle: { get: vi.fn() } })
    runCompat(ctx, defineCompat({
      features: { hero: { requires: ['sessionTitle'], mount: vi.fn() } },
    }), { status: store })

    expect(store.getSnapshot()[0]).toMatchObject({
      feature: 'hero', phase: 'disabled', missing: [],
    })
    expect(store.getSnapshot()[0]?.reason).toContain('sessionTitle')
  })

  it('records a successful fallback separately from a disabled feature', () => {
    const store = createCompatStatusStore()
    const { ctx } = fixture({ sessionTitle: { get: vi.fn() } })
    runCompat(ctx, defineCompat({
      features: { hero: { requires: ['sessionTitle'], mount: vi.fn(), fallback: vi.fn() } },
    }), { status: store })

    expect(store.getSnapshot()[0]).toMatchObject({
      feature: 'hero', phase: 'fallback', missing: [],
    })
    expect(store.getSnapshot()[0]?.reason).toContain('primary unavailable')
  })

  it('stops listening for service changes when the mount is disposed', () => {
    const store = createCompatStatusStore()
    const { ctx, listeners } = fixture()
    const dispose = runCompat(ctx, defineCompat({
      features: { hero: { requires: ['customSurface'], mount: vi.fn() } },
    }), { status: store })
    expect(listeners.get('internal/service')?.size).toBe(1)
    dispose()
    expect(listeners.get('internal/service')?.size).toBe(0)
  })
})
