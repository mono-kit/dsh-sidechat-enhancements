/**
 * Read the optional Session title provider without mistaking a changed DSH
 * internal for an absent provider.
 *
 * SessionTitleService exposes no public provider accessor in this DSH build.
 * Its compiled `registration` class field is present on the service even when
 * no provider is registered (undefined), so property presence distinguishes
 * "no provider" from an unsupported field shape.
 */
import type { Context, SessionTitleProvider } from '../../types'

/** Result of reading the Session title provider registration. */
export type SessionTitleProviderLookup =
  | { readonly kind: 'provider'; readonly provider: SessionTitleProvider }
  | { readonly kind: 'none' }
  | { readonly kind: 'unrecognized'; readonly reason: string }

/** The private provider structure this build depends on is missing or changed. */
export class SessionTitleProviderStructureError extends Error {
  override readonly name = 'SessionTitleProviderStructureError'

  /**
   * @param reason - what was expected but not found.
   */
  constructor(readonly reason: string) {
    super(`SessionTitleService provider registration is not recognized: ${reason}`)
  }
}

/** Whether a value has the provider face this bundle relies on. */
function isTitleProvider(value: unknown): value is SessionTitleProvider {
  if (value === null || typeof value !== 'object') return false
  const provider = value as Partial<Record<keyof SessionTitleProvider, unknown>>
  return typeof provider.id === 'string' && provider.id.length > 0
    && (provider.automatic === 'first-prompt' || provider.automatic === 'all-prompts')
    && typeof provider.generate === 'function'
}

/**
 * Classify the Session title provider registration.
 * @param service - the Host SessionTitleService instance.
 * @returns the active provider, a positive "no provider" result, or an unsupported-shape result.
 */
export function lookupSessionTitleProvider(service: Context['sessionTitle']): SessionTitleProviderLookup {
  try {
    if (!('registration' in service)) {
      return { kind: 'unrecognized', reason: 'the registration field is absent' }
    }
    const registration = (service as unknown as { readonly registration?: unknown }).registration
    if (registration === undefined) return { kind: 'none' }
    if (registration === null || typeof registration !== 'object') {
      return { kind: 'unrecognized', reason: 'registration is neither undefined nor an object' }
    }
    const record = registration as { readonly closing?: unknown; readonly provider?: unknown }
    // The title service treats a closing registration as absent; its public
    // refresh path then derives the deterministic fallback without a provider.
    if (record.closing === true) return { kind: 'none' }
    if (record.closing !== undefined && record.closing !== false) {
      return { kind: 'unrecognized', reason: 'registration.closing has an unexpected type' }
    }
    if (!isTitleProvider(record.provider)) {
      return { kind: 'unrecognized', reason: 'registration.provider has an unexpected shape' }
    }
    return { kind: 'provider', provider: record.provider }
  } catch (error) {
    return { kind: 'unrecognized', reason: error instanceof Error ? error.message : String(error) }
  }
}
