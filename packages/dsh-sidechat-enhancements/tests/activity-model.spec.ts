/** Side-chat status derivation across the left rows, tab titles and add-tab trigger. */
import { describe, expect, it } from 'vitest'
import type { SessionId } from '../types'
import {
  activityDotStateOf, activitySideChatId, activityStateOf, activityTabKey, activityWaitingKindOf,
  buildActivitySnapshot, combineActivityDotStates, combineActivityStates, sameActivitySnapshot,
  visibleActivitySideChats,
} from '../src/client/sidechat/activity-model.ts'
import type { ActivitySnapshotInput, ActivityStatusLike } from '../src/client/sidechat/activity-model.ts'

const sid = (value: string): SessionId => value as SessionId
const address = (id: string): string => `dsh-resource://sidechat/session/${encodeURIComponent(id)}`
const status = (overrides: Partial<ActivityStatusLike>): ActivityStatusLike => overrides

describe('activityStateOf', () => {
  it('uses pending interaction, live running, failure and unread order', () => {
    expect(activityStateOf(undefined, false)).toBe('idle')
    expect(activityStateOf(status({}), true)).toBe('ongoing')
    expect(activityStateOf(status({ running: true }), false)).toBe('ongoing')
    expect(activityStateOf(status({ running: true, pendingInteraction: { kind: 'approval' } }), true)).toBe('warning')
    expect(activityStateOf(status({ completionUnread: true }), false)).toBe('done')
    expect(activityStateOf(status({ completionUnread: true, completionFailed: true }), false)).toBe('error')
    expect(activityStateOf(status({ completionUnread: true }), false, true)).toBe('idle')
  })

  it('does not present non-visible pending domains as row warnings', () => {
    expect(activityStateOf(status({ pendingInteraction: { kind: 'hidden' }, completionUnread: true }), false)).toBe('done')
    expect(activityWaitingKindOf(status({ pendingInteraction: { kind: 'hidden' } }))).toBeUndefined()
    expect(activityWaitingKindOf(status({ pendingInteraction: { kind: 'approval' } }))).toBe('approval')
  })
})

describe('row dot derivation', () => {
  it('keeps pending interactions out of the dot and loading above both unread states', () => {
    expect(activityDotStateOf(status({ pendingInteraction: { kind: 'approval' } }), false)).toBe('idle')
    expect(activityDotStateOf(status({ running: true, pendingInteraction: { kind: 'approval' } }), false)).toBe('idle')
    expect(activityDotStateOf(status({ running: true, completionUnread: true }), false)).toBe('ongoing')
    expect(activityDotStateOf(status({ completionUnread: true, completionFailed: true }), false)).toBe('error')
    expect(activityDotStateOf(status({ completionUnread: true }), false, true)).toBe('idle')
  })

  it('combines dots with the same loading-over-unread precedence', () => {
    expect(combineActivityDotStates([])).toBe('idle')
    expect(combineActivityDotStates(['idle', 'done'])).toBe('done')
    expect(combineActivityDotStates(['done', 'error'])).toBe('error')
    expect(combineActivityDotStates(['error', 'done'])).toBe('error')
    expect(combineActivityDotStates(['error', 'ongoing', 'done'])).toBe('ongoing')
  })
})

describe('combineActivityStates', () => {
  it('uses the same precedence as official rows for tab and add-tab states', () => {
    expect(combineActivityStates([])).toBe('idle')
    expect(combineActivityStates(['idle', 'done'])).toBe('done')
    expect(combineActivityStates(['done', 'error'])).toBe('error')
    expect(combineActivityStates(['error', 'ongoing'])).toBe('ongoing')
    expect(combineActivityStates(['ongoing', 'warning', 'done'])).toBe('warning')
  })
})

describe('sidechat resource and visibility helpers', () => {
  it('parses only canonical sidechat resource addresses', () => {
    expect(activitySideChatId(address('child one'))).toBe('child one')
    expect(activitySideChatId('dsh-resource://file/child')).toBeUndefined()
    expect(activitySideChatId('dsh-resource://sidechat/session/')).toBeUndefined()
    expect(activitySideChatId('dsh-resource://sidechat/session/a/b')).toBeUndefined()
    expect(activitySideChatId('dsh-resource://sidechat/session/%E0%A4%A')).toBeUndefined()
  })

  it('includes only selected tabs of the mounted Session', () => {
    const tabs = [
      { sessionId: sid('main'), tabId: 't1', kind: 'sidechat', contentId: address('a') },
      { sessionId: sid('main'), tabId: 't2', kind: 'sidechat', contentId: address('b') },
      { sessionId: sid('other'), tabId: 't3', kind: 'sidechat', contentId: address('c') },
      { sessionId: sid('main'), tabId: 't4', kind: 'guide', contentId: 'guide' },
    ]
    const visible = new Set([
      activityTabKey(sid('main'), 't1'),
      activityTabKey(sid('other'), 't3'),
    ])
    expect([...visibleActivitySideChats(tabs, visible, sid('main'))]).toEqual(['a'])
    expect(visibleActivitySideChats(tabs, visible, undefined).size).toBe(0)
  })
})

describe('buildActivitySnapshot', () => {
  const main = sid('main')
  const tabs = [
    { sessionId: main, tabId: 'ta', kind: 'sidechat', contentId: address('a') },
    { sessionId: main, tabId: 'tb', kind: 'sidechat', contentId: address('b') },
  ]
  const input: ActivitySnapshotInput = {
    sessions: {
      byId: {
        main: { running: false },
        a: { running: true },
        b: { running: false },
        c: { running: false },
        archived: { running: true },
        lonely: { running: false },
      },
      projectionsBySession: {
        main: { values: { sideConversations: [sid('a'), sid('b'), sid('c'), sid('archived')] } },
        lonely: { values: { sideConversations: [] } },
      },
    },
    archived: [sid('archived')],
    statuses: new Map<SessionId, ActivityStatusLike>([
      [sid('b'), status({ completionUnread: true })],
      [sid('c'), status({ completionUnread: true, completionFailed: false })],
      [sid('archived'), status({ running: true })],
    ]),
    openTabs: tabs,
    visibleTabs: new Set<string>(),
    mountedSessionId: main,
  }

  it('aggregates across unarchived sidechats, excluding archived children from row and add-tab marks', () => {
    const snapshot = buildActivitySnapshot(input)
    expect(snapshot.rows.get(main)).toEqual({ own: 'idle', sidechats: 'ongoing', dot: 'ongoing', hint: undefined })
    expect(snapshot.addTab.get(main)).toBe('done')
    expect(snapshot.sessionStates.get(sid('a'))).toBe('ongoing')
    expect(snapshot.sessionStates.get(sid('b'))).toBe('done')
    expect(snapshot.sessionStates.get(sid('c'))).toBe('done')
    expect(snapshot.sessionStates.get(sid('archived'))).toBe('ongoing')
    expect(snapshot.rows.has(sid('lonely'))).toBe(false)
  })

  it('shows unread for open inactive tabs but suppresses it for the visible active tab', () => {
    const before = buildActivitySnapshot(input)
    expect(before.rows.get(main)?.dot).toBe('ongoing')
    const visible = new Set([activityTabKey(main, 'tb')])
    const after = buildActivitySnapshot({ ...input, visibleTabs: visible })
    expect(after.visible.has(sid('b'))).toBe(true)
    expect(after.sessionStates.get(sid('b'))).toBe('idle')
    expect(after.rows.get(main)?.dot).toBe('ongoing')
    expect(after.addTab.get(main)).toBe('done')
  })

  it('shows loading instead of an unread dot when the row owns the loading session', () => {
    const snapshot = buildActivitySnapshot({
      ...input,
      sessions: {
        ...input.sessions,
        byId: { ...input.sessions.byId, a: { running: false } },
      },
      statuses: new Map<SessionId, ActivityStatusLike>([
        [main, status({ running: true })],
        [sid('b'), status({ completionUnread: true })],
      ]),
      openTabs: [],
      visibleTabs: new Set(),
    })
    expect(snapshot.rows.get(main)).toEqual({ own: 'ongoing', sidechats: 'done', dot: 'ongoing', hint: undefined })
  })

  it('moves pending interactions into the hint without painting a warning dot', () => {
    const snapshot = buildActivitySnapshot({
      ...input,
      sessions: {
        ...input.sessions,
        byId: { ...input.sessions.byId, a: { running: false } },
      },
      statuses: new Map<SessionId, ActivityStatusLike>([
        [main, status({ running: false, pendingInteraction: { kind: 'approval' } })],
        [sid('a'), status({ running: false, completionUnread: true })],
        [sid('b'), status({ running: false, completionUnread: true })],
      ]),
      openTabs: [],
      visibleTabs: new Set(),
    })
    expect(snapshot.rows.get(main)).toEqual({ own: 'warning', sidechats: 'done', dot: 'done', hint: 'approval' })
    expect(snapshot.addTab.get(main)).toBe('done')
  })

  it('shows a pending hint with no leading dot when only a sidechat needs input', () => {
    const snapshot = buildActivitySnapshot({
      ...input,
      sessions: {
        ...input.sessions,
        byId: { ...input.sessions.byId, a: { running: false } },
      },
      statuses: new Map<SessionId, ActivityStatusLike>([
        [sid('b'), status({ pendingInteraction: { kind: 'question' } })],
      ]),
      openTabs: [],
      visibleTabs: new Set(),
    })
    expect(snapshot.rows.get(main)).toEqual({ own: 'idle', sidechats: 'warning', dot: 'idle', hint: 'question' })
    expect(snapshot.addTab.get(main)).toBe('warning')
  })

  it('suppresses legacy unread reminders without changing other statuses', () => {
    const snapshot = buildActivitySnapshot({ ...input, suppressedUnread: new Set([sid('b')]) })
    expect(snapshot.sessionStates.get(sid('b'))).toBe('idle')
    expect(snapshot.sessionStates.get(sid('c'))).toBe('done')
    expect(snapshot.rows.get(main)?.sidechats).toBe('ongoing')
    // A suppressed reminder on a running session is a new turn, not legacy.
    const running = buildActivitySnapshot({
      ...input,
      statuses: new Map<SessionId, ActivityStatusLike>([
        [sid('b'), status({ running: true, completionUnread: true })],
      ]),
      suppressedUnread: new Set([sid('b')]),
    })
    expect(running.sessionStates.get(sid('b'))).toBe('ongoing')
    expect(running.rows.get(main)?.dot).toBe('ongoing')
  })

  it('marks an own pending interaction without any sidechat projection', () => {
    const own = buildActivitySnapshot({
      sessions: {
        byId: { solo: { running: false } },
        projectionsBySession: {},
      },
      archived: [],
      statuses: new Map<SessionId, ActivityStatusLike>([
        [sid('solo'), status({ pendingInteraction: { kind: 'plan-review' } })],
      ]),
      openTabs: [],
      visibleTabs: new Set(),
      mountedSessionId: sid('solo'),
    })
    expect(own.rows.get(sid('solo'))).toEqual({ own: 'warning', sidechats: 'idle', dot: 'idle', hint: 'plan-review' })
  })
})

describe('sameActivitySnapshot', () => {
  it('compares rendered facts including dot and hint rather than object identity', () => {
    const left = buildActivitySnapshot({
      sessions: { byId: { main: {}, a: {} }, projectionsBySession: { main: { values: { sideConversations: [sid('a')] } } } },
      archived: [], statuses: new Map(), openTabs: [], visibleTabs: new Set(), mountedSessionId: sid('main'),
    })
    const right = buildActivitySnapshot({
      sessions: { byId: { main: {}, a: {} }, projectionsBySession: { main: { values: { sideConversations: [sid('a')] } } } },
      archived: [], statuses: new Map(), openTabs: [], visibleTabs: new Set(), mountedSessionId: sid('main'),
    })
    expect(sameActivitySnapshot(left, right)).toBe(true)
    const rows = new Map(right.rows)
    rows.set(sid('main'), { own: 'idle', sidechats: 'done', dot: 'done', hint: undefined })
    expect(sameActivitySnapshot(left, { ...right, rows })).toBe(false)
    const hints = new Map(right.rows)
    hints.set(sid('main'), { own: 'idle', sidechats: 'idle', dot: 'idle', hint: 'approval' })
    expect(sameActivitySnapshot(left, { ...right, rows: hints })).toBe(false)
  })
})
