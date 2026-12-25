/**
 * Presence of the official Side chat Remote on a compat-filtered Client
 * context. The compat wrapper returns `undefined` for a missing namespace or
 * one whose method shape does not match, so feature code only reads this
 * boolean instead of probing the namespace itself.
 */
import type { ClientContext } from './context.ts'

/**
 * Whether the official Side chat Remote is available on this context.
 * @param ctx - Client context, normally wrapped by the compat gate.
 * @returns true when the namespace exists and passed the compat shape check.
 */
export function hasOfficialSideChatRemote(ctx: Pick<ClientContext, 'get'>): boolean {
  return ctx.get('remote.sidechat') !== undefined
}
