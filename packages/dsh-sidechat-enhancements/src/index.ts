/**
 * Host half of the Side chat enhancements bundle.
 *
 * Business modules are plain DSH functions. This entry only hands the plugin
 * context to the compatibility gate with the single feature registration.
 */
import type { Context } from '../types'
import { runCompat } from '@monozx/dsh-compat'
import { compat } from './compat.host.ts'

/**
 * Mount each Host-side feature independently through the compatibility gate.
 * @param ctx - Host root.
 * @returns a disposer for the feature scopes.
 */
export function apply(ctx: Context): () => void {
  return runCompat(ctx, compat)
}
