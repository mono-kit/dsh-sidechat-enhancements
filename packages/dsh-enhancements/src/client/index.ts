/** Browser plugin: management panel for the repository's independent enhancement bundles. */

import type { ClientContext } from './context.ts'
import { runCompat } from '@monozx/dsh-compat'
import { compat } from './compat.client.ts'

/** No optional service is required for this bundle to start; the gate handles them. */
export const inject: string[] = []

/**
 * Mount the manager panel through the compatibility gate.
 * @param ctx - Client root.
 * @returns a disposer for the feature scopes.
 */
export function apply(ctx: ClientContext): () => void {
  return runCompat(ctx, compat)
}

export { MANAGER_PACKAGE } from '../types.ts'
