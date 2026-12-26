/** Sidechat activity wiring: read acknowledgement, legacy-unread baseline and the add-tab marker. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SessionId } from '../types'
import {
  installSidechatActivity, visibleActivityTabKeys, type ActivityServices,
} from '../src/client/sidechat/activity.ts'
import type { ActivityOpenTabLike, ActivityStatusLike } from '../src/client/sidechat/activity-model.ts'

const sid = (value: string): SessionId => value as SessionId
const address = (id: string): string => `dsh-resource://sidechat/session/${encodeURIComponent(id)}`
const observable = <T,>(value: T) => ({ getSnapshot: () => value, subscribe: () => () => {} })

function attributes() {
  const values = new Map<string, string>()
  return {
    getAttribute: (name: string) => values.get(name) ?? null,
    setAttribute: (name: string, value: string) => { values.set(name, value) },
    removeAttribute: (name: string) => { values.delete(name) },
    values,
  }
}

const wait = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))

afterEach(() => { vi.unstubAllGlobals() })

type StatusMap = Map<SessionId, ActivityStatusLike>

function setup(options: {
  readonly statuses: StatusMap
  readonly mark?: (sessionId: SessionId, unread: boolean) => Promise<void>
  readonly phase?: string
  readonly projectionsBySession?: Record<string, { readonly values: { readonly sideConversations: readonly SessionId[] } }>
}) {
  const child = sid('child')
  const closed = sid('closed')
  const tab: ActivityOpenTabLike = { sessionId: sid('main'), tabId: 't1', kind: 'sidechat', contentId: address(child) }
  const chip = { ...attributes(), getBoundingClientRect: () => ({ width: 80, height: 20, top: 10, right: 200, bottom: 30, left: 120 }) }
  chip.values.set('aria-selected', 'true')
  const owner = {
    getAttribute: (name: string) => name === 'data-sidebar-right-session' ? 'main' : null,
    querySelectorAll: (selector: string) => selector.startsWith('[data-dockkit-tab="') ? [chip] : [],
  }
  const control = { ...attributes(), closest: (selector: string) => selector === '[data-sidebar-right-session]' ? owner : null }
  control.values.set('aria-description', 'Add tab')
  const doc = {
    visibilityState: 'visible',
    hasFocus: () => true,
    body: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelectorAll: (selector: string) => {
      if (selector === '[data-dockkit-add-tab]') return [control]
      if (selector.startsWith('[data-sidebar-right-session="')) return [owner]
      return []
    },
  }
  const win = { innerHeight: 900, innerWidth: 1440, addEventListener: () => {}, removeEventListener: () => {} }
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', win)

  let statuses = options.statuses
  const statusListeners = new Set<() => void>()
  const mark = vi.fn(options.mark ?? (async () => {}))
  const statusService = {
    getSnapshot: () => statuses,
    subscribe: (listener: () => void) => {
      statusListeners.add(listener)
      return () => { statusListeners.delete(listener) }
    },
    mark,
  }
  let sessionsSnapshot = {
    phase: options.phase ?? 'ready',
    byId: {
      main: { running: false },
      child: { running: false, origin: 'side' },
      closed: { running: false, origin: 'side' },
    },
    projectionsBySession: options.projectionsBySession ?? { main: { values: { sideConversations: [child, closed] } } },
  }
  const sessionsListeners = new Set<() => void>()
  const services: ActivityServices = {
    sessions: {
      list: {
        getSnapshot: () => sessionsSnapshot,
        subscribe: (listener: () => void) => {
          sessionsListeners.add(listener)
          return () => { sessionsListeners.delete(listener) }
        },
      },
    },
    workspaces: { list: observable({ archivedSessionIds: [] }) },
    sidebarRight: { openTabs: observable([tab]), mounted: observable(sid('main')) },
    uiSession: { sessionStatus: statusService },
  }
  let cleanup: (() => void) | undefined
  const ctx = {
    ...services,
    effect: (callback: () => (() => void)) => { cleanup = callback(); return () => {} },
    logger: { warn: vi.fn() },
  }
  const store = installSidechatActivity(ctx as never, key => key)
  return {
    store, mark, control, child, closed, ctx,
    cleanup: () => cleanup?.(),
    emit(next: StatusMap) {
      statuses = next
      for (const listener of [...statusListeners]) listener()
    },
    emitSessions(next: typeof sessionsSnapshot) {
      sessionsSnapshot = next
      for (const listener of [...sessionsListeners]) listener()
    },
  }
}

function statusMap(overrides: { readonly child?: ActivityStatusLike; readonly closed?: ActivityStatusLike } = {}): StatusMap {
  const base: ActivityStatusLike = { running: false, completionUnread: false, completionFailed: false, pendingInteraction: undefined }
  return new Map<SessionId, ActivityStatusLike>([
    [sid('main'), base],
    [sid('child'), { ...base, ...overrides.child }],
    [sid('closed'), { ...base, ...overrides.closed }],
  ])
}

describe('installSidechatActivity', () => {
  it('acknowledges the visible sidechat and suppresses legacy unread from a closed sidechat at startup', async () => {
    const harness = setup({
      statuses: statusMap({ child: { completionUnread: true }, closed: { completionUnread: true } }),
    })
    expect(harness.store.getSnapshot().rows.get(sid('main'))).toEqual({
      own: 'idle', sidechats: 'idle', dot: 'idle', hint: undefined,
    })
    expect(harness.store.getSnapshot().addTab.get(sid('main'))).toBe('idle')
    expect(harness.control.values.has('data-sidechat-activity')).toBe(false)
    expect(harness.control.values.get('aria-description')).toBe('Add tab')
    await wait()
    // Only the visible sidechat is read; the legacy closed reminder is hidden without marking it read.
    expect(harness.mark).toHaveBeenCalledExactlyOnceWith(harness.child, false)
    harness.cleanup()
    expect(harness.store.getSnapshot().addTab.size).toBe(0)
  })

  it('shows a genuinely new completion from a closed sidechat after the baseline', async () => {
    const harness = setup({ statuses: statusMap() })
    await wait()
    expect(harness.mark).not.toHaveBeenCalled()
    harness.emit(statusMap({ closed: { completionUnread: true } }))
    await wait(30)
    expect(harness.store.getSnapshot().rows.get(sid('main'))).toEqual({
      own: 'idle', sidechats: 'done', dot: 'done', hint: undefined,
    })
    expect(harness.store.getSnapshot().addTab.get(sid('main'))).toBe('done')
    expect(harness.control.values.get('data-sidechat-activity')).toBe('done')
    expect(harness.control.values.get('aria-description')).toBe('activityUnread')
    harness.cleanup()
    expect(harness.control.values.has('data-sidechat-activity')).toBe(false)
    expect(harness.control.values.get('aria-description')).toBe('Add tab')
  })

  it('captures legacy unread from sidechat origin before projections arrive', async () => {
    const harness = setup({
      statuses: statusMap({ closed: { completionUnread: true } }),
      projectionsBySession: {},
    })
    // The close-history projection is not loaded yet, but the sidechat is
    // already known by its Session metadata.
    harness.emitSessions({
      phase: 'ready',
      byId: {
        main: { running: false },
        child: { running: false, origin: 'side' },
        closed: { running: false, origin: 'side' },
      },
      projectionsBySession: { main: { values: { sideConversations: [harness.closed] } } },
    })
    await wait(30)
    expect(harness.store.getSnapshot().rows.get(sid('main'))).toEqual({
      own: 'idle', sidechats: 'idle', dot: 'idle', hint: undefined,
    })
    expect(harness.store.getSnapshot().addTab.get(sid('main'))).toBe('idle')
    harness.cleanup()
  })

  it('waits for the session list to become ready before taking the legacy baseline', async () => {
    const harness = setup({
      statuses: statusMap({ closed: { completionUnread: true } }),
      phase: 'loading',
      projectionsBySession: { main: { values: { sideConversations: [sid('closed')] } } },
    })
    expect(harness.store.getSnapshot().rows.get(sid('main'))?.dot).toBe('done')
    harness.emitSessions({
      phase: 'ready',
      byId: {
        main: { running: false },
        child: { running: false, origin: 'side' },
        closed: { running: false, origin: 'side' },
      },
      projectionsBySession: { main: { values: { sideConversations: [sid('closed')] } } },
    })
    await wait(30)
    expect(harness.store.getSnapshot().rows.get(sid('main'))?.dot).toBe('idle')
    harness.cleanup()
  })

  it('stops suppressing a legacy reminder once that sidechat starts a new turn', async () => {
    const harness = setup({ statuses: statusMap({ closed: { completionUnread: true } }) })
    expect(harness.store.getSnapshot().rows.get(sid('main'))?.dot).toBe('idle')
    harness.emit(statusMap({ closed: { running: true, completionUnread: true } }))
    await wait(30)
    expect(harness.store.getSnapshot().rows.get(sid('main'))).toEqual({
      own: 'idle', sidechats: 'ongoing', dot: 'ongoing', hint: undefined,
    })
    expect(harness.store.getSnapshot().addTab.get(sid('main'))).toBe('ongoing')
    harness.emit(statusMap({ closed: { completionUnread: true } }))
    await wait(30)
    expect(harness.store.getSnapshot().rows.get(sid('main'))?.dot).toBe('done')
    expect(harness.store.getSnapshot().addTab.get(sid('main'))).toBe('done')
    harness.cleanup()
  })

  it('retries a failed read acknowledgement while the sidechat stays visible', async () => {
    let calls = 0
    const harness = setup({
      statuses: statusMap({ child: { completionUnread: true } }),
      mark: async () => {
        calls += 1
        if (calls === 1) throw new Error('offline')
      },
    })
    await wait()
    expect(harness.mark).toHaveBeenCalledTimes(1)
    expect(harness.ctx.logger.warn).toHaveBeenCalledTimes(1)
    await wait(350)
    expect(harness.mark).toHaveBeenCalledTimes(2)
    harness.cleanup()
  })
})

describe('visibleActivityTabKeys', () => {
  it('falls back to the active sidebar service tab when the dock DOM is unavailable', () => {
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      hasFocus: () => true,
      querySelectorAll: () => [],
    })
    vi.stubGlobal('window', { innerHeight: 900, innerWidth: 1440 })
    const tab = { sessionId: sid('main'), tabId: 't1', kind: 'sidechat', contentId: address('child') }
    const visible = visibleActivityTabKeys([tab], sid('main'), { kind: 'sidechat', contentId: address('child') })
    expect([...visible]).toEqual([`main\u0000t1`])
  })

  it('ignores an active tab once the document is unfocused', () => {
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      hasFocus: () => false,
      querySelectorAll: () => [],
    })
    vi.stubGlobal('window', { innerHeight: 900, innerWidth: 1440 })
    const tab = { sessionId: sid('main'), tabId: 't1', kind: 'sidechat', contentId: address('child') }
    expect(visibleActivityTabKeys([tab], sid('main'), { kind: 'sidechat', contentId: address('child') }).size).toBe(0)
  })
})
