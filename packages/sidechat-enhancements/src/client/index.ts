/** Browser plugin: automatic side-chat titles and official-plugin status. */

import type { ClientContext, Disposer } from './context.ts';
import { NS, dictionaries } from './locales.ts';
import { installSidechatShortcutSetting } from './sidechat-shortcut-setting.ts';
import { startInstallGuideFeature } from './install-guide/index.ts';
import './sidechat/tabs.module.css';

/** Services required before this bundle's UI can mount. */
export const inject = [
  'remote',
  'remote:session',
  'slots',
  'locale',
  'sidebarRight',
  'sidebarRightTabs',
  'shortcuts',
  'contextMenus',
];

/**
 * Register the bundle's copy, the install guide feature and the remaining
 * side-chat enhancements.
 * @param ctx - Client root.
 * @returns the disposer for the guide feature's timers.
 */
export async function apply(ctx: ClientContext): Promise<Disposer> {
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    ctx.effect(() => ctx.locale.register(NS, locale, dictionary), `side-chat: ${locale} copy`);
  }
  const t = ctx.locale.bind(NS);
  const disposeGuide = startInstallGuideFeature(ctx, t);
  installSidechatShortcutSetting(ctx);
  return disposeGuide;
}
