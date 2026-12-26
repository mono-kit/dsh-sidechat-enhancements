/**
 * Pure derivation of side-chat status for the left sidebar rows, the right
 * sidebar's side-chat tabs and its add-tab trigger.
 *
 * @upstream-gap sidechat-activity-indicators — see upstream-ledger/sidechat-activity-indicators.yaml.
 */
import type { SessionId } from '../../../types'

/** Interactive request kinds DSH presents as attention-needed on a Session row. */
export const SIDECHAT_WAITING_KINDS: ReadonlySet<string> = new Set(['approval', 'plan-review', 'question'])

/** Visual state shared by StateDot and the sidebar indicators. */
export type ActivityState = 'idle' | 'done' | 'error' | 'ongoing' | 'warning'

/** Attention kinds the left row can show as a compact hint next to its title. */
export type ActivityWaitingKind = 'approval' | 'plan-review' | 'question'

/** Dot states the left row may paint; pending interactions use the hint instead. */
export type ActivityDotState = Exclude<ActivityState, 'warning'>

/** The part of the official Session status record these indicators consume. */
export interface ActivityStatusLike {
  readonly running?: boolean | undefined
  readonly pendingInteraction?: { readonly kind?: unknown } | undefined
  readonly completionUnread?: boolean | undefined
  readonly completionFailed?: boolean | undefined
}

/** Minimal Session catalog projection read by the activity model. */
export interface ActivitySessionsLike {
  readonly phase?: string | undefined
  readonly byId: Readonly<Record<string, {
    readonly running?: boolean | undefined
    readonly origin?: string | undefined
  } | undefined>>
  readonly projectionsBySession: Readonly<Record<string, {
    readonly values?: { readonly sideConversations?: readonly SessionId[] } | undefined
  } | undefined>>
}

/** One open right-sidebar tab occurrence. */
export interface ActivityOpenTabLike {
  readonly sessionId: SessionId
  readonly tabId: string
  readonly kind: string
  readonly contentId: string
}

/** Inputs from which the indicator snapshot is derived. */
export interface ActivitySnapshotInput {
  readonly sessions: ActivitySessionsLike
  readonly archived: readonly SessionId[]
  readonly statuses: ReadonlyMap<SessionId, ActivityStatusLike>
  readonly openTabs: readonly ActivityOpenTabLike[]
  /** `tabKey(sessionId, tabId)` for tabs that are selected and actually on screen. */
  readonly visibleTabs: ReadonlySet<string>
  readonly mountedSessionId: SessionId | undefined
  /**
   * Completion reminders that predate this plugin's observation of a sidechat.
   * DSH never acknowledges a sidechat completion for reading its Sidebar tab,
   * so records left by an earlier page/plugin instance must not reappear as new.
   */
  readonly suppressedUnread?: ReadonlySet<SessionId>
}

/** One left-sidebar row's displayed activity. */
export interface ActivityRowState {
  /** What the official sidebar currently paints from the Session's own status. */
  readonly own: ActivityState
  /** The highest-precedence raw state among its unarchived side chats. */
  readonly sidechats: ActivityState
  /** The single leading dot: loading outranks both success and failure unread. */
  readonly dot: ActivityDotState
  /** Pending interaction shown to the right of the title instead of a yellow dot. */
  readonly hint: ActivityWaitingKind | undefined
}

/** An immutable view of every side-chat indicator. */
export interface SidechatActivitySnapshot {
  readonly sessionStates: ReadonlyMap<SessionId, ActivityState>
  readonly rows: ReadonlyMap<SessionId, ActivityRowState>
  /** Closed, unarchived side chats of each source Session. */
  readonly addTab: ReadonlyMap<SessionId, ActivityState>
  /** Side chats currently selected in a visible right-sidebar tab. */
  readonly visible: ReadonlySet<SessionId>
}

export const EMPTY_ACTIVITY_SNAPSHOT: SidechatActivitySnapshot = {
  sessionStates: new Map(),
  rows: new Map(),
  addTab: new Map(),
  visible: new Set(),
}

const ACTIVITY_RANK: Readonly<Record<ActivityState, number>> = {
  idle: 0,
  done: 1,
  error: 2,
  ongoing: 3,
  warning: 4,
}

const DOT_RANK: Readonly<Record<ActivityDotState, number>> = {
  idle: 0,
  done: 1,
  error: 2,
  ongoing: 3,
}

const WAITING_RANK: Readonly<Record<ActivityWaitingKind, number>> = {
  question: 1,
  'plan-review': 2,
  approval: 3,
}

const SIDECHAT_ADDRESS = 'dsh-resource://sidechat/session/'

/**
 * Stable key for one sidebar tab selection.
 * @param sessionId - owning On-screen Session.
 * @param tabId - tab identity within that Session.
 * @returns a map key.
 */
export function activityTabKey(sessionId: SessionId, tabId: string): string {
  return `${sessionId}\u0000${tabId}`
}

/**
 * Extract the child Session identity from a side-chat resource address.
 * @param contentId - sidebar tab resource address.
 * @returns the child Session id, or undefined for a foreign/malformed address.
 */
export function activitySideChatId(contentId: string): SessionId | undefined {
  if (!contentId.startsWith(SIDECHAT_ADDRESS)) return undefined
  const encoded = contentId.slice(SIDECHAT_ADDRESS.length)
  if (encoded === '' || /[/?#]/u.test(encoded)) return undefined
  try {
    return decodeURIComponent(encoded) as SessionId
  } catch {
    return undefined
  }
}

/** Resolve the pending-interaction kind this UI presents as attention-needed. */
export function activityWaitingKindOf(status: ActivityStatusLike | undefined): ActivityWaitingKind | undefined {
  const kind = status?.pendingInteraction?.kind
  return typeof kind === 'string' && SIDECHAT_WAITING_KINDS.has(kind)
    ? kind as ActivityWaitingKind
    : undefined
}

function pickWaitingKind(
  current: ActivityWaitingKind | undefined,
  candidate: ActivityWaitingKind | undefined,
): ActivityWaitingKind | undefined {
  if (candidate === undefined) return current
  if (current === undefined) return candidate
  return WAITING_RANK[candidate] > WAITING_RANK[current] ? candidate : current
}

function dotStateOf(
  status: ActivityStatusLike | undefined,
  fallbackRunning: boolean,
  hideUnread: boolean,
): ActivityDotState {
  // DSH 0.3 keeps `running` true for an open turn that is blocked on the
  // user's answer. That is represented by the inline hint, not by loading.
  if (activityWaitingKindOf(status) !== undefined) return 'idle'
  if ((status?.running ?? fallbackRunning) === true) return 'ongoing'
  if (status?.completionUnread === true && !hideUnread) {
    return status.completionFailed === true ? 'error' : 'done'
  }
  return 'idle'
}

/**
 * Resolve one Session's dot state without its pending-interaction warning.
 * Loading outranks unread failures, which outrank unread successes.
 * @param status - official Session status, when the service has an entry.
 * @param fallbackRunning - Session-list running flag used before status arrives.
 * @param hideUnread - suppress a reminder for a message already visible to the user.
 * @returns the dot state the left row should paint.
 */
export function activityDotStateOf(
  status: ActivityStatusLike | undefined,
  fallbackRunning: boolean,
  hideUnread = false,
): ActivityDotState {
  return dotStateOf(status, fallbackRunning, hideUnread)
}

/** Combine dot states with loading higher priority than either unread dot. */
export function combineActivityDotStates(states: Iterable<ActivityDotState>): ActivityDotState {
  let result: ActivityDotState = 'idle'
  for (const state of states) {
    if (DOT_RANK[state] > DOT_RANK[result]) result = state
  }
  return result
}

/**
 * Resolve one Session's displayed state with the same precedence as the
 * official workspace row: interaction, live activity, failure, unread success.
 * @param status - official Session status, when the service has an entry.
 * @param fallbackRunning - Session-list running flag used before status arrives.
 * @param hideUnread - suppress a reminder for a message already visible to the user.
 * @returns the state that should be rendered.
 */
export function activityStateOf(
  status: ActivityStatusLike | undefined,
  fallbackRunning: boolean,
  hideUnread = false,
): ActivityState {
  if (activityWaitingKindOf(status) !== undefined) return 'warning'
  return dotStateOf(status, fallbackRunning, hideUnread)
}

/**
 * Combine several displayed states using the official row precedence.
 * @param states - states of a Session's side chats.
 * @returns the highest-precedence state, or idle when there are none.
 */
export function combineActivityStates(states: Iterable<ActivityState>): ActivityState {
  let result: ActivityState = 'idle'
  for (const state of states) {
    if (ACTIVITY_RANK[state] > ACTIVITY_RANK[result]) result = state
  }
  return result
}

/**
 * Identify side chats selected in a visible right-sidebar tab of the on-screen Session.
 * @param openTabs - right-sidebar tab inventory.
 * @param visibleTabs - keys of tabs selected in a visible pane.
 * @param mountedSessionId - Session currently shown in the main column.
 * @returns the visible side-chat Session ids.
 */
export function visibleActivitySideChats(
  openTabs: readonly ActivityOpenTabLike[],
  visibleTabs: ReadonlySet<string>,
  mountedSessionId: SessionId | undefined,
): Set<SessionId> {
  const visible = new Set<SessionId>()
  if (mountedSessionId === undefined) return visible
  for (const tab of openTabs) {
    if (tab.kind !== 'sidechat' || tab.sessionId !== mountedSessionId) continue
    if (!visibleTabs.has(activityTabKey(tab.sessionId, tab.tabId))) continue
    const child = activitySideChatId(tab.contentId)
    if (child !== undefined) visible.add(child)
  }
  return visible
}

/**
 * Build all indicator maps from one set of service snapshots.
 * @param input - Session, reading, archive, open-tab and visibility snapshots.
 * @returns the aggregated state used by all three surfaces.
 */
export function buildActivitySnapshot(input: ActivitySnapshotInput): SidechatActivitySnapshot {
  const archived = new Set(input.archived)
  const suppressed = input.suppressedUnread ?? new Set<SessionId>()
  const openSideChats = new Set<SessionId>()
  for (const tab of input.openTabs) {
    if (tab.kind !== 'sidechat') continue
    const child = activitySideChatId(tab.contentId)
    if (child !== undefined) openSideChats.add(child)
  }
  const visible = visibleActivitySideChats(input.openTabs, input.visibleTabs, input.mountedSessionId)
  const hiddenUnread = (id: SessionId): boolean => {
    const status = input.statuses.get(id)
    return suppressed.has(id) && status?.completionUnread === true && status.running !== true
  }
  // A suppressed legacy reminder stops being legacy once it clears or the
  // sidechat starts another turn; its next completion then shows normally.
  const effectiveStatuses = new Map<SessionId, ActivityStatusLike | undefined>()
  for (const id of new Set<SessionId>([...input.statuses.keys(), ...Object.keys(input.sessions.byId) as SessionId[]])) {
    const status = input.statuses.get(id)
    effectiveStatuses.set(id, hiddenUnread(id)
      ? { ...status, completionUnread: false, completionFailed: false }
      : status)
  }
  const sessionIds = new Set<SessionId>([
    ...(Object.keys(input.sessions.byId) as SessionId[]),
    ...input.statuses.keys(),
    ...(Object.keys(input.sessions.projectionsBySession) as SessionId[]),
  ])
  const sessionStates = new Map<SessionId, ActivityState>()
  for (const id of sessionIds) {
    sessionStates.set(id, activityStateOf(
      effectiveStatuses.get(id),
      input.sessions.byId[id]?.running === true,
      visible.has(id),
    ))
  }
  const rows = new Map<SessionId, ActivityRowState>()
  const addTab = new Map<SessionId, ActivityState>()
  for (const id of sessionIds) {
    const status = effectiveStatuses.get(id)
    const own = sessionStates.get(id) ?? 'idle'
    const ownDot = dotStateOf(status, input.sessions.byId[id]?.running === true, false)
    let hint = activityWaitingKindOf(status)
    const projection = input.sessions.projectionsBySession[id]
    const ids = projection?.values?.sideConversations ?? []
    const all: ActivityState[] = []
    const childDots: ActivityDotState[] = []
    const closed: ActivityState[] = []
    for (const child of ids) {
      if (archived.has(child)) continue
      const childStatus = effectiveStatuses.get(child)
      const childRunning = input.sessions.byId[child]?.running === true
      const state = sessionStates.get(child) ?? activityStateOf(childStatus, childRunning, visible.has(child))
      all.push(state)
      childDots.push(dotStateOf(childStatus, childRunning, visible.has(child)))
      hint = pickWaitingKind(hint, activityWaitingKindOf(childStatus))
      if (!openSideChats.has(child)) closed.push(state)
    }
    if (own !== 'idle' || ids.length > 0) {
      rows.set(id, {
        own,
        sidechats: combineActivityStates(all),
        dot: combineActivityDotStates([ownDot, ...childDots]),
        hint,
      })
    }
    if (ids.length > 0) addTab.set(id, combineActivityStates(closed))
  }
  return { sessionStates, rows, addTab, visible }
}

/** Whether two activity snapshots would render identically. */
export function sameActivitySnapshot(
  left: SidechatActivitySnapshot,
  right: SidechatActivitySnapshot,
): boolean {
  if (left === right) return true
  if (left.visible.size !== right.visible.size) return false
  for (const id of left.visible) if (!right.visible.has(id)) return false
  if (!sameMap(left.sessionStates, right.sessionStates)) return false
  if (left.rows.size !== right.rows.size) return false
  for (const [id, row] of left.rows) {
    const other = right.rows.get(id)
    if (other === undefined || other.own !== row.own || other.sidechats !== row.sidechats
      || other.dot !== row.dot || other.hint !== row.hint) return false
  }
  return sameMap(left.addTab, right.addTab)
}

function sameMap<K, V>(left: ReadonlyMap<K, V>, right: ReadonlyMap<K, V>): boolean {
  if (left.size !== right.size) return false
  for (const [key, value] of left) if (right.get(key) !== value) return false
  return true
}
