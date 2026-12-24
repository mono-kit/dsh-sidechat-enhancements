/** The shared notice store keeps one current toast and notifies subscribers. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sideChatNotices } from '../src/client/install-guide/notices.ts'

afterEach(() => { sideChatNotices.dismiss() })

describe('sideChatNotices', () => {
  it('replaces the current notice with an increasing serial and notifies', () => {
    const listener = vi.fn()
    const unsubscribe = sideChatNotices.subscribe(listener)
    sideChatNotices.show('first')
    const first = sideChatNotices.getSnapshot()
    expect(first).toMatchObject({ text: 'first', tone: 'neutral' })
    expect(first?.action).toBeUndefined()

    const action = { label: 'Retry', onClick: vi.fn() }
    sideChatNotices.show('second', action, 'error')
    const second = sideChatNotices.getSnapshot()
    expect(second).toMatchObject({ text: 'second', tone: 'error', action })
    expect(second!.serial).toBeGreaterThan(first!.serial)
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
    sideChatNotices.dismiss()
    expect(sideChatNotices.getSnapshot()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
