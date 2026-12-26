import { describe, expect, it } from 'vitest'
import { createNoticeCenter, createNoticeManager } from '../src/index.ts'

describe('createNoticeManager', () => {
  it('orders notices across sources by notice priority, source priority and registration order', () => {
    const manager = createNoticeManager()
    const first = createNoticeCenter()
    const second = createNoticeCenter()
    const disposeFirst = manager.register({ id: 'first', center: first, priority: 10 })
    const disposeSecond = manager.register({ id: 'second', center: second, priority: 20 })
    first.upsert({ id: 'low', message: 'low', priority: 10 })
    first.upsert({ id: 'high', message: 'high', priority: 40 })
    second.upsert({ id: 'tie', message: 'tie', priority: 40 })
    expect(manager.getSnapshot().map(notice => `${notice.sourceId}:${notice.id}`)).toEqual([
      'second:tie', 'first:high', 'first:low',
    ])
    disposeFirst()
    expect(manager.getSnapshot().map(notice => notice.id)).toEqual(['tie'])
    disposeSecond()
  })

  it('routes dismiss/remove/clear across registered sources and rejects duplicate ids', () => {
    const manager = createNoticeManager()
    const one = createNoticeCenter()
    const two = createNoticeCenter()
    const dispose = manager.register({ id: 'one', center: one })
    expect(() => manager.register({ id: 'one', center: two })).toThrow('already registered')
    one.upsert({ id: 'shared', message: 'one', priority: 1 })
    two.upsert({ id: 'shared', message: 'two', priority: 1 })
    const disposeTwo = manager.register({ id: 'two', center: two })
    expect(manager.getSnapshot().map(notice => notice.sourceId)).toEqual(['one', 'two'])
    manager.dismiss('shared')
    expect(manager.getSnapshot()).toEqual([])
    manager.remove('shared')
    one.upsert({ id: 'shared', message: 'again' })
    expect(manager.getSnapshot().map(notice => notice.sourceId)).toEqual(['one'])
    manager.clear()
    expect(manager.getSnapshot()).toEqual([])
    dispose()
    disposeTwo()
  })
})
