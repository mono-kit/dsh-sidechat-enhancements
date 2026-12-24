/** The install-guide feature: one prompt per health issue, conditional entry, and clean teardown. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClientContext } from '../src/client/context.ts'
import { startInstallGuideFeature } from '../src/client/install-guide/index.ts'
import { officialSideChatHealth } from '../src/client/install-guide/health.ts'
import { officialSideChat } from '../src/client/install-guide/state.ts'
import { sideChatNotices } from '../src/client/install-guide/notices.ts'
import { officialSideChatGuide } from '../src/client/install-guide/guide-state.ts'
import { OFFICIAL_PACKAGE, OFFICIAL_VERSION } from '../src/client/install-guide/state.ts'

type Bundle = { name: string; installed: boolean; enabled: boolean; version?: string; installTarget?: { spec: string; version: string } }
const disposers: (() => void)[] = []
const disabled: Bundle[] = [{
  name: OFFICIAL_PACKAGE, installed: true, enabled: false, version: OFFICIAL_VERSION,
  installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
}]

function featureHarness(initial: Bundle[]) {
  const listBundles = vi.fn(async () => ({ ok: true as const, value: initial }))
  let manager: { listBundles: ReturnType<typeof vi.fn> } = { listBundles }
  let changed: (() => void) | undefined
  const slotOptions: Record<string, unknown>[] = []
  const guideDisposals: ReturnType<typeof vi.fn>[] = []
  const ctx = {
    get: (name: string) => name === 'remote.pluginManager' ? manager : undefined,
    remote: { $on: (_event: string, listener: () => void) => { changed = listener; return () => {} } },
    on: () => () => {},
    sidebarRightTabs: { register: () => { const dispose = vi.fn(); guideDisposals.push(dispose); return dispose } },
    slots: { inject: (_key: string, callback: () => () => void) => { callback(); return () => {} },
      register: (options: Record<string, unknown>) => { slotOptions.push(options); return () => {} } },
    effect: (callback: () => (() => void) | void) => { callback() },
    logger: { warn: vi.fn() },
  } as unknown as ClientContext
  return {
    ctx,
    listBundles,
    start: () => { const dispose = startInstallGuideFeature(ctx, key => key); disposers.push(dispose); return dispose },
    setManager: (next: typeof manager) => { manager = next },
    fireChanged: () => { changed?.() },
    guideDisposals,
    slotOptions,
  }
}

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
    clear: () => { values.clear() },
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() { return values.size },
  }
}

beforeEach(() => {
  officialSideChat.reset()
  officialSideChatHealth.reset()
  officialSideChatGuide.reset()
  sideChatNotices.dismiss()
})

afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('install-guide feature', () => {
  it('registers the panel, toast, guide overlay and the guide-entry slot', () => {
    const h = featureHarness([])
    h.start()
    expect(h.slotOptions.map(slot => slot.name).sort()).toEqual([
      'plugins.bundle.config', 'shell.overlay', 'shell.overlay', 'sidebar.right.tab.guide.entry',
    ])
    expect(h.slotOptions.find(slot => slot.name === 'shell.overlay' && slot.id !== 'monozx-sidechat-enhancements.toast')).toMatchObject({
      id: 'monozx-sidechat-enhancements.install-guide',
    })
  })

  it('shows the missing prompt once, and clicking it dismisses the toast and opens the guide', async () => {
    vi.useFakeTimers()
    const storage = memoryStorage()
    vi.stubGlobal('sessionStorage', storage)
    const h = featureHarness([])
    h.start()
    expect(sideChatNotices.getSnapshot()).toBeNull()
    await vi.advanceTimersByTimeAsync(1500)

    const notice = sideChatNotices.getSnapshot()
    expect(notice?.text).toBe('installHint')
    expect(notice?.action?.label).toBe('installAction')
    notice?.action?.onClick()
    expect(officialSideChatGuide.getSnapshot()).toBe(true)
    expect(sideChatNotices.getSnapshot()).toBeNull()

    officialSideChatGuide.reset()
    h.fireChanged()
    await vi.advanceTimersByTimeAsync(0)
    expect(sideChatNotices.getSnapshot()).toBeNull()
  })

  it('can prompt again for a different issue during the same browser session', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('sessionStorage', memoryStorage())
    const h = featureHarness([])
    h.start()
    await vi.advanceTimersByTimeAsync(1500)
    expect(sideChatNotices.getSnapshot()?.text).toBe('installHint')
    sideChatNotices.dismiss()

    h.setManager({ listBundles: vi.fn(async () => ({ ok: true as const, value: disabled })) })
    h.fireChanged()
    await vi.advanceTimersByTimeAsync(0)
    expect(sideChatNotices.getSnapshot()?.text).toBe('installPromptDisabled')
  })

  it('registers the Start-page guide tab only while an issue exists', () => {
    const h = featureHarness([])
    h.start()
    expect(h.guideDisposals).toHaveLength(0)

    officialSideChatHealth.set('disabled')
    expect(h.guideDisposals).toHaveLength(1)
    officialSideChatHealth.set(null)
    expect(h.guideDisposals[0]).toHaveBeenCalledOnce()
    officialSideChatHealth.set('outdated')
    expect(h.guideDisposals).toHaveLength(2)
  })

  it('does not run delayed health checks after dispose', async () => {
    vi.useFakeTimers()
    const h = featureHarness([])
    const dispose = h.start()
    await vi.advanceTimersByTimeAsync(1500)
    expect(h.listBundles).toHaveBeenCalledOnce()

    h.fireChanged()
    await vi.advanceTimersByTimeAsync(0)
    expect(h.listBundles).toHaveBeenCalledTimes(2)
    dispose()
    await vi.advanceTimersByTimeAsync(2000)
    expect(h.listBundles).toHaveBeenCalledTimes(2)
  })
})
