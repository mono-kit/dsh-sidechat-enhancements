/** Left-sidebar row marks and the side-chat tab title with unread state. */
import { useSyncExternalStore, type ReactElement, type ReactNode } from 'react'
import { IconQueueOutlineRegular, StateDot } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsRuntime } from '../../../types'
import type { ClientContext } from '../context.ts'
import {
  ACTIVITY_ROW_LABEL_KEYS, ACTIVITY_TAB_LABEL_KEYS, installSidechatActivity,
  type ActivityServices, type SidechatActivityStore,
} from './activity.ts'
import { activitySideChatId, type ActivityDotState, type ActivityState } from './activity-model.ts'
import css from './activity.module.css'

/** Locale namespace owned by the activity indicators. */
export const ACTIVITY_NS = 'sideChatActivity'

interface ActivityInjected {
  readonly store: SidechatActivityStore
  readonly t: (key: string) => string
}

type RowLeadingProps = PropsRuntime<'sidebar.session.row.leading'> & ActivityInjected
type TabTitleProps = PropsRuntime<'sidebar.right.pane.tab.title'> & ActivityInjected
type NonIdleState = Exclude<ActivityState, 'idle'>
type NonIdleDotState = Exclude<ActivityDotState, 'idle'>

function stateLabel<S extends Exclude<ActivityState, 'idle'>>(
  state: ActivityState,
  keys: Readonly<Record<S, string>>,
  t: (key: string) => string,
): string | undefined {
  return state === 'idle' ? undefined : t(keys[state as S])
}

function StatusMark({ state, label, className }: {
  readonly state: NonIdleState | NonIdleDotState
  readonly label: string
  readonly className: string
}): ReactElement {
  return (
    <span className={className} role="img" aria-label={label} title={label}>
      <StateDot state={state} />
    </span>
  )
}

/**
 * Side-chat aggregate mark in the leading status cell of a main Session row.
 * The official row only mounts this seat while its own state is idle.
 * @param props - Session id, shared status store and translator.
 * @returns a state mark, or null when no side chat has something to show.
 */
export function SidechatRowLeadingMark({ sessionId, store, t }: RowLeadingProps): ReactElement | null {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const state = snapshot.rows.get(sessionId)?.dot ?? 'idle'
  const label = stateLabel(state, ACTIVITY_ROW_LABEL_KEYS, t)
  if (state === 'idle' || label === undefined) return null
  return <StatusMark state={state} label={label} className={css.leadingMark} />
}

/**
 * Replacement title for official side-chat tabs: warning, ongoing, unread
 * success and unread failure are all visible in the tab's leading 16px box.
 * It shadows the rc.2 keyed title slot for the `sidechat` tab kind only.
 * @param props - tab info, Session list selector, shared status store and translator.
 * @returns tab mark, title and screen-reader status.
 */
export function SidechatTabTitleWithActivity({ useTabInfo, useSessions, store, t }: TabTitleProps): ReactElement {
  const { tab } = useTabInfo()
  const id = activitySideChatId(tab.contentId)
  const title = useSessions(value => (id === undefined ? undefined : value.byId[id]?.displayTitle))
    ?? t('sidechatFallbackTitle')
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const state = id === undefined ? 'idle' : snapshot.sessionStates.get(id) ?? 'idle'
  const label = stateLabel(state, ACTIVITY_TAB_LABEL_KEYS, t)
  const icon: ReactNode = state === 'idle'
    ? <IconQueueOutlineRegular size={16} />
    : <StateDot state={state} />
  return (
    <>
      <span className={css.titleIcon} aria-hidden="true">{icon}</span>
      {title}
      {label === undefined ? null : <span className={css.visuallyHidden}>{label}</span>}
    </>
  )
}

/**
 * Register the shared activity store and all three indicator surfaces.
 * @param ctx - Client root with the rc.2 sidebar, Session, status and slot services.
 * @param t - translator bound to the activity dictionary.
 */
export function startSidechatActivity(ctx: ClientContext, t: (key: string) => string): void {
  let started = false
  const start = (scope: ClientContext): void => {
    if (started) return
    const status = (scope as unknown as ActivityServices).uiSession?.sessionStatus
    if (status === undefined || typeof status.getSnapshot !== 'function' || typeof status.subscribe !== 'function') return
    started = true
    const store = installSidechatActivity(scope, t)
    scope.effect(() => scope.slots.inject('sidebar.session.row.leading', () => scope.slots.register({
      name: 'sidebar.session.row.leading',
      id: 'monozx-sidechat-enhancements.activity-leading',
      order: 20,
      inject: () => ({ store, t }),
    }, SidechatRowLeadingMark)), 'sidechat activity: sidebar row leading mark')
    // DSH 0.3.0-rc.3 and 0.4 key the official title by its package id; older
    // 0.3 baselines used the short `sidechat` key. Shadow both at lower priority.
    for (const key of ['@deepseek-ai/dsh-client-ui-sidechat', 'sidechat']) {
      scope.effect(() => scope.slots.inject('sidebar.right.pane.tab.title', () => scope.slots.register({
        name: 'sidebar.right.pane.tab.title',
        key,
        priority: -1,
        inject: () => ({ store, t }),
      }, SidechatTabTitleWithActivity)), `sidechat activity: ${key} tab title`)
    }
  }
  // DSH 0.3 registers the status service as `uiSession.sessionStatus`; DSH 0.4
  // uses `uiSession:sessionStatus`. Inject both spellings and let whichever
  // becomes available start the shared activity scope once.
  const inject = (ctx as unknown as {
    readonly inject?: (deps: string[], callback: (scope: ClientContext) => unknown) => unknown
  }).inject
  if (typeof inject === 'function') {
    inject(['uiSession', 'uiSession.sessionStatus'], start)
    inject(['uiSession', 'uiSession:sessionStatus'], start)
  } else {
    start(ctx)
  }
}
