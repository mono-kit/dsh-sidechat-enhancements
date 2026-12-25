/** Browser plugin: one bundle whose side-chat features probe and skip independently. */

import type { ClientContext, Disposer } from './context.ts';
import { runCompat } from '@monozx/dsh-compat';
import { compat } from './compat.client.ts';
import { compatStatus } from './compat-status.ts';
import './sidechat/tabs.module.css';

/** No optional service is required for this bundle to start. */
export const inject: string[] = [];

/**
 * Mount each Client-side feature through the compatibility gate.
 * @param ctx - Client root.
 * @returns a disposer for the feature scopes.
 */
export function apply(ctx: ClientContext): Disposer {
  return runCompat(ctx, compat, { status: compatStatus });
}
