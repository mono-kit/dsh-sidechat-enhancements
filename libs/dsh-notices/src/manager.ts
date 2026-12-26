/** Multi-source notice manager with stable cross-instance ordering. */
import type { Notice, NoticeCenter } from './index.js'

/** One registered notice source (normally one plugin bundle instance). */
export interface NoticeSource {
  readonly id: string
  readonly center: NoticeCenter
  /** Higher values sort first when notice priorities tie. Defaults to 0. */
  readonly priority?: number
}

/** One notice together with the source instance that owns it. */
export interface ManagedNotice extends Notice {
  readonly sourceId: string
}

/** Observable manager for multiple independently owned notice centers. */
export interface NoticeManager {
  register(source: NoticeSource): () => void
  getSnapshot(): readonly ManagedNotice[]
  subscribe(listener: () => void): () => void
  /** Dismiss one notice id in every registered source that owns it. */
  dismiss(id: string): void
  /** Remove one notice and its remembered dismissal from owning sources. */
  remove(id: string): void
  /** Clear every registered source. */
  clear(): void
}

interface RegisteredSource {
  readonly source: NoticeSource
  readonly order: number
  readonly unsubscribe: () => void
}

function sameManaged(left: readonly ManagedNotice[], right: readonly ManagedNotice[]): boolean {
  if (left.length !== right.length) return false
  return left.every((notice, index) => {
    const other = right[index]
    return other !== undefined
      && notice.id === other.id
      && notice.sourceId === other.sourceId
      && notice.policy === other.policy
      && notice.message === other.message
      && notice.title === other.title
      && notice.tone === other.tone
      && notice.priority === other.priority
      && notice.dismissible === other.dismissible
      && notice.action?.label === other.action?.label
      && notice.action?.onClick === other.action?.onClick
  })
}

/**
 * Create a manager for multiple notice centers. Ordering is notice priority
 * descending, then source priority descending, then source registration order,
 * then the source's own notice order. The manager is an instance, not a module
 * singleton, so one page/shell can own it and dispose it with the shell.
 * @returns an initially empty notice manager.
 */
export function createNoticeManager(): NoticeManager {
  const sources: RegisteredSource[] = []
  const listeners = new Set<() => void>()
  let snapshot: readonly ManagedNotice[] = []
  let nextOrder = 0

  const refresh = (): void => {
    const flattened = sources.flatMap(entry => entry.source.center.getSnapshot().map((notice, index) => ({
      notice: { ...notice, sourceId: entry.source.id },
      priority: entry.source.priority ?? 0,
      sourceOrder: entry.order,
      noticeOrder: index,
    })))
    const next = flattened
      .sort((left, right) => (
        right.notice.priority - left.notice.priority
        || right.priority - left.priority
        || left.sourceOrder - right.sourceOrder
        || left.noticeOrder - right.noticeOrder
      ))
      .map(entry => entry.notice)
    if (sameManaged(snapshot, next)) return
    snapshot = next
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch {
        // A faulty subscriber must not stop other notice hosts.
      }
    }
  }

  const register = (source: NoticeSource): (() => void) => {
    if (sources.some(entry => entry.source.id === source.id)) {
      throw new Error(`dsh-notices: source "${source.id}" is already registered`)
    }
    const entry: RegisteredSource = {
      source,
      order: nextOrder++,
      unsubscribe: source.center.subscribe(refresh),
    }
    sources.push(entry)
    refresh()
    return () => {
      const index = sources.indexOf(entry)
      if (index < 0) return
      sources.splice(index, 1)
      entry.unsubscribe()
      refresh()
    }
  }

  return {
    register,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    dismiss(id: string): void {
      for (const entry of [...sources]) entry.source.center.dismiss(id)
    },
    remove(id: string): void {
      for (const entry of [...sources]) entry.source.center.remove(id)
    },
    clear(): void {
      for (const entry of [...sources]) entry.source.center.clear()
    },
  }
}
