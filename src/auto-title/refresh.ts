/**
 * Sidechat title refresh with the fork-inherited history excluded.
 *
 * DSH's SessionTitleService currently feeds every eligible human message in
 * the Session log to the title provider. A sidechat is a seeded fork, so that
 * would include the main conversation's user messages. The plugin cannot pass
 * a message subset to the public refresh API, so it wraps the currently
 * registered provider for the duration of this Session's title input and
 * removes inherited messages before the provider sees them. The wrapper is
 * installed only in this plugin's Host scope and is restored on disposal.
 */
import type { Context, SessionTitleProvider, SessionTitleSnapshot } from '../../types'
import { lookupSessionTitleProvider, SessionTitleProviderStructureError } from './provider.ts'

/** The Host Session instance type accepted by `ctx.sessionTitle` (not the Client Session type). */
type HostSession = Parameters<Context['sessionTitle']['get']>[0]

/** Refresh API exposed to the Host half. */
export interface SideChatTitleRefresher {
  /**
   * Refresh one sidechat's title from its own first user input.
   * @param session - sidechat Session whose title should be refreshed.
   * @returns the latest accepted title snapshot, or undefined when no title was derived.
   * @throws {SessionTitleProviderStructureError} when the private provider structure is not recognized.
   */
  refresh(session: HostSession): Promise<SessionTitleSnapshot | undefined>

  /** Restore every wrapped provider's original `generate` method. */
  dispose(): void
}

/**
 * Create a title refresher that hides fork-inherited messages from the
 * registered title provider while refreshing a sidechat.
 * @param ctx - Host context carrying the Session title service.
 * @returns a refresher with its own cleanup function.
 */
export function createSideChatTitleRefresher(ctx: Context): SideChatTitleRefresher {
  const boundaries = new WeakMap<HostSession, number>()
  const wrappers = new Map<SessionTitleProvider, {
    readonly original: SessionTitleProvider['generate']
    readonly wrapped: SessionTitleProvider['generate']
  }>()

  const currentProvider = (): SessionTitleProvider | undefined => {
    const lookup = lookupSessionTitleProvider(ctx.sessionTitle)
    if (lookup.kind === 'unrecognized') {
      throw new SessionTitleProviderStructureError(lookup.reason)
    }
    return lookup.kind === 'provider' ? lookup.provider : undefined
  }

  const wrapCurrentProvider = (): SessionTitleProvider | undefined => {
    const provider = currentProvider()
    if (provider === undefined || wrappers.has(provider)) return provider
    const original = provider.generate
    const wrapped: SessionTitleProvider['generate'] = (request) => {
      const boundary = boundaries.get(request.session)
      if (boundary === undefined) return original.call(provider, request)
      return original.call(provider, {
        ...request,
        messages: request.messages.filter(message => message.seq >= boundary),
      })
    }
    provider.generate = wrapped
    wrappers.set(provider, { original, wrapped })
    return provider
  }

  return {
    async refresh(session: HostSession): Promise<SessionTitleSnapshot | undefined> {
      const provider = wrapCurrentProvider()
      if (provider === undefined) {
        // Never use the public fallback for a sidechat: it derives the title
        // from `titleInput.first`, which includes the fork-inherited prefix.
        // Without a provider there is no filtered way to name this Session, so
        // leave the official default title untouched.
        return undefined
      }
      boundaries.set(session, session.inheritedEventCount)
      try {
        const result = await ctx.sessionTitle.refresh(session)
        // An all-prompts provider would otherwise retitle this child on every
        // later message from the whole log. Pinning the successful title keeps
        // it anchored to the sidechat's own first message.
        if (provider.automatic === 'all-prompts' && result !== undefined) {
          ctx.sessionTitle.rename(session, result.title)
        }
        return result
      } finally {
        boundaries.delete(session)
      }
    },

    dispose() {
      for (const [provider, entry] of wrappers) {
        if (provider.generate === entry.wrapped) provider.generate = entry.original
      }
      wrappers.clear()
    },
  }
}
