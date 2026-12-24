/** apply registers copy and the remaining shell UI, and tracks official availability. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apply } from '../src/client/index.ts'
import { officialSideChat } from '../src/client/install-guide/state.ts'
import { officialSideChatGuide } from '../src/client/install-guide/guide-state.ts'
import { officialSideChatHealth } from '../src/client/install-guide/health.ts'
import { sideChatNotices } from '../src/client/install-guide/notices.ts'
import type { ClientContext } from '../src/client/context.ts'

/** Build a fake root with the minimal services that apply consumes. */
function fakeRoot(hasOfficial = true): {
  readonly ctx: ClientContext
  readonly registeredLocales: string[]
  readonly slotOptions: Readonly<Record<string, unknown>>[]
  readonly disposeRemote: ReturnType<typeof vi.fn>
  readonly onConnectionReset: ReturnType<typeof vi.fn>
} {
  const registeredLocales: string[] = []
  const slotOptions: Record<string, unknown>[] = []
  const disposeRemote = vi.fn(() => () => {})
  const onConnectionReset = vi.fn((_event: string, _listener: () => void) => () => {})
  const ctx = {
    get: (name: string) => name === 'remote.sidechat' ? (hasOfficial ? {} : undefined) : undefined,
    remote: { $on: disposeRemote },
    sidebarRightTabs: { register: () => () => {} },
    slots: {
      inject: (_key: string, callback: () => () => void) => {
        callback()
        return () => {}
      },
      register: (options: Record<string, unknown>) => {
        slotOptions.push(options)
        return () => {}
      },
    },
    locale: {
      register: (_namespace: string, locale: string) => {
        registeredLocales.push(locale)
        return () => {}
      },
      bind: () => (key: string) => key,
    },
    effect: (callback: () => (() => void) | void) => { callback() },
    on: onConnectionReset,
    logger: { warn: vi.fn() },
  } as unknown as ClientContext
  return { ctx, registeredLocales, slotOptions, disposeRemote, onConnectionReset }
}

beforeEach(() => {
  officialSideChat.reset()
  officialSideChatGuide.reset()
  officialSideChatHealth.reset()
  sideChatNotices.dismiss()
})

describe('apply', () => {
  it('mounts the guide, add-menu and guide-entry surfaces while the official plugin is absent', async () => {
    const { ctx, slotOptions } = fakeRoot(false)
    const dispose = await apply(ctx)
    expect(slotOptions.map(slot => slot.name).sort()).toEqual(['plugins.bundle.config', 'shell.overlay', 'shell.overlay', 'sidebar.right.tab.add.actions', 'sidebar.right.tab.guide.entry'])
    await dispose()
  })

  it('registers every locale dictionary and marks the official Remote available', async () => {
    const { ctx, registeredLocales, disposeRemote, onConnectionReset } = fakeRoot()
    const dispose = await apply(ctx)
    expect(registeredLocales).toEqual(['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'])
    expect(disposeRemote).toHaveBeenCalledWith('plugin-manager/changed', expect.any(Function))
    expect(onConnectionReset).toHaveBeenCalledWith('connection/reset', expect.any(Function))
    expect(officialSideChat.getSnapshot().status).toBe('available')
    await dispose()
  })
})
