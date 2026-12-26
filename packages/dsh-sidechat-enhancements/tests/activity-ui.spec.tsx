/** React seats and registration for side-chat row and tab indicators. */
import { describe, expect, it } from 'vitest'
import { act, create } from 'react-test-renderer'
import { createElement } from 'react'
import type { SessionId } from '../types'
import { SidechatActivityStore } from '../src/client/sidechat/activity.ts'
import {
  SidechatRowLeadingMark, SidechatTabTitleWithActivity,
  startSidechatActivity,
} from '../src/client/sidechat/activity-ui.tsx'
import type { ActivityRowState, ActivityState, SidechatActivitySnapshot } from '../src/client/sidechat/activity-model.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const sid = (value: string): SessionId => value as SessionId
const t = (key: string): string => key
const address = (id: string): string => `dsh-resource://sidechat/session/${encodeURIComponent(id)}`

function row(main: ActivityRowState): SidechatActivitySnapshot {
  return {
    sessionStates: new Map(),
    rows: new Map([[sid('main'), main]]),
    addTab: new Map(),
    visible: new Set(),
  }
}

function snapshot(rows: ReadonlyArray<readonly [SessionId, ActivityRowState]> = [], states: ReadonlyArray<readonly [SessionId, ActivityState]> = []): SidechatActivitySnapshot {
  return {
    sessionStates: new Map(states),
    rows: new Map(rows),
    addTab: new Map(),
    visible: new Set(),
  }
}

describe('left-sidebar sidechat marks', () => {
  it('renders the single combined dot in the leading seat', async () => {
    const store = new SidechatActivityStore()
    let root: ReturnType<typeof create> | undefined
    await act(async () => {
      root = create(createElement(SidechatRowLeadingMark, { sessionId: sid('main'), store, t } as never))
    })
    expect(root!.toJSON()).toBeNull()
    await act(async () => { store.setSnapshot(row({ own: 'idle', sidechats: 'done', dot: 'done', hint: undefined })) })
    expect(root!.root.findAllByProps({ 'data-state-dot': 'done' })).toHaveLength(1)
    expect(root!.root.findByProps({ role: 'img' }).props['aria-label']).toBe('activityUnread')
    // Loading outranks unread; the row never paints both.
    await act(async () => { store.setSnapshot(row({ own: 'idle', sidechats: 'done', dot: 'ongoing', hint: undefined })) })
    expect(root!.root.findAllByProps({ 'data-state-dot': 'done' })).toHaveLength(0)
    expect(root!.root.findAllByProps({ 'data-state-dot': 'ongoing' })).toHaveLength(1)
    expect(root!.root.findByProps({ role: 'img' }).props['aria-label']).toBe('activityRunning')
  })

  it('paints no yellow warning dot; pending interaction is only a hint', async () => {
    const store = new SidechatActivityStore()
    let root: ReturnType<typeof create> | undefined
    await act(async () => {
      root = create(createElement(SidechatRowLeadingMark, { sessionId: sid('main'), store, t } as never))
    })
    await act(async () => {
      store.setSnapshot(row({ own: 'warning', sidechats: 'idle', dot: 'idle', hint: 'approval' }))
    })
    expect(root!.toJSON()).toBeNull()
    await act(async () => {
      store.setSnapshot(row({ own: 'warning', sidechats: 'warning', dot: 'idle', hint: 'question' }))
    })
    expect(root!.toJSON()).toBeNull()
  })
})

describe('sidechat tab title', () => {
  function props(store: SidechatActivityStore, options: { title?: string | undefined } = {}): never {
    return {
      store, t,
      useTabInfo: () => ({ tab: { contentId: address('child') } }),
      useSessions: (selector: (value: unknown) => unknown) => selector({
        byId: options.title === undefined ? {} : { child: { displayTitle: options.title } },
      }),
    } as never
  }

  it('keeps the normal title glyph while idle and exposes done and warning states', async () => {
    const store = new SidechatActivityStore()
    store.setSnapshot(snapshot([], [[sid('child'), 'idle']]))
    let root: ReturnType<typeof create> | undefined
    await act(async () => { root = create(createElement(SidechatTabTitleWithActivity, props(store, { title: 'Alpha' }))) })
    expect(JSON.stringify(root!.toJSON())).toContain('Alpha')
    expect(root!.root.findAllByProps({ 'data-state-dot': 'idle' })).toHaveLength(0)
    await act(async () => { store.setSnapshot(snapshot([], [[sid('child'), 'done']])) })
    expect(root!.root.findAllByProps({ 'data-state-dot': 'done' })).toHaveLength(1)
    expect(JSON.stringify(root!.toJSON())).toContain('activityTabUnread')
    await act(async () => { store.setSnapshot(snapshot([], [[sid('child'), 'warning']])) })
    expect(root!.root.findAllByProps({ 'data-state-dot': 'warning' })).toHaveLength(1)
    expect(JSON.stringify(root!.toJSON())).toContain('activityWaiting')
    await act(async () => { store.setSnapshot(snapshot([], [[sid('child'), 'error']])) })
    expect(root!.root.findAllByProps({ 'data-state-dot': 'error' })).toHaveLength(1)
    expect(JSON.stringify(root!.toJSON())).toContain('activityTabFailed')
  })

  it('uses the localized fallback title when the child is absent from the Session list', async () => {
    const store = new SidechatActivityStore()
    let root: ReturnType<typeof create> | undefined
    await act(async () => { root = create(createElement(SidechatTabTitleWithActivity, props(store))) })
    expect(JSON.stringify(root!.toJSON())).toContain('sidechatFallbackTitle')
  })
})

describe('activity slot registration', () => {
  it('registers one row leading seat and shadows only the sidechat tab-title key at lower priority', () => {
    const registered: { readonly options: Record<string, unknown>; readonly component: unknown }[] = []
    const ctx = {
      effect: (callback: () => unknown) => { callback(); return () => {} },
      uiSession: { sessionStatus: { getSnapshot: () => new Map(), subscribe: () => () => {} } },
      slots: {
        inject: (_name: string, callback: () => unknown) => callback(),
        register: (options: Record<string, unknown>, component: unknown) => {
          registered.push({ options, component })
          return () => {}
        },
      },
    }
    startSidechatActivity(ctx as never, t)
    expect(registered.map(entry => entry.options.name)).toEqual([
      'sidebar.session.row.leading',
      'sidebar.right.pane.tab.title',
      'sidebar.right.pane.tab.title',
    ])
    expect(registered[0]?.component).toBe(SidechatRowLeadingMark)
    expect(registered[1]?.options.key).toBe('@deepseek-ai/dsh-client-ui-sidechat')
    expect(registered[1]?.options.priority).toBe(-1)
    expect(registered[1]?.component).toBe(SidechatTabTitleWithActivity)
    expect(registered[2]?.options.key).toBe('sidechat')
    expect(registered[2]?.options.priority).toBe(-1)
    expect(registered[2]?.component).toBe(SidechatTabTitleWithActivity)
  })

  it('accepts either DSH status service name and starts only one shared scope', () => {
    const registered: Record<string, unknown>[] = []
    const injectCalls: string[][] = []
    const callbacks: Array<() => void> = []
    const slots = {
      inject: (_name: string, callback: () => unknown) => callback(),
      register: (options: Record<string, unknown>) => {
        registered.push(options)
        return () => {}
      },
    }
    const ctx = {
      inject: (deps: string[], callback: (scope: never) => unknown) => {
        injectCalls.push(deps)
        callbacks.push(() => { callback({ effect: (run: () => unknown) => { run(); return () => {} }, slots } as never) })
      },
    }
    startSidechatActivity(ctx as never, t)
    expect(injectCalls).toEqual([
      ['uiSession', 'uiSession.sessionStatus'],
      ['uiSession', 'uiSession:sessionStatus'],
    ])
    // A callback without the service does not start or consume the one start.
    callbacks[0]?.()
    expect(registered).toHaveLength(0)

    const withStatus = {
      inject: (deps: string[], callback: (scope: never) => unknown) => {
        callbacks.push(() => {
          callback({
            effect: (run: () => unknown) => { run(); return () => {} },
            slots,
            uiSession: { sessionStatus: { getSnapshot: () => new Map(), subscribe: () => () => {} } },
          } as never)
        })
      },
    }
    const statusCtx = { inject: withStatus.inject }
    callbacks.length = 0
    registered.length = 0
    startSidechatActivity(statusCtx as never, t)
    // Both injected spellings arrive; only the first successful scope registers.
    callbacks[0]?.()
    callbacks[1]?.()
    expect(registered.map(entry => entry.name)).toEqual([
      'sidebar.session.row.leading',
      'sidebar.right.pane.tab.title',
      'sidebar.right.pane.tab.title',
    ])
  })
})
