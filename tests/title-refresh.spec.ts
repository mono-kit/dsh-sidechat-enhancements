/** Host title refresh must see a sidechat's own messages, never its fork-inherited main history. */
import { describe, expect, it, vi } from 'vitest'
import type { Context } from '../types'
import { createSideChatTitleRefresher } from '../src/auto-title/refresh.ts'
import { SessionTitleProviderStructureError } from '../src/auto-title/provider.ts'

interface Message { seq: number; text: string }
const ALL_MESSAGES: readonly Message[] = [
  { seq: 1, text: 'main conversation input' },
  { seq: 2, text: 'main conversation follow-up' },
  { seq: 4, text: 'side conversation input' },
  { seq: 5, text: 'later side input' },
]

/** Fake the title service's provider invocation without depending on its state machine. */
function fixture(automatic: 'first-prompt' | 'all-prompts' = 'first-prompt') {
  const seen: { session: unknown; messages: readonly Message[]; extra?: string }[] = []
  const original = vi.fn(async (request: { session: unknown; messages: readonly Message[]; extra?: string }) => {
    seen.push(request)
    const first = request.messages[0]
    return { title: 'Side input title', messageSeqs: first === undefined ? [] : [first.seq], ...(first === undefined ? { failed: true } : {}) }
  })
  const provider = { id: `${automatic}-test`, automatic, generate: original }
  const refresh = vi.fn(async (session: unknown) => {
    const result = await provider.generate({ session, messages: ALL_MESSAGES, extra: 'kept' })
    return { title: result.title, source: { kind: 'provider' } }
  })
  const rename = vi.fn()
  const ctx = {
    sessionTitle: { registration: { provider }, refresh, rename },
  } as unknown as Context
  return { ctx, provider, original, refresh, rename, seen }
}

describe('sidechat title input boundary', () => {
  it('passes only messages after inheritedEventCount to the provider, preserving the rest of its request', async () => {
    const { ctx, seen, original } = fixture()
    const session = { inheritedEventCount: 4 }
    const refresher = createSideChatTitleRefresher(ctx)
    await refresher.refresh(session as never)

    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({
      session,
      messages: [
        { seq: 4, text: 'side conversation input' },
        { seq: 5, text: 'later side input' },
      ],
      extra: 'kept',
    })
    expect(original).toHaveBeenCalledOnce()
    refresher.dispose()
  })

  it('does not filter provider calls for a different session while a boundary is active', async () => {
    const { ctx, seen, refresh, provider } = fixture()
    const target = { inheritedEventCount: 4 }
    const other = { inheritedEventCount: 0 }
    refresh.mockImplementationOnce(async (session: unknown) => {
      await provider.generate({ session, messages: ALL_MESSAGES })
      await provider.generate({ session: other, messages: ALL_MESSAGES })
      return { title: 'Side input title', source: { kind: 'provider' } }
    })
    const refresher = createSideChatTitleRefresher(ctx)
    await refresher.refresh(target as never)
    expect(seen.map(request => request.messages === ALL_MESSAGES)).toEqual([false, true])
    expect(seen[0]?.messages).toEqual(ALL_MESSAGES.slice(2))
    expect(seen[1]?.messages).toBe(ALL_MESSAGES)
    refresher.dispose()
  })

  it('stops filtering the target session after the refresh settles and restores the provider on dispose', async () => {
    const { ctx, provider, original, seen } = fixture()
    const session = { inheritedEventCount: 4 }
    const refresher = createSideChatTitleRefresher(ctx)
    await refresher.refresh(session as never)
    expect(provider.generate).not.toBe(original)
    await provider.generate({ session, messages: ALL_MESSAGES })
    expect(seen.at(-1)?.messages).toBe(ALL_MESSAGES)
    refresher.dispose()
    expect(provider.generate).toBe(original)
  })

  it('removes the boundary even when refresh rejects, without leaving the provider permanently filtered', async () => {
    const { ctx, provider, refresh, seen } = fixture()
    refresh.mockRejectedValueOnce(new Error('provider failed'))
    const refresher = createSideChatTitleRefresher(ctx)
    await expect(refresher.refresh({ inheritedEventCount: 4 } as never)).rejects.toThrow('provider failed')
    await provider.generate({ session: { inheritedEventCount: 4 }, messages: ALL_MESSAGES })
    expect(seen.at(-1)?.messages).toBe(ALL_MESSAGES)
    refresher.dispose()
  })

  it('pins an all-prompts result with the same title', async () => {
    const { ctx, rename, refresh } = fixture('all-prompts')
    refresh.mockResolvedValueOnce({ title: 'Side input title', source: { kind: 'provider' } })
    const refresher = createSideChatTitleRefresher(ctx)
    const session = { inheritedEventCount: 4 }
    await refresher.refresh(session as never)
    expect(rename).toHaveBeenCalledWith(session, 'Side input title')
    refresher.dispose()
  })

  it('does not pin a first-prompt result', async () => {
    const { ctx, rename } = fixture('first-prompt')
    const refresher = createSideChatTitleRefresher(ctx)
    await refresher.refresh({ inheritedEventCount: 4 } as never)
    expect(rename).not.toHaveBeenCalled()
    refresher.dispose()
  })
})

describe('title provider registration lookup', () => {
  it('does not mistake a missing registration field for an absent provider', async () => {
    const { ctx, refresh } = fixture()
    delete (ctx.sessionTitle as unknown as { registration?: unknown }).registration
    const refresher = createSideChatTitleRefresher(ctx)
    await expect(refresher.refresh({ inheritedEventCount: 4 } as never))
      .rejects.toBeInstanceOf(SessionTitleProviderStructureError)
    expect(refresh).not.toHaveBeenCalled()
    refresher.dispose()
  })

  it('does not treat a malformed provider registration as an absent provider', async () => {
    const { ctx, refresh } = fixture()
    const sessionTitle = ctx.sessionTitle as unknown as { registration: unknown }
    sessionTitle.registration = { provider: { id: 'broken', automatic: 'first-prompt', generate: 'not-a-function' } }
    const refresher = createSideChatTitleRefresher(ctx)
    await expect(refresher.refresh({ inheritedEventCount: 4 } as never))
      .rejects.toBeInstanceOf(SessionTitleProviderStructureError)
    expect(refresh).not.toHaveBeenCalled()
    refresher.dispose()
  })

  it('leaves the title untouched without a provider instead of using the inherited-log fallback', async () => {
    const { ctx, refresh } = fixture()
    ;(ctx.sessionTitle as unknown as { registration: unknown }).registration = undefined
    const refresher = createSideChatTitleRefresher(ctx)
    const session = { inheritedEventCount: 4 }
    await expect(refresher.refresh(session as never)).resolves.toBeUndefined()
    expect(refresh).not.toHaveBeenCalled()
    refresher.dispose()
  })

  it('treats a closing provider registration as no active provider and does not use the public fallback', async () => {
    const { ctx, refresh } = fixture()
    const sessionTitle = ctx.sessionTitle as unknown as { registration: unknown }
    sessionTitle.registration = { provider: (sessionTitle.registration as { provider: unknown }).provider, closing: true }
    const refresher = createSideChatTitleRefresher(ctx)
    const session = { inheritedEventCount: 4 }
    await expect(refresher.refresh(session as never)).resolves.toBeUndefined()
    expect(refresh).not.toHaveBeenCalled()
    refresher.dispose()
  })
})
