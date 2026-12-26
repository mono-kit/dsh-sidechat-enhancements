/** apply registers copy and the remaining shell UI, and tracks official availability. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apply } from '../src/client/index.ts'
import { officialSideChat } from '../src/client/install-guide/state.ts'
import { officialSideChatGuide } from '../src/client/install-guide/guide-state.ts'
import { officialSideChatHealth } from '../src/client/install-guide/health.ts'
import type { ClientContext } from '../src/client/context.ts'
import { NS } from '../src/client/locales.ts'
import { CLOSED_HISTORY_NS } from '../src/client/sidechat/closed-history-menu.tsx'
import { compatStatus } from '../src/client/compat-status.ts'
import { NOTICES_NS } from '../src/client/notices/index.tsx'
import { noticeCenter } from '../src/client/notices/center.ts'
import { SELF_PACKAGE } from '../src/client/notices/updater.ts'

/** Build a fake root with the minimal services that apply consumes. */
function fakeRoot(hasOfficial = true, pluginNavigation?: { readonly openBundle: ReturnType<typeof vi.fn> }): {
  readonly ctx: ClientContext
  readonly registeredCopies: { namespace: string; locale: string }[]
  readonly slotOptions: Readonly<Record<string, unknown>>[]
  readonly sidebarRight: Record<string, unknown>
  readonly disposeRemote: ReturnType<typeof vi.fn>
  readonly onConnectionReset: ReturnType<typeof vi.fn>
} {
  const registeredCopies: { namespace: string; locale: string }[] = []
  const slotOptions: Record<string, unknown>[] = []
  const disposeRemote = vi.fn(() => () => {})
  const onConnectionReset = vi.fn((_event: string, _listener: () => void) => () => {})
  const sidechatRemote = { rename: vi.fn() }
  const sidebarRight: Record<string, unknown> = {
    openTabs: { getSnapshot: () => [], subscribe: () => () => {} },
    openResourceIn: vi.fn(),
    openTabIn: vi.fn(),
  }
  const sessions = { list: { getSnapshot: () => ({ projectionsBySession: {}, byId: {} }), subscribe: () => () => {} } }
  const workspaces = { list: { getSnapshot: () => ({ archivedSessionIds: [] }), subscribe: () => () => {} } }
  const contextMenus = { resolve: vi.fn() }
  const ctx = {
    get: (name: string) => name === 'remote.sidechat'
      ? (hasOfficial ? { archiveUnused: vi.fn(), fork: vi.fn() } : undefined)
      : name === 'pluginNavigation' ? pluginNavigation
      : name === 'remote' ? ctx.remote
        : name === 'remote.session' ? sidechatRemote
        : name === 'slots' ? ctx.slots
          : name === 'locale' ? ctx.locale
            : name === 'sidebarRightTabs' ? ctx.sidebarRightTabs
              : name === 'shortcuts' ? (ctx as unknown as Record<string, unknown>).shortcuts
                : name === 'sidebarRight' ? sidebarRight
                  : name === 'sessions' ? sessions
                    : name === 'workspaces' ? workspaces
                      : name === 'contextMenus' ? contextMenus
                      : undefined,
    remote: { $on: disposeRemote, session: sidechatRemote },
    sidebarRightTabs: { register: () => () => {} },
    sidebarRight,
    sessions,
    workspaces,
    contextMenus,
    slots: {
      inject: (_key: string, callback: () => () => void) => {
        callback()
        return () => {}
      },
      register: (options: Record<string, unknown>) => {
        slotOptions.push(options)
        return () => {}
      },
    },
    locale: {
      register: (namespace: string, locale: string) => {
        registeredCopies.push({ namespace, locale })
        return () => {}
      },
      bind: () => (key: string) => key,
    },
    effect: (callback: () => (() => void) | void) => { callback() },
    on: onConnectionReset,
    logger: { warn: vi.fn() },
    inject: (deps: string[], callback: (ctx: unknown) => void) => {
      const read = (ctx as unknown as { get: (name: string) => unknown }).get
      if (deps.every(dep => read(dep) !== undefined)) callback(ctx)
      return { dispose() {} }
    },
  } as unknown as ClientContext
  return { ctx, registeredCopies, slotOptions, sidebarRight, disposeRemote, onConnectionReset }
}

beforeEach(() => {
  officialSideChat.reset()
  officialSideChatGuide.reset()
  officialSideChatHealth.reset()
  noticeCenter.clear()
  compatStatus.reset()
})

describe('apply', () => {
  it('mounts the guide, guide-entry and closed-history overlay while the official plugin is absent', async () => {
    const { ctx, slotOptions } = fakeRoot(false)
    const dispose = await apply(ctx)
    expect(slotOptions.map(slot => slot.name).sort()).toEqual([
      'plugins.bundle.config', 'shell.overlay', 'shell.overlay', 'shell.overlay', 'sidebar.right.tab.guide.entry',
    ])
    expect(slotOptions.some(slot => slot.id === 'monozx-sidechat-enhancements.closed-history-menu')).toBe(true)
    expect(slotOptions.some(slot => slot.id === 'monozx-sidechat-enhancements.notices')).toBe(true)
    await dispose()
  })

  it('registers every locale dictionary and marks the official Remote available', async () => {
    const { ctx, registeredCopies, disposeRemote, onConnectionReset } = fakeRoot()
    const dispose = await apply(ctx)
    const locales = ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt']
    expect(registeredCopies.filter(copy => copy.namespace === NS).map(copy => copy.locale)).toEqual(locales)
    expect(registeredCopies.filter(copy => copy.namespace === CLOSED_HISTORY_NS).map(copy => copy.locale)).toEqual(locales)
    expect(registeredCopies.filter(copy => copy.namespace === NOTICES_NS).map(copy => copy.locale)).toEqual(locales)
    expect(disposeRemote).toHaveBeenCalledWith('plugin-manager/changed', expect.any(Function))
    expect(onConnectionReset).toHaveBeenCalledWith('connection/reset', expect.any(Function))
    expect(officialSideChat.getSnapshot().status).toBe('available')
    await dispose()
  })

  it('opens the sidechat bundle through pluginNavigation from the notice badge action', async () => {
    const openBundle = vi.fn()
    const { ctx, slotOptions } = fakeRoot(true, { openBundle })
    const dispose = await apply(ctx)
    const noticeSlot = slotOptions.find(slot => slot.id === 'monozx-sidechat-enhancements.notices')
    const injected = (noticeSlot?.inject as () => { readonly openPlugin?: () => void })()
    injected.openPlugin?.()
    expect(openBundle).toHaveBeenCalledExactlyOnceWith(SELF_PACKAGE)
    await dispose()
  })
})

describe('per-feature degradation', () => {
  it('skips only the install guide when its sidebar-tabs dependency changed', async () => {
    const { ctx, slotOptions } = fakeRoot()
    ;(ctx as unknown as { sidebarRightTabs: Record<string, unknown> }).sidebarRightTabs = {}
    const dispose = await apply(ctx)
    expect(slotOptions.map(slot => slot.name)).toEqual(['shell.overlay', 'shell.overlay'])
    expect(slotOptions.some(slot => slot.id === 'monozx-sidechat-enhancements.closed-history-menu')).toBe(true)
    expect(slotOptions.some(slot => slot.id === 'monozx-sidechat-enhancements.notices')).toBe(true)
    const warn = ctx.logger.warn as unknown as ReturnType<typeof vi.fn>
    expect(warn.mock.calls.some(call => String(call[0]).includes('install-guide disabled'))).toBe(true)
    await dispose()
  })

  it('keeps the guide mounted when shortcut APIs exist but are missing methods', async () => {
    const { ctx, slotOptions } = fakeRoot()
    ;(ctx as unknown as { shortcuts: Record<string, unknown> }).shortcuts = {}
    const dispose = await apply(ctx)
    expect(slotOptions).toHaveLength(5)
    const warn = ctx.logger.warn as unknown as ReturnType<typeof vi.fn>
    expect(warn.mock.calls.some(call => String(call[0]).includes('shortcut disabled'))).toBe(true)
    await dispose()
  })

  it('skips only closed history when the sidebar-right surface is malformed', async () => {
    const { ctx, slotOptions, sidebarRight } = fakeRoot()
    delete sidebarRight.openResourceIn
    const dispose = await apply(ctx)
    expect(slotOptions).toHaveLength(4)
    expect(slotOptions.some(slot => slot.id === 'monozx-sidechat-enhancements.closed-history-menu')).toBe(false)
    const warn = ctx.logger.warn as unknown as ReturnType<typeof vi.fn>
    expect(warn.mock.calls.some(call => String(call[0]).includes('closed-history disabled'))).toBe(true)
    await dispose()
  })
})
