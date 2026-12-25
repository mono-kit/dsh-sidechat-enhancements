import { describe, expect, it, vi } from 'vitest'
import { wrapDshContext } from '../src/index.ts'

function fakeContext(surface: { ok: boolean }) {
  const service = surface.ok
    ? { get: vi.fn(), refresh: vi.fn(), rename: vi.fn(), registration: undefined }
    : { get: vi.fn(), registration: undefined }
  const manager = {
    listBundles: vi.fn(), installBundle: vi.fn(), updateBundle: vi.fn(),
    setBundleEnabled: vi.fn(), removeBundle: vi.fn(),
  }
  const lookup = (name: string) => name === 'sessionTitle' ? service : name === 'remote:pluginManager' ? manager : undefined
  const child = { sessionTitle: service, get: lookup, logger: { warn: vi.fn() } }
  const ctx: Record<string, any> = {
    sessionTitle: service,
    get: lookup,
    inject: (_deps: string[], callback: (child: unknown) => unknown) => callback(child),
    effect: vi.fn(function (this: unknown) { return this }),
    logger: { warn: vi.fn() },
  }
  return { ctx, child, service, manager }
}

describe('wrapDshContext', () => {
  it('keeps the DSH API shape and delegates ordinary members', () => {
    const { ctx } = fakeContext({ ok: true })
    const wrapped = wrapDshContext(ctx)
    expect(wrapped.sessionTitle).toBe(ctx.sessionTitle)
    expect(wrapped.effect).toBeTypeOf('function')
    expect(wrapped.logger).toBe(ctx.logger)
    expect(wrapDshContext(wrapped)).toBe(wrapped)
  })

  it('passes a supported inject scope through with a wrapped child context', () => {
    const { ctx, child } = fakeContext({ ok: true })
    const seen: unknown[] = []
    wrapDshContext(ctx).inject(['sessionTitle'], (injected: unknown) => { seen.push(injected) })
    expect(seen).toHaveLength(1)
    expect(seen[0]).not.toBe(child)
    expect((seen[0] as { sessionTitle: unknown }).sessionTitle).toBe(child.get('sessionTitle'))
  })

  it('skips a feature whose injected service lost methods, while other scopes run', () => {
    const { ctx, child } = fakeContext({ ok: false })
    const skipped = vi.fn()
    const other = vi.fn()
    wrapDshContext(ctx).inject(['sessionTitle'], skipped)
    wrapDshContext(ctx).inject(['no-special-adapter'], other)
    expect(skipped).not.toHaveBeenCalled()
    expect(other).toHaveBeenCalledOnce()
    expect(child.logger.warn).toHaveBeenCalledWith(expect.stringContaining('sessionTitle'))
  })

  it('filters only an adapted service from ctx.get when its contract is broken', () => {
    const { ctx, manager } = fakeContext({ ok: true })
    const wrapped = wrapDshContext(ctx)
    expect(wrapped.get('remote:pluginManager')).toBeDefined()
    delete (manager as { removeBundle?: unknown }).removeBundle
    expect(wrapped.get('remote:pluginManager')).toBeUndefined()
    expect(wrapped.get('something-else')).toBeUndefined()
  })

  it('requires updateBundle for the plugin-manager Remote', () => {
    const { ctx, manager } = fakeContext({ ok: true })
    const wrapped = wrapDshContext(ctx)
    expect(wrapped.get('remote:pluginManager')).toBeDefined()
    delete (manager as { updateBundle?: unknown }).updateBundle
    expect(wrapped.get('remote:pluginManager')).toBeUndefined()
    expect(wrapped.get('remote:sidechat')).toBeUndefined()
  })

  it('accepts dot-form associated Remote names used by DSH 0.3.x', () => {
    const manager = {
      listBundles: vi.fn(), installBundle: vi.fn(), updateBundle: vi.fn(),
      setBundleEnabled: vi.fn(), removeBundle: vi.fn(),
    }
    const session = { rename: vi.fn() }
    const sidechat = { archiveUnused: vi.fn(), fork: vi.fn() }
    const services: Record<string, unknown> = {
      'remote.pluginManager': manager,
      'remote.session': session,
      'remote.sidechat': sidechat,
    }
    const wrapped = wrapDshContext({ get: (name: string) => services[name] })
    expect(wrapped.get('remote.pluginManager')).toBe(manager)
    expect(wrapped.get('remote.session')).toBe(session)
    expect(wrapped.get('remote.sidechat')).toBe(sidechat)

    delete (session as { rename?: unknown }).rename
    expect(wrapped.get('remote.session')).toBeUndefined()
  })

  it('validates the modules service release carrier used for version notice checks', () => {
    const modules = { manifest: { release: { version: '0.4.0-alpha.1' } } }
    const wrapped = wrapDshContext({ get: (name: string) => name === 'modules' ? modules : undefined })
    expect(wrapped.get('modules')).toBe(modules)

    const malformed = wrapDshContext({ get: (_name: string) => ({ manifest: null }) })
    expect(malformed.get('modules')).toBeUndefined()
  })

  it('checks the sidechat Remote namespace existence and method shape with both spellings', () => {
    const sidechat = { archiveUnused: vi.fn(), fork: vi.fn() }
    for (const name of ['remote.sidechat', 'remote:sidechat']) {
      const wrapped = wrapDshContext({ get: (service: string) => service === name ? sidechat : undefined })
      expect(wrapped.get(name)).toBe(sidechat)
    }

    const wrapped = wrapDshContext({ get: (service: string) => service === 'remote.sidechat' ? sidechat : undefined })
    delete (sidechat as { archiveUnused?: unknown }).archiveUnused
    expect(wrapped.get('remote.sidechat')).toBeUndefined()
    const colonWrapped = wrapDshContext({ get: (service: string) => service === 'remote:sidechat' ? sidechat : undefined })
    expect(colonWrapped.get('remote:sidechat')).toBeUndefined()
  })

  it('checks the sidebar, session-list, workspace and session-rename surfaces used by closed history', () => {
    const openTabs = { getSnapshot: vi.fn(), subscribe: vi.fn() }
    const sidebarRight = { openResourceIn: vi.fn(), openTabIn: vi.fn(), openTabs }
    const sessions = { list: { getSnapshot: vi.fn(), subscribe: vi.fn() } }
    const workspaces = { list: { getSnapshot: vi.fn(), subscribe: vi.fn() } }
    const session = { rename: vi.fn() }
    const services: Record<string, unknown> = { sidebarRight, sessions, workspaces, 'remote:session': session }
    const wrapped = wrapDshContext({ get: (name: string) => services[name] })
    expect(wrapped.get('sidebarRight')).toBe(sidebarRight)
    expect(wrapped.get('sessions')).toBe(sessions)
    expect(wrapped.get('workspaces')).toBe(workspaces)
    expect(wrapped.get('remote:session')).toBe(session)

    delete (sidebarRight as { openResourceIn?: unknown }).openResourceIn
    delete (openTabs as { subscribe?: unknown }).subscribe
    delete (sessions.list as { getSnapshot?: unknown }).getSnapshot
    delete (sessions.list as { subscribe?: unknown }).subscribe
    delete (workspaces.list as { getSnapshot?: unknown }).getSnapshot
    delete (session as { rename?: unknown }).rename
    expect(wrapped.get('sidebarRight')).toBeUndefined()
    expect(wrapped.get('sessions')).toBeUndefined()
    expect(wrapped.get('workspaces')).toBeUndefined()
    expect(wrapped.get('remote:session')).toBeUndefined()
  })
})
