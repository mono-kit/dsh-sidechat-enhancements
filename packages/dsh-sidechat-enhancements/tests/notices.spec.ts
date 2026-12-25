/** Install-guide feedback maps onto the shared notice center. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  INSTALL_FEEDBACK_ID,
  NOTICE_PRIORITY,
  dismissInstallFeedback,
  noticeCenter,
  showInstallFeedback,
} from '../src/client/notices/center.ts'

beforeEach(() => {
  vi.useFakeTimers()
  noticeCenter.clear()
})

afterEach(() => {
  noticeCenter.clear()
  vi.useRealTimers()
})

describe('install feedback notices', () => {
  it('uses the shared center, replaces the same toast and expires after its action-aware lifetime', () => {
    const listener = vi.fn()
    const unsubscribe = noticeCenter.subscribe(listener)

    showInstallFeedback('first')
    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: INSTALL_FEEDBACK_ID,
      policy: 'toast',
      message: 'first',
      tone: 'neutral',
      priority: NOTICE_PRIORITY.installFeedback,
      dismissible: false,
    })])

    const action = { label: 'Retry', onClick: vi.fn() }
    showInstallFeedback('second', action, 'error')
    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: INSTALL_FEEDBACK_ID,
      message: 'second',
      tone: 'error',
      action,
    })])
    expect(listener).toHaveBeenCalledTimes(2)

    vi.advanceTimersByTime(8999)
    expect(noticeCenter.getSnapshot()).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(noticeCenter.getSnapshot()).toEqual([])
    unsubscribe()
  })

  it('dismisses only the install feedback toast', () => {
    noticeCenter.upsert({ id: 'other', message: 'other' })
    showInstallFeedback('feedback')
    dismissInstallFeedback()
    expect(noticeCenter.getSnapshot().map(notice => notice.id)).toEqual(['other'])
  })
})
