/**
 * Host half of the Side chat enhancements bundle.
 *
 * DSH mounts this one Host row on every version. The automatic-title feature is
 * acquired through its own Cordis injection and probed before mounting, so an
 * incompatible Session title API skips only that feature.
 */
import type { Context } from '../types'
import { evaluateCapabilities, formatCapabilityFailures, guardSync, methodsCheck } from '@monozx/capability-kit'
import { applySideChatAutoTitle } from './auto-title/index.ts'
import { lookupSessionTitleProvider } from './auto-title/provider.ts'

/**
 * Mount each Host-side feature independently.
 * @param ctx - Host root; this function itself requires no optional service.
 */
export function apply(ctx: Context): void {
  ctx.inject(['sessionTitle'], (featureCtx) => {
    const c = featureCtx as unknown as Context
    const report = evaluateCapabilities({
      sessionTitle: methodsCheck('sessionTitle', c.sessionTitle, ['get', 'refresh', 'rename']),
      // An absent provider is a supported state: the feature waits for one to be
      // registered. A present but unrecognized registration is not safe to wrap.
      providerShape: () => {
        const lookup = lookupSessionTitleProvider(c.sessionTitle)
        return lookup.kind === 'unrecognized' ? lookup.reason : true
      },
    })
    if (!report.supported) {
      c.logger.warn(`dsh-sidechat-enhancements: auto-title skipped: ${formatCapabilityFailures(report)}`)
      return
    }
    const mounted = guardSync(() => applySideChatAutoTitle(c))
    if (!mounted.ok) {
      c.logger.warn(`dsh-sidechat-enhancements: auto-title skipped: mount failed: ${mounted.error}`)
    }
  })
}
