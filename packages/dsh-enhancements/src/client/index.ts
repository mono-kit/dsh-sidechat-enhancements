/** Browser plugin: management panel for the repository's independent enhancement bundles. */

import type { ClientContext } from './context.ts'
import { NS, dictionaries } from './locales.ts'
import { EnhancementManagerPanel } from './manager/Panel.tsx'
import { MANAGER_PACKAGE } from '../types.ts'
import { evaluateCapabilities, formatCapabilityFailures, guardSync, methodsCheck } from '@monozx/capability-kit'

/** Services this panel needs. Plugin Manager itself is read optionally at runtime. */
export const inject = ['slots', 'locale']

/**
 * Register manager copy and its Plugins-page settings panel.
 * @param ctx - Client root.
 * @returns a disposer for the registrations.
 */
export function apply(ctx: ClientContext): () => void {
  const report = evaluateCapabilities({
    slots: methodsCheck('slots', ctx.slots, ['inject', 'register']),
    locale: methodsCheck('locale', ctx.locale, ['register', 'bind']),
  })
  if (!report.supported) {
    ctx.logger.warn(`dsh-enhancements: manager panel skipped: ${formatCapabilityFailures(report)}`)
    return () => {}
  }
  const mounted = guardSync(() => {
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
    return () => {}
  })
  if (!mounted.ok) {
    ctx.logger.warn(`dsh-enhancements: manager panel skipped: mount failed: ${mounted.error}`)
    return () => {}
  }
  return mounted.value
}

export { MANAGER_PACKAGE }
