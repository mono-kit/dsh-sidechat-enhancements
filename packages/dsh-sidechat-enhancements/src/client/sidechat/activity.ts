/**
 * Client-side status aggregation, visible-sidechat acknowledgement and the
 * left-row / right-sidebar indicators.
 *
 * The reference API baseline is the package's pinned DSH 0.3.0-rc.2 surface.
 */
import type { ClientContext } from '../context.ts'
import type { SessionId } from '../../../types'
import {
  EMPTY_ACTIVITY_SNAPSHOT, activitySideChatId, activityTabKey, buildActivitySnapshot,
  sameActivitySnapshot,
  type ActivityDotState, type ActivityOpenTabLike, type ActivityRowState, type ActivitySessionsLike,
  type ActivityState, type ActivityStatusLike, type ActivityWaitingKind, type SidechatActivitySnapshot,
} from './activity-model.ts'
import css from './activity.module.css'

/** Locale keys for the aggregate marks on a Session row and the add-tab trigger. */
export const ACTIVITY_LABEL_KEYS: Readonly<Record<Exclude<ActivityState, 'idle'>, string>> = {
  warning: 'activityWaiting',
  ongoing: 'activityRunning',
  error: 'activityFailed',
  done: 'activityUnread',
}

/** Locale keys for the single leading dot of a left-sidebar Session row. */
export const ACTIVITY_ROW_LABEL_KEYS: Readonly<Record<Exclude<ActivityDotState, 'idle'>, string>> = {
  ongoing: 'activityRunning',
  error: 'activityFailed',
  done: 'activityUnread',
}

/** Locale keys for the compact attention hint to the right of a row title. */
export const ACTIVITY_HINT_KEYS: Readonly<Record<ActivityWaitingKind, string>> = {
  approval: 'activityApproval',
  'plan-review': 'activityPlanReview',
  question: 'activityAnswer',
}

/** Locale keys for the title of one side-chat tab. */
export const ACTIVITY_TAB_LABEL_KEYS: Readonly<Record<Exclude<ActivityState, 'idle'>, string>> = {
  warning: 'activityWaiting',
  ongoing: 'activityRunning',
  error: 'activityTabFailed',
  done: 'activityTabUnread',
}

interface Observable<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

interface ActivityStatusService {
  getSnapshot(): ReadonlyMap<SessionId, ActivityStatusLike>
  subscribe(listener: () => void): () => void
  mark?(sessionId: SessionId, unread: boolean): Promise<void>
  /** Whether the Host reading baseline is ready; older runtimes omit it. */
  readonly readingReady?: Observable<boolean>
}

interface ActiveTabLike {
  readonly kind?: unknown
  readonly contentId?: unknown
}

/** Structural services read from the pinned DSH 0.3.0-rc.2 Client Context. */
export interface ActivityServices {
  readonly sessions?: {
    readonly list: Observable<ActivitySessionsLike>
  }
  readonly workspaces?: {
    readonly list: Observable<{ readonly archivedSessionIds: readonly SessionId[] }>
  }
  readonly sidebarRight?: {
    readonly openTabs?: Observable<readonly ActivityOpenTabLike[]>
    readonly mounted?: Observable<SessionId | undefined>
    readonly isExpanded?: () => boolean
    readonly active?: () => ActiveTabLike | undefined
  }
  readonly uiSession?: {
    readonly sessionStatus?: ActivityStatusService
  }
}

/** Observable snapshot source consumed by the row and tab-title React entries. */
export class SidechatActivityStore {
  private snapshot: SidechatActivitySnapshot = EMPTY_ACTIVITY_SNAPSHOT
  private readonly listeners = new Set<() => void>()

  readonly getSnapshot = (): SidechatActivitySnapshot => this.snapshot

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** Replace the snapshot only when the rendered facts changed. */
  setSnapshot(next: SidechatActivitySnapshot): void {
    if (sameActivitySnapshot(this.snapshot, next)) return
    this.snapshot = next
    for (const listener of [...this.listeners]) listener()
  }
}

const HINT_ATTRIBUTE = 'data-sidechat-row-hint'
const OVERRIDE_ATTRIBUTE = 'data-sidechat-row-override'
const MAX_MARK_ATTEMPTS = 5

interface LeadingOriginals {
  readonly role: string | null
  readonly ariaLabel: string | null
  readonly title: string | null
}

/**
 * Install the shared status store and return it for slot entries.
 * @param ctx - Client root with the DSH status and right-sidebar services.
 * @param t - translator for the bundle's UI dictionary.
 * @returns the store used by the row, tab-title and add-tab indicators.
 */
export function installSidechatActivity(ctx: ClientContext, t: (key: string) => string): SidechatActivityStore {
  const store = new SidechatActivityStore()
  const services = ctx as unknown as ActivityServices
  ctx.effect(() => {
    const sessions = services.sessions?.list
    const workspaces = services.workspaces?.list
    const sidebar = services.sidebarRight
    const statusService = services.uiSession?.sessionStatus
    if (sessions === undefined || workspaces === undefined || sidebar === undefined
      || statusService === undefined || typeof document === 'undefined') {
      return () => {}
    }
    let active = true
    let scheduled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    const marking = new Set<SessionId>()
    const markFailures = new Map<SessionId, number>()
    const suppressedUnread = new Set<SessionId>()
    let baselineCaptured = false
    const originalDescriptions = new WeakMap<HTMLElement, string | null>()
    const leadingOriginals = new WeakMap<HTMLElement, LeadingOriginals>()

    const syncAddTabMarkers = (snapshot: SidechatActivitySnapshot): void => {
      for (const control of document.querySelectorAll<HTMLElement>('[data-dockkit-add-tab]')) {
        const owner = control.closest('[data-sidebar-right-session]')
        const source = owner?.getAttribute('data-sidebar-right-session') as SessionId | null | undefined
        const state = source === null || source === undefined
          ? 'idle'
          : snapshot.addTab.get(source) ?? 'idle'
        if (state === 'idle') {
          control.removeAttribute('data-sidechat-activity')
          const original = originalDescriptions.get(control)
          if (original !== undefined) {
            if (original === null) control.removeAttribute('aria-description')
            else control.setAttribute('aria-description', original)
            originalDescriptions.delete(control)
          }
          continue
        }
        control.setAttribute('data-sidechat-activity', state)
        if (!originalDescriptions.has(control)) {
          originalDescriptions.set(control, control.getAttribute('aria-description'))
        }
        control.setAttribute('aria-description', t(ACTIVITY_LABEL_KEYS[state]))
      }
    }

    const restoreLeading = (span: HTMLElement): void => {
      const original = leadingOriginals.get(span)
      if (original === undefined) return
      for (const [name, value] of [['role', original.role], ['aria-label', original.ariaLabel], ['title', original.title]] as const) {
        if (value === null) span.removeAttribute(name)
        else span.setAttribute(name, value)
      }
      span.removeAttribute(OVERRIDE_ATTRIBUTE)
      leadingOriginals.delete(span)
    }

    const applyLeading = (row: HTMLElement, state: ActivityRowState | undefined, archived: boolean): void => {
      const leading = row.firstElementChild
      if (!(leading instanceof HTMLElement)) return
      const needsOverride = !archived && state !== undefined && state.own !== 'idle' && state.own !== state.dot
      if (!needsOverride) {
        restoreLeading(leading)
        return
      }
      if (!leadingOriginals.has(leading)) {
        leadingOriginals.set(leading, {
          role: leading.getAttribute('role'),
          ariaLabel: leading.getAttribute('aria-label'),
          title: leading.getAttribute('title'),
        })
      }
      leading.setAttribute(OVERRIDE_ATTRIBUTE, state.dot)
      if (state.dot === 'idle') {
        leading.removeAttribute('role')
        leading.removeAttribute('aria-label')
        leading.removeAttribute('title')
      } else {
        const label = t(ACTIVITY_ROW_LABEL_KEYS[state.dot])
        leading.setAttribute('role', 'img')
        leading.setAttribute('aria-label', label)
        leading.setAttribute('title', label)
      }
    }

    const syncRowIndicators = (snapshot: SidechatActivitySnapshot, archived: ReadonlySet<SessionId>): void => {
      for (const row of document.querySelectorAll<HTMLElement>('[data-row-key^="session:"]')) {
        const key = row.getAttribute('data-row-key') ?? ''
        const id = key.slice('session:'.length) as SessionId
        const state = snapshot.rows.get(id)
        const rowArchived = archived.has(id)
        applyLeading(row, state, rowArchived)

        let hint: HTMLElement | undefined
        for (const child of Array.from(row.children)) {
          if (child instanceof HTMLElement && child.hasAttribute(HINT_ATTRIBUTE)) {
            hint = child
            break
          }
        }
        const kind = rowArchived ? undefined : state?.hint
        if (kind === undefined) {
          hint?.remove()
          continue
        }
        if (hint === undefined) {
          const title = row.firstElementChild?.nextElementSibling
          if (!(title instanceof HTMLElement)) continue
          hint = row.ownerDocument.createElement('span')
          hint.className = css.rowHint
          hint.setAttribute(HINT_ATTRIBUTE, '')
          row.insertBefore(hint, title.nextSibling)
        }
        const text = t(ACTIVITY_HINT_KEYS[kind])
        if (hint.textContent !== text) hint.textContent = text
        hint.setAttribute('data-sidechat-waiting', kind)
        hint.setAttribute('title', text)
      }
    }

    const scheduleRetry = (failures: number): void => {
      if (retryTimer !== undefined) return
      const delay = Math.min(250 * 2 ** Math.max(0, failures - 1), 8000)
      retryTimer = setTimeout(() => {
        retryTimer = undefined
        if (active) schedule()
      }, delay)
    }

    const acknowledgeVisible = (snapshot: SidechatActivitySnapshot): void => {
      const mark = statusService.mark
      if (mark === undefined) return
      const statuses = statusService.getSnapshot()
      for (const [id] of markFailures) {
        if (!snapshot.visible.has(id) || statuses.get(id)?.completionUnread !== true) markFailures.delete(id)
      }
      if (snapshot.visible.size === 0) return
      for (const id of snapshot.visible) {
        if (statuses.get(id)?.completionUnread !== true || marking.has(id)) continue
        marking.add(id)
        void Promise.resolve()
          .then(() => mark.call(statusService, id, false))
          .then(() => { markFailures.delete(id) })
          .catch((error: unknown) => {
            if (!active) return
            const failures = (markFailures.get(id) ?? 0) + 1
            markFailures.set(id, failures)
            if (failures === 1 || failures === MAX_MARK_ATTEMPTS) {
              ctx.logger.warn(`dsh-sidechat-enhancements: sidechat read acknowledgement failed: ${String(error)}`)
            }
            if (failures < MAX_MARK_ATTEMPTS) scheduleRetry(failures)
          })
          .finally(() => { marking.delete(id) })
      }
    }

    const sync = (): void => {
      if (!active) return
      const sessionsSnapshot = sessions.getSnapshot()
      const archived = workspaces.getSnapshot().archivedSessionIds
      const statuses = statusService.getSnapshot()
      const openTabs = sidebar.openTabs?.getSnapshot() ?? []
      const mounted = sidebar.mounted?.getSnapshot()
      const activeTab = mounted !== undefined && sidebar.isExpanded?.() === true ? sidebar.active?.() : undefined
      const visibleTabs = visibleActivityTabKeys(openTabs, mounted, activeTab)
      const ready = statusService.readingReady?.getSnapshot?.() ?? true

      // A legacy reminder stops being suppressed once it clears or its sidechat
      // starts another turn; a new completion is then a genuinely new message.
      for (const id of [...suppressedUnread]) {
        const status = statuses.get(id)
        if (status === undefined || status.completionUnread !== true || status.running === true) {
          suppressedUnread.delete(id)
        }
      }
      const listReady = sessionsSnapshot.phase === undefined || sessionsSnapshot.phase === 'ready'
      if (!baselineCaptured && ready && listReady) {
        baselineCaptured = true
        const children = new Set<SessionId>()
        for (const [id, row] of Object.entries(sessionsSnapshot.byId)) {
          if (row?.origin === 'side') children.add(id as SessionId)
        }
        for (const projection of Object.values(sessionsSnapshot.projectionsBySession)) {
          for (const child of projection?.values?.sideConversations ?? []) {
            children.add(child)
          }
        }
        for (const child of children) {
          const status = statuses.get(child)
          if (status?.completionUnread === true && status.running !== true) {
            suppressedUnread.add(child)
          }
        }
      }

      const next = buildActivitySnapshot({
        sessions: sessionsSnapshot,
        archived,
        statuses,
        openTabs,
        visibleTabs,
        mountedSessionId: mounted,
        suppressedUnread,
      })
      store.setSnapshot(next)
      syncRowIndicators(next, new Set(archived))
      syncAddTabMarkers(next)
      acknowledgeVisible(next)
    }
    const schedule = (): void => {
      if (!active || scheduled) return
      scheduled = true
      const run = (): void => {
        scheduled = false
        timer = undefined
        if (active) sync()
      }
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run)
      else timer = setTimeout(run, 0)
    }
    const pointerListener = (): void => { schedule() }
    const offSessions = sessions.subscribe(schedule)
    const offWorkspaces = workspaces.subscribe(schedule)
    const offTabs = sidebar.openTabs?.subscribe(schedule) ?? (() => {})
    const offMounted = sidebar.mounted?.subscribe(schedule) ?? (() => {})
    const offStatus = statusService.subscribe(schedule)
    const offReady = statusService.readingReady?.subscribe?.(schedule) ?? (() => {})
    document.addEventListener('click', pointerListener, true)
    document.addEventListener('keydown', pointerListener, true)
    document.addEventListener('focusin', pointerListener, true)
    window.addEventListener('focus', pointerListener)
    window.addEventListener('blur', pointerListener)
    document.addEventListener('visibilitychange', pointerListener)
    const observer = typeof MutationObserver === 'undefined' || document.body === null
      ? undefined
      : new MutationObserver(schedule)
    observer?.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'data-dockkit-pane-active', 'data-dockkit-float-active', 'data-dockkit-tab', 'hidden'],
    })
    sync()
    return () => {
      active = false
      if (timer !== undefined) clearTimeout(timer)
      if (retryTimer !== undefined) clearTimeout(retryTimer)
      offSessions()
      offWorkspaces()
      offTabs()
      offMounted()
      offStatus()
      offReady()
      document.removeEventListener('click', pointerListener, true)
      document.removeEventListener('keydown', pointerListener, true)
      document.removeEventListener('focusin', pointerListener, true)
      window.removeEventListener('focus', pointerListener)
      window.removeEventListener('blur', pointerListener)
      document.removeEventListener('visibilitychange', pointerListener)
      observer?.disconnect()
      for (const control of document.querySelectorAll<HTMLElement>('[data-dockkit-add-tab]')) {
        control.removeAttribute('data-sidechat-activity')
        const original = originalDescriptions.get(control)
        if (original === undefined) continue
        if (original === null) control.removeAttribute('aria-description')
        else control.setAttribute('aria-description', original)
      }
      for (const hint of document.querySelectorAll<HTMLElement>(`[${HINT_ATTRIBUTE}]`)) hint.remove()
      for (const leading of document.querySelectorAll<HTMLElement>(`[${OVERRIDE_ATTRIBUTE}]`)) restoreLeading(leading)
      store.setSnapshot(EMPTY_ACTIVITY_SNAPSHOT)
    }
  }, 'sidechat activity: status aggregation')
  return store
}

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(value)
  return value.replace(/["\\]/gu, '\\$&')
}

/**
 * Read which side-chat tabs are selected in a visible right-sidebar pane.
 * The pinned DSH 0.3.0-rc.2 dock keeps its selected tab on `aria-selected` and
 * exposes both the Session owner and the tab identity as data attributes.
 * When the structural service is available, its active tab is used as a
 * fallback for runtimes whose dock DOM differs.
 * @param openTabs - inventory of tabs open in the right sidebar.
 * @param mountedSessionId - main-column Session currently on screen.
 * @param activeTab - active right-sidebar tab from `sidebarRight.active()`, when exposed.
 * @returns keys accepted by {@link buildActivitySnapshot}.
 */
export function visibleActivityTabKeys(
  openTabs: readonly ActivityOpenTabLike[],
  mountedSessionId: SessionId | undefined,
  activeTab?: ActiveTabLike,
): Set<string> {
  const visible = new Set<string>()
  if (typeof document === 'undefined' || typeof window === 'undefined' || mountedSessionId === undefined) return visible
  if (document.visibilityState !== undefined && document.visibilityState !== 'visible') return visible
  if (typeof document.hasFocus === 'function' && !document.hasFocus()) return visible
  const owners = document.querySelectorAll(`[data-sidebar-right-session="${cssEscape(mountedSessionId)}"]`)
  if (owners.length > 0) {
    for (const tab of openTabs) {
      if (tab.kind !== 'sidechat' || tab.sessionId !== mountedSessionId) continue
      let selectedVisible = false
      for (const owner of owners) {
        for (const chip of owner.querySelectorAll<HTMLElement>(`[data-dockkit-tab="${cssEscape(tab.tabId)}"]`)) {
          if (chip.getAttribute('aria-selected') !== 'true') continue
          const rect = chip.getBoundingClientRect()
          if (rect.width <= 0 || rect.height <= 0) continue
          if (rect.bottom <= 0 || rect.right <= 0) continue
          if (rect.top >= window.innerHeight || rect.left >= window.innerWidth) continue
          selectedVisible = true
          break
        }
        if (selectedVisible) break
      }
      if (selectedVisible) visible.add(activityTabKey(tab.sessionId, tab.tabId))
    }
  }
  if (activeTab?.kind === 'sidechat' && typeof activeTab.contentId === 'string') {
    const child = activitySideChatId(activeTab.contentId)
    if (child !== undefined) {
      for (const tab of openTabs) {
        if (tab.kind === 'sidechat' && tab.sessionId === mountedSessionId
          && activitySideChatId(tab.contentId) === child) {
          visible.add(activityTabKey(tab.sessionId, tab.tabId))
        }
      }
    }
  }
  return visible
}
