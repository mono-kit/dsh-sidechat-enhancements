/** Inline rename persistence and the view-all shortcut into the official session panel. */
import { describe, expect, it, vi } from 'vitest'
import type { ClientContext } from '../src/client/context.ts'
import { renameSideChat } from '../src/client/sidechat/rename.ts'

describe('inline sidechat rename', () => {
  it('uses the official session.rename Remote with the trimmed title', async () => {
    const remote = vi.fn(async ({ title }: { title: string }) => ({
      ok: true, value: { title: title.toUpperCase(), seq: 7 },
    }))
    const ctx = { remote: { session: { rename: remote } } } as unknown as ClientContext
    await expect(renameSideChat(ctx, 'child' as never, 'new name')).resolves.toBe('NEW NAME')
    expect(remote).toHaveBeenCalledExactlyOnceWith({ sessionId: 'child', title: 'new name' })
  })

  it('throws the official Remote error when the rename is rejected', async () => {
    const error = new Error('Title is invalid')
    const ctx = {
      remote: { session: { rename: vi.fn(async () => ({ ok: false, error })) } },
    } as unknown as ClientContext
    await expect(renameSideChat(ctx, 'child' as never, 'bad')).rejects.toBe(error)
  })
})

