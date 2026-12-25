/** Client feature mount functions shared by the generated compat file. */
import type { ClientContext } from './context.ts'
import { NS, dictionaries } from './locales.ts'
import { EnhancementManagerPanel } from './manager/Panel.tsx'

/**
 * Register the manager's localized copy and its Plugins-page settings panel.
 * @compat-feature manager-panel
 */
export function mountManager(ctx: ClientContext): void {
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    ctx.effect(() => ctx.locale.register(NS, locale, dictionary), `dsh-enhancements: ${locale} copy`)
  }
  const t = ctx.locale.bind(NS)
  ctx.effect(() => ctx.slots.inject('plugins.bundle.settings', () => ctx.slots.register({
    name: 'plugins.bundle.settings',
    id: 'monozx-enhancements-manager',
    order: 100,
    label: () => t('heading'),
    inject: () => ({ ctx, t }),
  }, EnhancementManagerPanel)), 'dsh-enhancements: manager panel')
}
