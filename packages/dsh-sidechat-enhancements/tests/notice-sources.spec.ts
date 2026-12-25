/** Compat and release checks project into the shared notice center. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { wrapDshContext } from '@monozx/dsh-compat'
import { compatStatus } from '../src/client/compat-status.ts'
import { noticeCenter } from '../src/client/notices/center.ts'
import { startNoticeSources } from '../src/client/notices/index.tsx'

type SourceContext = Parameters<typeof startNoticeSources>[0]

function contextWithVersion(version?: string): SourceContext {
  return {
    get: (name: string) => name === 'modules' && version !== undefined
      ? { manifest: { release: { version } } }
      : undefined,
  } as unknown as SourceContext
}

let disposers: Array<() => void> = []

function start(ctx: SourceContext): void {
  disposers.push(startNoticeSources(ctx, (key: string) => key))
}

beforeEach(() => {
  vi.useFakeTimers()
  noticeCenter.clear()
  compatStatus.reset()
})

afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
  noticeCenter.clear()
  compatStatus.reset()
  vi.useRealTimers()
})

describe('startNoticeSources', () => {
  it('aggregates compat issues into one sticky notice and removes it when resolved', async () => {
    start(contextWithVersion())
    compatStatus.update('shortcut', {
      phase: 'pending', requires: ['shortcuts'], missing: ['shortcuts'],
    })
    compatStatus.update('closed-history', {
      phase: 'disabled', requires: [], missing: [], reason: 'sidebarRight: method missing',
    })

    await vi.advanceTimersByTimeAsync(1499)
    expect(noticeCenter.getSnapshot()).toEqual([])
    await vi.advanceTimersByTimeAsync(1)

    const notices = noticeCenter.getSnapshot()
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({
      policy: 'sticky',
      tone: 'warning',
      message: 'unavailable',
      dismissible: true,
    })
    expect(notices[0]?.id).toContain('compat:')
    expect(notices[0]?.title).toContain('shortcut (pending): missing: shortcuts')
    expect(notices[0]?.title).toContain('closed-history (disabled): sidebarRight: method missing')

    compatStatus.update('shortcut', { phase: 'active', missing: [] })
    compatStatus.update('closed-history', { phase: 'active', missing: [] })
    expect(noticeCenter.getSnapshot()).toEqual([])
  })

  it('shows a version warning for an unsupported DSH release after the settle delay', async () => {
    start(contextWithVersion('0.4.0-alpha.1'))
    expect(noticeCenter.getSnapshot()).toEqual([])
    await vi.advanceTimersByTimeAsync(1499)
    expect(noticeCenter.getSnapshot()).toEqual([])
    await vi.advanceTimersByTimeAsync(1)

    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: 'dsh-version:0.4.0-alpha.1',
      policy: 'sticky',
      tone: 'warning',
      message: 'dshVersionUnsupported',
    })])
  })

  it('reads the release through the compat-wrapped context', async () => {
    const wrapped = wrapDshContext(contextWithVersion('0.4.0-alpha.1')) as unknown as SourceContext
    start(wrapped)
    await vi.advanceTimersByTimeAsync(1500)
    expect(noticeCenter.getSnapshot()).toEqual([expect.objectContaining({
      id: 'dsh-version:0.4.0-alpha.1',
    })])
  })

  it('does not warn for a supported or unadvertised DSH release', async () => {
    start(contextWithVersion('0.3.0-rc.2'))
    start(contextWithVersion())
    await vi.advanceTimersByTimeAsync(1600)
    expect(noticeCenter.getSnapshot()).toEqual([])
  })

  it('cleans up pending timers and emitted notices on dispose', async () => {
    start(contextWithVersion('0.4.0-alpha.1'))
    disposers.pop()?.()
    await vi.advanceTimersByTimeAsync(2000)
    expect(noticeCenter.getSnapshot()).toEqual([])
  })
})
