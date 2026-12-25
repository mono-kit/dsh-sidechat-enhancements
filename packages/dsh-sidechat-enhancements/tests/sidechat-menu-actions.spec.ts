/** Reuse of the official sidechat Archive action from an add-tab menu row. */
import { describe, expect, it, vi } from 'vitest'
import type { ClientContext } from '../src/client/context.ts'
import { archiveSideChatFromMenu } from '../src/client/sidechat/menu-actions.ts'

const target = {
  kind: 'sidechat',
  value: { sessionId: 'child', title: 'stored title', displayTitle: 'Shown title' },
} as never

function menuContext(actions: readonly { id: string; disabled?: boolean }[], ready = Promise.resolve()) {
  const select = vi.fn()
  const dispose = vi.fn()
  const contextMenus = {
    resolve: vi.fn(() => ({
      ready,
      source: { getSnapshot: () => actions },
      select,
      dispose,
    })),
  }
  return { ctx: { contextMenus } as unknown as ClientContext, contextMenus, select, dispose }
}

describe('add-menu archive action', () => {
  it('selects only the official sidechat Archive action', async () => {
    const h = menuContext([
      { id: 'sidechat.rename/rename' },
      { id: 'sidechat.archive/archive' },
    ])
    await expect(archiveSideChatFromMenu(h.ctx, target)).resolves.toBe(true)
    expect(h.contextMenus.resolve).toHaveBeenCalledWith(target)
    expect(h.select).toHaveBeenCalledExactlyOnceWith('sidechat.archive/archive')
    expect(h.dispose).not.toHaveBeenCalled()
  })

  it.each([
    { actions: [{ id: 'sidechat.rename/rename' }] },
    { actions: [{ id: 'sidechat.archive/archive', disabled: true }] },
  ])('disposes and reports unavailable when Archive is missing or disabled', async ({ actions }) => {
    const h = menuContext(actions)
    await expect(archiveSideChatFromMenu(h.ctx, target)).resolves.toBe(false)
    expect(h.select).not.toHaveBeenCalled()
    expect(h.dispose).toHaveBeenCalledOnce()
  })

  it('disposes the resolution when setup fails', async () => {
    const h = menuContext([], Promise.reject(new Error('resolution failed')))
    await expect(archiveSideChatFromMenu(h.ctx, target)).rejects.toThrow('resolution failed')
    expect(h.dispose).toHaveBeenCalledOnce()
    expect(h.select).not.toHaveBeenCalled()
  })

  it('returns false when the context-menu service is absent', async () => {
    await expect(archiveSideChatFromMenu({} as ClientContext, target)).resolves.toBe(false)
  })
})
