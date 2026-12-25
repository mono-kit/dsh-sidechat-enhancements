/** Browser plugin: one bundle whose side-chat features probe and skip independently. */

import type { ClientContext, Disposer } from './context.ts';
import { NS, dictionaries } from './locales.ts';
import { installSidechatShortcutSetting } from './sidechat-shortcut-setting.ts';
import { startInstallGuideFeature } from './install-guide/index.ts';
import { evaluateCapabilities, formatCapabilityFailures, guardSync, methodsCheck } from '@monozx/capability-kit';
import './sidechat/tabs.module.css';

/** No optional service is required for this bundle to start. */
export const inject: string[] = [];

/**
 * Register each Client-side feature in its own Cordis injection scope.
 * Missing services keep that feature dormant; a present but changed API is
 * reported by its probe and skips only that feature.
 * @param ctx - Client root.
 * @returns a disposer placeholder; Cordis owns the child fibers and their effects.
 */
export function apply(ctx: ClientContext): Disposer {
  // Install guide: it owns the copy used by its UI, so its locale dependency is
  // required for this feature without blocking the shortcut feature.
  ctx.inject(['remote', 'slots', 'locale', 'sidebarRightTabs'], (featureCtx) => {
    const c = featureCtx as unknown as ClientContext;
    const report = evaluateCapabilities({
      remote: methodsCheck('remote', c.remote, ['$on']),
      slots: methodsCheck('slots', c.slots, ['inject', 'register']),
      locale: methodsCheck('locale', c.locale, ['register', 'bind']),
      sidebarRightTabs: methodsCheck('sidebarRightTabs', c.sidebarRightTabs, ['register']),
    });
    if (!report.supported) {
      c.logger.warn(`dsh-sidechat-enhancements: install guide skipped: ${formatCapabilityFailures(report)}`);
      return;
    }
    const mounted = guardSync(() => {
      for (const [locale, dictionary] of Object.entries(dictionaries)) {
        c.effect(() => c.locale.register(NS, locale, dictionary), `dsh-sidechat-enhancements: ${locale} copy`);
      }
      const t = c.locale.bind(NS);
      const disposeGuide = startInstallGuideFeature(c, t);
      c.effect(() => disposeGuide, 'dsh-sidechat-enhancements: install guide lifecycle');
    });
    if (!mounted.ok) {
      c.logger.warn(`dsh-sidechat-enhancements: install guide skipped: mount failed: ${mounted.error}`);
    }
  });

  // Shortcut migration: independent of remote, slots, locale and the guide.
  ctx.inject(['shortcuts'], (featureCtx) => {
    const c = featureCtx as unknown as ClientContext;
    const report = evaluateCapabilities({
      shortcuts: methodsCheck('shortcuts', c.shortcuts, ['edit', 'describeBinding']),
    });
    if (!report.supported) {
      c.logger.warn(`dsh-sidechat-enhancements: shortcut migration skipped: ${formatCapabilityFailures(report)}`);
      return;
    }
    const mounted = guardSync(() => installSidechatShortcutSetting(c));
    if (!mounted.ok) {
      c.logger.warn(`dsh-sidechat-enhancements: shortcut migration skipped: mount failed: ${mounted.error}`);
    }
  });

  // Right-sidebar sizing is a static CSS module; absent DOM anchors simply make
  // its selectors inert, so it has no runtime service contract to fail.
  return () => {};
}
