/**
 * Render-free notice management for DSH plugin UIs.
 *
 * The center owns ordering, deduplication, timers and dismissal state. It has
 * no React, DOM, DSH runtime or locale dependency: plugins pass localized text
 * and render snapshots with their own overlay.
 */

/** Visual tone of one notice. */
export type NoticeTone = 'neutral' | 'success' | 'warning' | 'error'

/** Whether a notice expires automatically or represents a durable condition. */
export type NoticePolicy = 'toast' | 'sticky'

/** One optional inline action shown with a notice. */
export interface NoticeAction {
  readonly label: string
  readonly onClick: () => void
}

/** One visible notice in the center's immutable snapshot. */
export interface Notice {
  readonly id: string
  readonly policy: NoticePolicy
  readonly message: string
  readonly tone: NoticeTone
  readonly priority: number
  readonly dismissible: boolean
  readonly title?: string
  readonly action?: NoticeAction
}

/** Input for a transient toast; an identical id replaces the earlier toast. */
export interface ToastNoticeInput {
  readonly id?: string
  readonly message: string
  readonly tone?: NoticeTone
  readonly priority?: number
  readonly title?: string
  readonly action?: NoticeAction
  readonly dismissible?: boolean
  /** Omit for the default action-aware lifetime; 0 or less disables expiry. */
  readonly ttlMs?: number
}

/** Input for a sticky notice; updates with the same id are deduplicated. */
export interface StickyNoticeInput {
  readonly id: string
  readonly message: string
  readonly tone?: NoticeTone
  readonly priority?: number
  readonly title?: string
  readonly action?: NoticeAction
  readonly dismissible?: boolean
}

/** Observable notice manager. */
export interface NoticeCenter {
  /** Current snapshot, sorted by priority (high first) and insertion order. */
  getSnapshot(): readonly Notice[]
  /** Subscribe to changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void
  /** Show or replace a transient toast and return its id. */
  notify(input: ToastNoticeInput): string
  /** Create or update a sticky notice; dismissed ids stay hidden. */
  upsert(input: StickyNoticeInput): void
  /** Remove a notice and any remembered dismissal so its id may show again. */
  remove(id: string): void
  /** Dismiss one dismissible notice; sticky ids stay dismissed until removed. */
  dismiss(id: string): void
  /** Remove every notice, timer and dismissal. */
  clear(): void
}

/** Default lifetime of a transient toast without an inline action. */
export const DEFAULT_TOAST_TTL_MS = 4200

/** Default lifetime of a transient toast with an inline action. */
export const ACTION_TOAST_TTL_MS = 9000

interface StoredNotice extends Notice {
  readonly order: number
}

function sameNotice(left: Notice | undefined, right: Notice): boolean {
  return left !== undefined
    && left.policy === right.policy
    && left.message === right.message
    && left.tone === right.tone
    && left.priority === right.priority
    && left.dismissible === right.dismissible
    && left.title === right.title
    && left.action?.label === right.action?.label
    && left.action?.onClick === right.action?.onClick
}

function sameSnapshot(left: readonly Notice[], right: readonly Notice[]): boolean {
  if (left.length !== right.length) return false
  return left.every((notice, index) => notice.id === right[index]?.id && sameNotice(notice, right[index] as Notice))
}

function toPublic(stored: StoredNotice): Notice {
  return {
    id: stored.id,
    policy: stored.policy,
    message: stored.message,
    tone: stored.tone,
    priority: stored.priority,
    dismissible: stored.dismissible,
    ...(stored.title === undefined ? {} : { title: stored.title }),
    ...(stored.action === undefined ? {} : { action: stored.action }),
  }
}

/**
 * Create one independent notice center.
 * @returns an empty observable notice manager.
 */
export function createNoticeCenter(): NoticeCenter {
  const notices = new Map<string, StoredNotice>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const dismissed = new Set<string>()
  const listeners = new Set<() => void>()
  let snapshot: readonly Notice[] = []
  let nextOrder = 0
  let nextToastId = 0

  const notifyListeners = (): void => {
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch {
        // A faulty subscriber must not stop the remaining subscribers.
      }
    }
  }

  const refresh = (): void => {
    const next = [...notices.values()]
      .filter(notice => !dismissed.has(notice.id))
      .sort((left, right) => right.priority - left.priority || left.order - right.order)
      .map(toPublic)
    if (sameSnapshot(snapshot, next)) return
    snapshot = next
    notifyListeners()
  }

  const clearTimer = (id: string): void => {
    const timer = timers.get(id)
    if (timer === undefined) return
    clearTimeout(timer)
    timers.delete(id)
  }

  const notify = (input: ToastNoticeInput): string => {
    const id = input.id ?? `notice:${++nextToastId}`
    const previous = notices.get(id)
    clearTimer(id)
    const order = previous?.order ?? nextOrder++
    const stored: StoredNotice = {
      id,
      policy: 'toast',
      order,
      message: input.message,
      tone: input.tone ?? 'neutral',
      priority: input.priority ?? 0,
      dismissible: input.dismissible ?? false,
      ...(input.title === undefined ? {} : { title: input.title }),
      ...(input.action === undefined ? {} : { action: input.action }),
    }
    notices.set(id, stored)
    dismissed.delete(id)
    const ttlMs = input.ttlMs ?? (input.action === undefined ? DEFAULT_TOAST_TTL_MS : ACTION_TOAST_TTL_MS)
    if (ttlMs > 0) {
      const timer = setTimeout(() => {
        timers.delete(id)
        const current = notices.get(id)
        if (current?.policy !== 'toast') return
        notices.delete(id)
        refresh()
      }, ttlMs)
      timers.set(id, timer)
    }
    refresh()
    return id
  }

  const upsert = (input: StickyNoticeInput): void => {
    const previous = notices.get(input.id)
    if (previous?.policy === 'toast') clearTimer(input.id)
    const stored: StoredNotice = {
      id: input.id,
      policy: 'sticky',
      order: previous?.order ?? nextOrder++,
      message: input.message,
      tone: input.tone ?? 'neutral',
      priority: input.priority ?? 0,
      dismissible: input.dismissible ?? true,
      ...(input.title === undefined ? {} : { title: input.title }),
      ...(input.action === undefined ? {} : { action: input.action }),
    }
    notices.set(input.id, stored)
    refresh()
  }

  const remove = (id: string): void => {
    clearTimer(id)
    const removedNotice = notices.delete(id)
    const removedDismissal = dismissed.delete(id)
    if (removedNotice || removedDismissal) refresh()
  }

  const dismiss = (id: string): void => {
    const current = notices.get(id)
    if (current === undefined) return
    clearTimer(id)
    if (current.policy === 'toast') {
      notices.delete(id)
      refresh()
      return
    }
    if (dismissed.has(id)) return
    dismissed.add(id)
    refresh()
  }

  const clear = (): void => {
    for (const timer of timers.values()) clearTimeout(timer)
    timers.clear()
    notices.clear()
    dismissed.clear()
    refresh()
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    notify,
    upsert,
    remove,
    dismiss,
    clear,
  }
}

export {
  createNoticeManager,
  type ManagedNotice,
  type NoticeManager,
  type NoticeSource,
} from './manager.js'
export * from './warning-dismissal.js'
export * from './plugin-update-notices.js'
