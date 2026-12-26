/** Client feature mount functions shared by the generated compat file. */
import type { ClientContext } from './context.ts'
import { NS, dictionaries } from './locales.ts'
import { startInstallGuideFeature } from './install-guide/index.ts'
import { CLOSED_HISTORY_NS, installClosedHistoryMenu } from './sidechat/closed-history-menu.tsx'
import { ACTIVITY_NS, startSidechatActivity } from './sidechat/activity-ui.tsx'

/**
 * Mount the install guide panel with its own localized copy scope.
 * @compat-feature install-guide
 */
export function mountInstallGuide(ctx: ClientContext): void {
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    ctx.effect(() => ctx.locale.register(NS, locale, dictionary), `dsh-sidechat-enhancements: ${locale} copy`)
  }
  const t = ctx.locale.bind(NS)
  const disposeGuide = startInstallGuideFeature(ctx, t)
  ctx.effect(() => disposeGuide, 'dsh-sidechat-enhancements: install guide lifecycle')
}

/**
 * Mount the right-sidebar plus-button closed-history popup with its own copy
 * scope, so it works even when the install-guide feature is unavailable.
 * @compat-feature closed-history
 */
export function mountClosedHistory(ctx: ClientContext): void {
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    ctx.effect(() => ctx.locale.register(CLOSED_HISTORY_NS, locale, dictionary), `dsh-sidechat-enhancements: closed-history ${locale} copy`)
  }
  const t = ctx.locale.bind(CLOSED_HISTORY_NS) as (key: string) => string
  installClosedHistoryMenu(ctx, t)
}

/**
 * Mount side-chat status on the left Session rows, side-chat tabs and the
 * right-sidebar add-tab trigger, with its own copy scope.
 * @compat-feature activity
 */
export function mountSidechatActivity(ctx: ClientContext): void {
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    ctx.effect(() => ctx.locale.register(ACTIVITY_NS, locale, dictionary), `dsh-sidechat-enhancements: activity ${locale} copy`)
  }
  const t = ctx.locale.bind(ACTIVITY_NS) as (key: string) => string
  startSidechatActivity(ctx, t)
}
