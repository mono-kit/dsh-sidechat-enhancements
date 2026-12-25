/** DSH 0.4 plus-button trigger, overlay wiring and mount independence for closed history. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import type { ClientContext } from '../src/client/context.ts'
import {
  CLOSED_HISTORY_NS, closedHistoryMenu, ClosedHistoryMenuOverlay, interceptClosedHistoryAddClick,
  type ClosedHistoryMenuOverlayProps,
} from '../src/client/sidechat/closed-history-menu.tsx'
import { mountClosedHistory } from '../src/client/mounts.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const SESSIONS = {
  projectionsBySession: { main: { values: { sideConversations: ['a', 'b', 'c', 'd'] } } },
  byId: {
    a: { title: 'alpha stored title', displayTitle: 'alpha', updatedAt: 10, running: true },
    b: { title: 'beta stored title', displayTitle: 'beta', updatedAt: 20, running: true },
    c: { title: 'gamma stored title', displayTitle: 'gamma', updatedAt: 30, running: false },
    d: { title: 'delta stored title', displayTitle: 'delta', updatedAt: 40, running: false },
  },
}

function context(overrides: { sessions?: unknown; workspaces?: unknown; sidebarRight?: unknown } = {}): ClientContext {
  const openTabs = [
    { sessionId: 'main', kind: 'sidechat', contentId: 'dsh-resource://sidechat/session/b' },
    { sessionId: 'other', kind: 'sidechat', contentId: 'dsh-resource://sidechat/session/c' },
  ]
  return {
    sessions: { list: { getSnapshot: () => SESSIONS } },
    workspaces: { list: { getSnapshot: () => ({ archivedSessionIds: ['d'] }) } },
    sidebarRight: {
      openTabs: {
        getSnapshot: () => openTabs,
        subscribe: () => () => {},
      },
      openResourceIn: vi.fn(),
    },
    ...overrides,
  } as unknown as ClientContext
}

function addControl() {
  const owner = { getAttribute: (name: string) => name === 'data-sidebar-right-session' ? 'main' : null }
  const add = {
    closest: (selector: string) => selector === '[data-sidebar-right-session]' ? owner : null,
    getAttribute: (name: string) => name === 'data-dockkit-add-tab' ? 'pane-1' : null,
  }
  const target = {
    closest: (selector: string) => selector === '[data-dockkit-add-tab]' ? add : null,
  }
  return { add, target }
}

function clickEvent(target: unknown, init: Partial<MouseEvent> = {}) {
  return {
    defaultPrevented: false,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    target,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    stopImmediatePropagation: vi.fn(),
    ...init,
  } as unknown as MouseEvent
}

beforeEach(() => { closedHistoryMenu.close() })
afterEach(() => { closedHistoryMenu.close() })

describe('closed-history plus trigger', () => {
  it('intercepts the right-sidebar add control when closed sidechats exist and toggles the anchored popup', () => {
    const ctx = context()
    const { add, target } = addControl()
    const first = clickEvent(target)
    expect(interceptClosedHistoryAddClick(ctx, first)).toBe(true)
    expect(first.preventDefault).toHaveBeenCalledOnce()
    expect(first.stopPropagation).toHaveBeenCalledOnce()
    expect(first.stopImmediatePropagation).toHaveBeenCalledOnce()
    expect(closedHistoryMenu.getSnapshot()).toMatchObject({
      sessionId: 'main', paneId: 'pane-1', anchor: add,
    })

    const second = clickEvent(target)
    expect(interceptClosedHistoryAddClick(ctx, second)).toBe(true)
    expect(second.preventDefault).toHaveBeenCalledOnce()
    expect(closedHistoryMenu.getSnapshot()).toBeUndefined()
  })

  it('leaves the shipped add-tab behavior alone when every sidechat is open, archived or missing', () => {
    const ctx = context({
      sessions: {
        list: {
          getSnapshot: () => ({
            projectionsBySession: { main: { values: { sideConversations: ['b', 'd', 'missing'] } } },
            byId: {
              b: { title: 'beta', displayTitle: 'beta', updatedAt: 1, running: false },
              d: { title: 'delta', displayTitle: 'delta', updatedAt: 2, running: false },
            },
          }),
        },
      },
    })
    const { target } = addControl()
    const event = clickEvent(target)
    expect(interceptClosedHistoryAddClick(ctx, event)).toBe(false)
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(event.stopPropagation).not.toHaveBeenCalled()
    expect(closedHistoryMenu.getSnapshot()).toBeUndefined()
  })

  it('ignores clicks outside an add control and modified clicks', () => {
    const ctx = context()
    const outside = clickEvent({ closest: () => null })
    expect(interceptClosedHistoryAddClick(ctx, outside)).toBe(false)
    const { target } = addControl()
    const modified = clickEvent(target, { metaKey: true })
    expect(interceptClosedHistoryAddClick(ctx, modified)).toBe(false)
    expect(modified.preventDefault).not.toHaveBeenCalled()
  })

  it('does not intercept when the required services are unavailable', () => {
    const ctx = context({ sessions: undefined })
    const { target } = addControl()
    const event = clickEvent(target)
    expect(interceptClosedHistoryAddClick(ctx, event)).toBe(false)
    expect(event.preventDefault).not.toHaveBeenCalled()
  })
})

function text(node: ReactTestRenderer['toJSON'] extends () => infer T ? T : never): string {
  if (typeof node === 'string') return node
  if (node === null || node === undefined) return ''
  if (Array.isArray(node)) return node.map(item => text(item)).join('')
  return (node.children ?? []).map(child => text(child as never)).join('')
}

describe('closed-history overlay and mount', () => {
  it('renders the closed sidechat rows for the session stored by the trigger', async () => {
    const ctx = context()
    const t = (key: string) => key
    const baseProps = {
      ctx, t,
      useSessions: (select: (value: typeof SESSIONS) => unknown) => select(SESSIONS),
      useWorkspaces: (select: (value: { archivedSessionIds: readonly string[] }) => unknown) => select({ archivedSessionIds: ['d'] }),
      useSessionStatus: (select: (value: Map<string, unknown>) => unknown) => select(new Map()),
    }
    const props = baseProps as unknown as ClosedHistoryMenuOverlayProps
    closedHistoryMenu.open('main' as never, 'pane-1', {} as HTMLElement)
    let root: ReactTestRenderer | undefined
    await act(async () => {
      root = create(<ClosedHistoryMenuOverlay {...props} />)
    })
    const rendered = text(root!.toJSON())
    expect(rendered).toContain('gamma')
    expect(rendered).toContain('alpha')
    expect(rendered).not.toContain('beta')
    expect(rendered).not.toContain('delta')
    await act(async () => { closedHistoryMenu.close() })
    expect(root!.toJSON()).toBeNull()
    await act(async () => { root!.unmount() })
  })

  it('registers its overlay and own copy namespace independently of the install guide', () => {
    const copies: { namespace: string; locale: string }[] = []
    const slots: Record<string, unknown>[] = []
    const bind = vi.fn((_namespace: string) => (key: string) => key)
    const ctx = {
      locale: {
        register: (namespace: string, locale: string) => {
          copies.push({ namespace, locale })
          return () => {}
        },
        bind,
      },
      slots: {
        inject: (_name: string, callback: () => () => void) => { callback(); return () => {} },
        register: (options: Record<string, unknown>) => { slots.push(options); return () => {} },
      },
      effect: (callback: () => unknown) => { callback() },
      logger: { warn: vi.fn() },
    } as unknown as ClientContext

    mountClosedHistory(ctx)
    expect(copies).toHaveLength(8)
    expect(new Set(copies.map(copy => copy.namespace))).toEqual(new Set([CLOSED_HISTORY_NS]))
    expect(bind).toHaveBeenCalledWith(CLOSED_HISTORY_NS)
    expect(slots).toHaveLength(1)
    expect(slots[0]).toMatchObject({
      name: 'shell.overlay',
      id: 'monozx-sidechat-enhancements.closed-history-menu',
    })
  })
})
