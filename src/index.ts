/**
 * Host half of the Side chat enhancements bundle.
 *
 * The automatic-title feature is a self-contained Host module; this entry
 * only declares its service requirement and mounts it.
 */

import type { Context } from '../types'
import { applySideChatAutoTitle } from './auto-title/index.ts'

/** Services required before the Host half runs. */
export const inject = ['sessionTitle']

/**
 * Mount the Host's side-chat enhancements.
 * @param ctx - Host context carrying the title service and event bus.
 */
export function apply(ctx: Context): void {
  applySideChatAutoTitle(ctx)
}
