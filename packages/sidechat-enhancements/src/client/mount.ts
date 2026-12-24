/** Client contributions that are not part of the official-plugin installation guide. */

import type { ClientContext } from './context.ts';
import { SideChatAddTabMenu } from './sidechat/add-tab-menu.tsx';
import './sidechat/tabs.module.css';

/**
 * Register the remaining side-chat enhancements: the closed-sidechat add-menu
 * rows and the wider right-sidebar tab chips. The official-plugin install
 * guide is mounted separately by its own feature module.
 * @param ctx - Client root carrying slots and the right sidebar.
 */
export function mountSideChatEnhancements(ctx: ClientContext, t: (key: string) => string): void {
  ctx.effect(() => ctx.slots.inject('sidebar.right.tab.add.actions', () => ctx.slots.register({
    name: 'sidebar.right.tab.add.actions',
    id: 'sidechat.closed-history',
    order: 10,
    inject: () => ({ ctx, t }),
  }, SideChatAddTabMenu)), 'side-chat: closed sidechat menu rows');
}
