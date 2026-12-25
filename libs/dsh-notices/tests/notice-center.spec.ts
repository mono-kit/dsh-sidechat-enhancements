import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACTION_TOAST_TTL_MS,
  DEFAULT_TOAST_TTL_MS,
  createNoticeCenter,
  type NoticeCenter,
} from '../src/index.ts'

let center: NoticeCenter

beforeEach(() => {
  vi.useFakeTimers()
  center = createNoticeCenter()
})

afterEach(() => {
  center.clear()
  vi.useRealTimers()
})

describe('createNoticeCenter', () => {
  it('sorts by priority, preserves insertion order for ties, and notifies subscribers', () => {
    const listener = vi.fn()
    const unsubscribe = center.subscribe(listener)

    const first = center.notify({ message: 'first' })
    center.upsert({ id: 'warning', message: 'warning', tone: 'warning', priority: 10 })
    const second = center.notify({ message: 'second', priority: 5 })

    expect(center.getSnapshot().map(notice => notice.id)).toEqual(['warning', second, first])
    expect(center.getSnapshot().find(notice => notice.id === 'warning')).toMatchObject({
      policy: 'sticky', tone: 'warning', dismissible: true, priority: 10,
    })
    expect(listener).toHaveBeenCalledTimes(3)
    unsubscribe()
    center.notify({ message: 'third' })
    expect(listener).toHaveBeenCalledTimes(3)
  })

  it('replaces a toast with the same id and resets its lifetime', () => {
    const id = center.notify({ id: 'feedback', message: 'one', ttlMs: 1000 })
    expect(id).toBe('feedback')
    vi.advanceTimersByTime(600)
    center.notify({ id, message: 'two', ttlMs: 1000 })
    vi.advanceTimersByTime(600)
    expect(center.getSnapshot()[0]?.message).toBe('two')
    vi.advanceTimersByTime(400)
    expect(center.getSnapshot()).toEqual([])
  })

  it('expires transient toasts at the action-aware default lifetime', () => {
    center.notify({ message: 'plain' })
    center.notify({ message: 'action', action: { label: 'Open', onClick: vi.fn() } })
    vi.advanceTimersByTime(DEFAULT_TOAST_TTL_MS - 1)
    expect(center.getSnapshot().map(notice => notice.message)).toEqual(['plain', 'action'])
    vi.advanceTimersByTime(1)
    expect(center.getSnapshot().map(notice => notice.message)).toEqual(['action'])
    vi.advanceTimersByTime(ACTION_TOAST_TTL_MS - DEFAULT_TOAST_TTL_MS)
    expect(center.getSnapshot()).toEqual([])
  })

  it('deduplicates sticky upserts and keeps a dismissal until the id is removed', () => {
    const listener = vi.fn()
    center.subscribe(listener)
    center.upsert({ id: 'compat', message: 'A', tone: 'warning', priority: 50 })
    center.upsert({ id: 'compat', message: 'A', tone: 'warning', priority: 50 })
    expect(center.getSnapshot()).toHaveLength(1)
    expect(listener).toHaveBeenCalledTimes(1)

    center.upsert({ id: 'compat', message: 'B', tone: 'warning', priority: 50 })
    expect(center.getSnapshot()[0]?.message).toBe('B')
    center.dismiss('compat')
    expect(center.getSnapshot()).toEqual([])
    center.upsert({ id: 'compat', message: 'C', tone: 'warning', priority: 50 })
    expect(center.getSnapshot()).toEqual([])

    center.remove('compat')
    center.upsert({ id: 'compat', message: 'D', tone: 'warning', priority: 50 })
    expect(center.getSnapshot()[0]?.message).toBe('D')
  })

  it('allows programmatic dismissal of a notice whose UI close control is disabled', () => {
    center.upsert({ id: 'locked', message: 'locked', dismissible: false })
    center.dismiss('locked')
    expect(center.getSnapshot()).toEqual([])
  })

  it('clears notices, timers and dismissals together', () => {
    const listener = vi.fn()
    center.subscribe(listener)
    center.notify({ id: 'toast', message: 'toast', ttlMs: 1000 })
    center.upsert({ id: 'sticky', message: 'sticky' })
    center.clear()
    expect(center.getSnapshot()).toEqual([])
    vi.advanceTimersByTime(2000)
    expect(center.getSnapshot()).toEqual([])

    center.upsert({ id: 'sticky', message: 'again' })
    expect(center.getSnapshot()).toHaveLength(1)
    expect(listener).toHaveBeenCalledTimes(4)
  })

  it('removes one notice without disturbing another', () => {
    center.notify({ id: 'first', message: 'first' })
    center.upsert({ id: 'second', message: 'second' })
    center.remove('first')
    expect(center.getSnapshot().map(notice => notice.id)).toEqual(['second'])
  })
})
