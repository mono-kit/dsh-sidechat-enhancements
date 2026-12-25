/** Client feature mount functions shared by the generated compat file. */
import type { ClientContext } from './context.ts'
import { NS, dictionaries } from './locales.ts'
import { startInstallGuideFeature } from './install-guide/index.ts'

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
