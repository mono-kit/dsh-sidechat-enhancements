/** The install-guide feature: one prompt per health issue, conditional entry, and clean teardown. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClientContext } from '../src/client/context.ts'
import { startInstallGuideFeature } from '../src/client/install-guide/index.ts'
import { officialSideChatHealth } from '../src/client/install-guide/health.ts'
import { officialSideChat } from '../src/client/install-guide/state.ts'
import { INSTALL_FEEDBACK_ID, noticeCenter } from '../src/client/notices/center.ts'
import { officialSideChatGuide } from '../src/client/install-guide/guide-state.ts'
import { OFFICIAL_PACKAGE, OFFICIAL_VERSION } from '../src/client/install-guide/state.ts'

type Bundle = { name: string; installed: boolean; enabled: boolean; version?: string; installTarget?: { spec: string; version: string } }
const disposers: (() => void)[] = []
const installNotice = () => noticeCenter.getSnapshot().find(notice => notice.id === INSTALL_FEEDBACK_ID)
const disabled: Bundle[] = [{
  name: OFFICIAL_PACKAGE, installed: true, enabled: false, version: OFFICIAL_VERSION,
  installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
}]

function featureHarness(initial: Bundle[], officialRemote = false) {
  const listBundles = vi.fn(async () => ({ ok: true as const, value: initial }))
  let manager: { listBundles: ReturnType<typeof vi.fn> } = { listBundles }
  let changed: (() => void) | undefined
  const slotOptions: Record<string, unknown>[] = []
  const guideDisposals: ReturnType<typeof vi.fn>[] = []
  const ctx = {
    get: (name: string) => name === 'remote.pluginManager'
      ? manager
      : name === 'remote.sidechat' && officialRemote ? {} : undefined,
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
  noticeCenter.clear()
})

afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('install-guide feature', () => {
  it('registers the panel, guide overlay and the guide-entry slot', () => {
    const h = featureHarness([])
    h.start()
    expect(h.slotOptions.map(slot => slot.name).sort()).toEqual([
      'plugins.bundle.config', 'shell.overlay', 'sidebar.right.tab.guide.entry',
    ])
    expect(h.slotOptions.find(slot => slot.name === 'shell.overlay')).toMatchObject({
      id: 'monozx-sidechat-enhancements.install-guide',
    })
  })

  it('shows the missing prompt once, and clicking it dismisses the toast and opens the guide', async () => {
    vi.useFakeTimers()
    const storage = memoryStorage()
    vi.stubGlobal('sessionStorage', storage)
    const h = featureHarness([])
    h.start()
    expect(installNotice()).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1500)

    const notice = installNotice()
    expect(notice?.message).toBe('installHint')
    expect(notice?.action?.label).toBe('installAction')
    notice?.action?.onClick()
    expect(officialSideChatGuide.getSnapshot()).toBe(true)
    expect(installNotice()).toBeUndefined()

    officialSideChatGuide.reset()
    h.fireChanged()
    await vi.advanceTimersByTimeAsync(0)
    expect(installNotice()).toBeUndefined()
  })

  it('does not prompt or register a guide entry for a newer supported official plugin', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('sessionStorage', memoryStorage())
    const newer: Bundle[] = [{
      name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.4.0-alpha.1',
      installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
    }]
    const h = featureHarness(newer, true)
    h.start()
    await vi.advanceTimersByTimeAsync(2000)
    expect(installNotice()).toBeUndefined()
    expect(officialSideChatHealth.getSnapshot()).toBeNull()
    expect(h.guideDisposals).toHaveLength(0)
  })

  it('can prompt again for a different issue during the same browser session', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('sessionStorage', memoryStorage())
    const h = featureHarness([])
    h.start()
    await vi.advanceTimersByTimeAsync(1500)
    expect(installNotice()?.message).toBe('installHint')
    noticeCenter.dismiss(INSTALL_FEEDBACK_ID)

    h.setManager({ listBundles: vi.fn(async () => ({ ok: true as const, value: disabled })) })
    h.fireChanged()
    await vi.advanceTimersByTimeAsync(0)
    expect(installNotice()?.message).toBe('installPromptDisabled')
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
