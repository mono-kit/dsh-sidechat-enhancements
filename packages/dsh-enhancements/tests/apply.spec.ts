/** The manager client entry registers its slot only when its own APIs are present. */
import { describe, expect, it, vi } from 'vitest'
import type { ClientContext } from '../src/client/context.ts'
import { apply } from '../src/client/index.ts'

function fakeRoot(withSlots = true) {
  const locales: string[] = []
  const slots: Record<string, unknown>[] = []
  const ctx = {
    locale: {
      register: (_namespace: string, locale: string) => { locales.push(locale); return () => {} },
      bind: () => (key: string) => key,
    },
    slots: withSlots ? {
      inject: (_name: string, callback: () => () => void) => { callback(); return () => {} },
      register: (options: Record<string, unknown>) => { slots.push(options); return () => {} },
    } : undefined,
    effect: (callback: () => (() => void) | void) => { callback() },
    logger: { warn: vi.fn() },
    get: (name: string) => (ctx as unknown as Record<string, unknown>)[name],
    inject: (_deps: string[], callback: (child: unknown) => unknown) => {
      callback(ctx)
      return { dispose() {} }
    },
  } as unknown as ClientContext
  return { ctx, locales, slots }
}

describe('manager client apply', () => {
  it('registers copy and the bundle settings panel', () => {
    const { ctx, locales, slots } = fakeRoot()
    apply(ctx)
    expect(locales).toHaveLength(8)
    expect(slots).toHaveLength(1)
    expect(slots[0]).toMatchObject({ name: 'plugins.bundle.settings', id: 'monozx-enhancements-manager' })
  })

  it('skips the panel with a warning when slots are unavailable', () => {
    const { ctx, locales, slots } = fakeRoot(false)
    expect(() => apply(ctx)).not.toThrow()
    expect(locales).toEqual([])
    expect(slots).toEqual([])
    expect((ctx.logger.warn as unknown as ReturnType<typeof vi.fn>)).toHaveBeenCalledOnce()
  })
})
