/** Host behavior: title a default-titled sidechat once, on its first human input. */
import { describe, expect, it, vi } from 'vitest'
import { apply } from '../src/index.ts'

type HostContext = Parameters<typeof apply>[0]
type SourceKind = 'user' | 'provider' | 'model'
interface FakeTitle { title: string; source: { kind: SourceKind } }
interface FakeSession { id: string; header: { origin?: string }; inheritedEventCount: number }
interface FakeMessage {
  type: string
  data?: {
    source?: { kind: string }
    content?: readonly { type: string; text?: string }[]
  }
}

const HUMAN_TEXT = {
  type: 'user/message',
  data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Name this side conversation' }] },
} as const

const REQUEST_HEADER = { type: 'request/header' } as const

/** Register the Host listener with a small title-service stand-in. */
function fakeHost(title: FakeTitle | undefined) {
  const warn = vi.fn()
  const listeners: ((session: FakeSession, event: FakeMessage) => void)[] = []
  let current = title
  const refresh = vi.fn(async () => {
    current = { title: 'Generated title', source: { kind: 'provider' } }
    return current
  })
  const provider = {
    id: 'test-title-provider',
    automatic: 'first-prompt' as const,
    generate: async () => ({ title: 'Generated title', messageSeqs: [1] }),
  }
  const rename = vi.fn()
  const ctx = {
    // The real SessionTitleService has this class field even when no provider
    // is registered. Tests that need the no-provider state clear it.
    sessionTitle: { registration: { provider }, get: () => current, refresh, rename },
    logger: { warn },
    on: (_event: string, listener: (session: FakeSession, event: FakeMessage) => void) => {
      listeners.push(listener)
      return () => {}
    },
    effect: (callback: () => (() => void) | void) => { callback() },
    inject: (_deps: string[], callback: (ctx: unknown) => void) => {
      if (ctx.sessionTitle !== undefined) callback(ctx)
      return { dispose() {} }
    },
  } as unknown as HostContext
  return {
    ctx,
    refresh,
    rename,
    warn,
    emit: (session: FakeSession, event: FakeMessage) => {
      for (const listener of listeners) listener(session, event)
    },
  }
}

const SIDECHAT: FakeSession = { id: 'child', header: { origin: 'side' }, inheritedEventCount: 0 }
const settle = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 0))

/** Deliver one eligible human message and the request header that follows it. */
function submitText(host: ReturnType<typeof fakeHost>, session: FakeSession = SIDECHAT): void {
  host.emit(session, HUMAN_TEXT)
  host.emit(session, REQUEST_HEADER)
}

describe('sidechat title trigger', () => {
  it('asks for one refresh on the first text message from a human in a default-titled sidechat', () => {
    const host = fakeHost({ title: '侧边对话 (1)', source: { kind: 'user' } })
    apply(host.ctx)
    submitText(host)
    expect(host.refresh).toHaveBeenCalledExactlyOnceWith(SIDECHAT)
    submitText(host)
    expect(host.refresh).toHaveBeenCalledOnce()
  })

  it('waits for the request header after the text message before refreshing', () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    apply(host.ctx)
    host.emit(SIDECHAT, HUMAN_TEXT)
    expect(host.refresh).not.toHaveBeenCalled()
    host.emit(SIDECHAT, REQUEST_HEADER)
    expect(host.refresh).toHaveBeenCalledOnce()
  })

  it('ignores a request header with no eligible message before it', () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    apply(host.ctx)
    host.emit(SIDECHAT, REQUEST_HEADER)
    expect(host.refresh).not.toHaveBeenCalled()
  })

  it('does not refresh when the title stops being the official default before the request header', () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    apply(host.ctx)
    host.emit(SIDECHAT, HUMAN_TEXT)
    ;(host.ctx.sessionTitle as unknown as { get: () => FakeTitle }).get = () => ({
      title: 'User title', source: { kind: 'user' },
    })
    host.emit(SIDECHAT, REQUEST_HEADER)
    expect(host.refresh).not.toHaveBeenCalled()
  })

  it('keeps waiting for the first message that has title-eligible text', () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    apply(host.ctx)
    host.emit(SIDECHAT, { type: 'user/message', data: { source: { kind: 'user' }, content: [] } })
    host.emit(SIDECHAT, { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '  ' }] } })
    host.emit(SIDECHAT, REQUEST_HEADER)
    expect(host.refresh).not.toHaveBeenCalled()
    submitText(host)
    expect(host.refresh).toHaveBeenCalledOnce()
  })

  it('ignores non-human user-role messages and all other events', () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    apply(host.ctx)
    host.emit(SIDECHAT, { type: 'assistant/message' })
    host.emit(SIDECHAT, {
      type: 'user/message', data: { source: { kind: 'system' }, content: [{ type: 'text', text: 'injected' }] },
    })
    host.emit(SIDECHAT, REQUEST_HEADER)
    expect(host.refresh).not.toHaveBeenCalled()
    submitText(host)
    expect(host.refresh).toHaveBeenCalledOnce()
  })

  it('only touches default user-titled sidechat sessions', () => {
    const main = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    apply(main.ctx)
    submitText(main, { id: 'main', header: {}, inheritedEventCount: 0 })
    expect(main.refresh).not.toHaveBeenCalled()

    const providerTitle = fakeHost({ title: 'Side conversation', source: { kind: 'provider' } })
    apply(providerTitle.ctx)
    submitText(providerTitle)
    expect(providerTitle.refresh).not.toHaveBeenCalled()

    const renamed = fakeHost({ title: 'My chat', source: { kind: 'user' } })
    apply(renamed.ctx)
    submitText(renamed)
    expect(renamed.refresh).not.toHaveBeenCalled()
  })

  it('waits for a user message when the default title already exists', () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    apply(host.ctx)
    host.emit(SIDECHAT, { type: 'session/title' })
    expect(host.refresh).not.toHaveBeenCalled()
    submitText(host)
    expect(host.refresh).toHaveBeenCalledOnce()
  })

  it('retries a failed refresh on the next textual human message', async () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    host.refresh.mockRejectedValueOnce(new Error('provider unavailable'))
    apply(host.ctx)
    submitText(host)
    await settle()
    expect(host.refresh).toHaveBeenCalledOnce()
    expect(host.warn.mock.calls[0]?.[0]).toContain('attempt 1/3')
    submitText(host)
    await settle()
    expect(host.refresh).toHaveBeenCalledTimes(2)
    submitText(host)
    await settle()
    expect(host.refresh).toHaveBeenCalledTimes(2)
  })

  it('gives up after three failed refresh attempts', async () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    host.refresh.mockRejectedValue(new Error('provider unavailable'))
    apply(host.ctx)
    for (const attempt of [1, 2, 3]) {
      submitText(host)
      await settle()
      expect(host.refresh).toHaveBeenCalledTimes(attempt)
    }
    submitText(host)
    await settle()
    expect(host.refresh).toHaveBeenCalledTimes(3)
    expect(host.warn.mock.calls[2]?.[0]).toContain('giving up')
  })

  it('skips at startup without listening when the private structure is missing', async () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    delete (host.ctx.sessionTitle as unknown as { registration?: unknown }).registration
    apply(host.ctx)
    submitText(host)
    await settle()
    expect(host.refresh).not.toHaveBeenCalled()
    expect(host.warn).toHaveBeenCalledOnce()
    expect(host.warn.mock.calls[0]?.[0]).toContain('auto-title disabled: sessionTitle: SessionTitleService provider registration is not recognized: the registration field is absent')
    submitText(host)
    await settle()
    expect(host.refresh).not.toHaveBeenCalled()
    expect(host.warn).toHaveBeenCalledOnce()
  })

  it('does not use the public fallback when no provider is registered, and tries again after one appears', async () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    const sessionTitle = host.ctx.sessionTitle as unknown as { registration: unknown }
    const provider = (sessionTitle.registration as { provider: unknown }).provider
    sessionTitle.registration = undefined
    apply(host.ctx)

    submitText(host)
    await settle()
    expect(host.refresh).not.toHaveBeenCalled()
    expect(host.warn).not.toHaveBeenCalled()

    sessionTitle.registration = { provider }
    submitText(host)
    expect(host.refresh).toHaveBeenCalledOnce()
  })

  it('uses a provider that appears between the message and its request header', () => {
    const host = fakeHost({ title: 'Side conversation', source: { kind: 'user' } })
    const sessionTitle = host.ctx.sessionTitle as unknown as { registration: unknown }
    const provider = (sessionTitle.registration as { provider: unknown }).provider
    sessionTitle.registration = undefined
    apply(host.ctx)

    host.emit(SIDECHAT, HUMAN_TEXT)
    sessionTitle.registration = { provider }
    host.emit(SIDECHAT, REQUEST_HEADER)
    expect(host.refresh).toHaveBeenCalledOnce()
  })
})
