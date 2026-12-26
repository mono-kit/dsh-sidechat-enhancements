/**
 * Transparent DSH API compatibility wrappers.
 *
 * A wrapped Context keeps the DSH API shape: feature code still reads
 * `ctx.sessionTitle`, calls `ctx.shortcuts.edit(...)`, and uses `ctx.get()`
 * exactly as it would with the real Context. The wrapper only validates the
 * runtime surfaces it knows about before a `ctx.inject(...)` callback runs and
 * filters optional Remote namespaces that no longer satisfy their contract.
 */
import { errorMessage, methodsCheck } from './runtime-checks.js'
import type { CompatStatusStore } from './status.js'

export { createCompatStatusStore } from './status.js'
export type { CompatFeatureStatus, CompatStatusPhase, CompatStatusUpdate } from './status.js'
export type { CompatStatusStore }
export * from './runtime-checks.js'
export * from './issues.js'

type SurfaceCheck = (value: unknown) => boolean | string

/**
 * Runtime surfaces this wrapper knows how to validate. The check mirrors the
 * methods the current plugins actually call; it never compares DSH versions.
 */
function sessionTitleCheck(value: unknown): boolean | string {
  const methods = methodsCheck('sessionTitle', value, ['get', 'refresh', 'rename'])()
  if (methods !== true) return methods
  if (value === null || typeof value !== 'object') return 'service is missing'
  if (!('registration' in value)) return 'SessionTitleService provider registration is not recognized: the registration field is absent'
  const registration = (value as { readonly registration?: unknown }).registration
  if (registration === undefined) return true
  if (registration === null || typeof registration !== 'object') return 'SessionTitleService provider registration is not recognized: registration is neither undefined nor an object'
  const record = registration as { readonly closing?: unknown; readonly provider?: unknown }
  if (record.closing === true) return true
  if (record.closing !== undefined && record.closing !== false) return 'SessionTitleService provider registration is not recognized: registration.closing has an unexpected type'
  const provider = record.provider
  if (provider === null || typeof provider !== 'object') return 'SessionTitleService provider registration is not recognized: registration.provider has an unexpected shape'
  const candidate = provider as { readonly id?: unknown; readonly automatic?: unknown; readonly generate?: unknown }
  if (typeof candidate.id !== 'string' || candidate.id.length === 0
    || (candidate.automatic !== 'first-prompt' && candidate.automatic !== 'all-prompts')
    || typeof candidate.generate !== 'function') {
    return 'SessionTitleService provider registration is not recognized: registration.provider has an unexpected shape'
  }
  return true
}

function snapshotListCheck(label: string, value: unknown): boolean | string {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return 'service is missing'
  return methodsCheck(`${label}.list`, (value as Record<string, unknown>).list, ['getSnapshot', 'subscribe'])()
}

function sidebarRightCheck(value: unknown): boolean | string {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return 'service is missing'
  return methodsCheck('sidebarRight.openTabs', (value as Record<string, unknown>).openTabs, ['getSnapshot', 'subscribe'])()
}

type CapabilityGroups = Readonly<Record<string, readonly string[]>>

/** Feature-specific sub-shapes checked in addition to the service-level surfaces. */
export interface CompatCapabilities {
  /**
   * Dot paths from the Context into an object, followed by the methods the
   * feature calls. A missing path or method disables the feature.
   */
  readonly required?: CapabilityGroups
  /**
   * Optional capabilities. An absent path or method is allowed; a present value
   * of the wrong type disables the feature so it cannot fail later at call time.
   */
  readonly optional?: CapabilityGroups
}

interface ResolvedCapability {
  readonly found: boolean
  readonly value: unknown
}

function resolveCapability(ctx: GateContext, path: string): ResolvedCapability {
  const parts = path.split('.')
  if (parts.some(part => part.length === 0)) return { found: false, value: undefined }
  // A path may start with a Cordis associated service key (`uiSession.sessionStatus`
  // in older runtimes, normalized from/to `uiSession:sessionStatus` in newer ones)
  // and continue into properties of that service. Try the longest service-key
  // prefix first, then read only the remaining properties. Do not use `in` or a
  // bare property read on the parent: associated services are virtual properties
  // and their access may also require an explicit child-service injection.
  for (let count = parts.length; count >= 1; count -= 1) {
    const prefix = parts.slice(0, count).join('.')
    let current = readServiceSafely(ctx, prefix)
    if (current === null || current === undefined) continue
    let complete = true
    for (const part of parts.slice(count)) {
      if (typeof current !== 'object' && typeof current !== 'function') {
        complete = false
        break
      }
      try {
        current = (current as Record<string, unknown>)[part]
      } catch {
        complete = false
        break
      }
      if (current === null || current === undefined) {
        complete = false
        break
      }
    }
    if (complete) return { found: true, value: current }
  }
  return { found: false, value: undefined }
}

function checkCapabilityGroup(ctx: GateContext, shapes: CapabilityGroups | undefined, optional: boolean): true | string {
  if (shapes === undefined) return true
  for (const [path, methods] of Object.entries(shapes)) {
    const resolved = resolveCapability(ctx, path)
    if (!resolved.found) {
      if (optional) continue
      return `${path}: required capability is missing`
    }
    const value = resolved.value
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
      return `${path}: ${optional ? 'optional' : 'required'} capability has an unexpected shape`
    }
    for (const method of methods) {
      const member = (value as Record<string, unknown>)[method]
      if (member === undefined) {
        if (optional) continue
        return `${path}.${method}: required method is missing`
      }
      if (typeof member !== 'function') {
        return `${path}.${method}: ${optional ? 'optional' : 'required'} method is not a function`
      }
    }
  }
  return true
}

function checkCapabilities(ctx: GateContext, capabilities: CompatCapabilities | undefined): true | string {
  if (capabilities === undefined) return true
  const required = checkCapabilityGroup(ctx, capabilities.required, false)
  if (required !== true) return required
  return checkCapabilityGroup(ctx, capabilities.optional, true)
}

function modulesCheck(value: unknown): boolean | string {
  if (value === null || typeof value !== 'object') return 'service is missing'
  const manifest = (value as { readonly manifest?: unknown }).manifest
  return manifest !== null && typeof manifest === 'object' ? true : 'manifest is missing'
}

const checks = new Map<string, SurfaceCheck>([
  ['sessionTitle', sessionTitleCheck],
  ['slots', value => methodsCheck('slots', value, ['inject', 'register'])()],
  ['locale', value => methodsCheck('locale', value, ['register', 'bind'])()],
  ['shortcuts', value => methodsCheck('shortcuts', value, ['edit', 'describeBinding'])()],
  ['sidebarRightTabs', value => methodsCheck('sidebarRightTabs', value, ['register'])()],
  ['remote', value => methodsCheck('remote', value, ['$on'])()],
  ['remote:session', value => methodsCheck('session', value, ['rename'])()],
  ['sessions', value => snapshotListCheck('sessions', value)],
  ['workspaces', value => snapshotListCheck('workspaces', value)],
  ['sidebarRight', sidebarRightCheck],
  ['contextMenus', value => methodsCheck('contextMenus', value, ['resolve'])()],
  ['remote:pluginManager', value => methodsCheck('pluginManager', value, ['listBundles', 'installBundle', 'updateBundle', 'setBundleEnabled', 'removeBundle'])()],
  ['remote:sidechat', value => methodsCheck('sidechat', value, ['archiveUnused', 'fork'])()],
  ['pluginNavigation', value => methodsCheck('pluginNavigation', value, ['openBundle'])()],
  ['modules', modulesCheck],
])

// DSH 0.3.x names an associated Remote service with a dot (`remote.session`).
// DSH 0.4.0-alpha.1 migrated to a colon (`remote:session`) with a compatibility
// path that still accepts the dot form. Accept both spellings in the wrapper so
// the shared library serves both plugin lines.
for (const [name, check] of [...checks]) {
  if (name.startsWith('remote:')) checks.set(name.replace(':', '.'), check)
}

/** Names of the runtime service surfaces that have a compatibility checker. */
export function listDshCompatSurfaces(): readonly string[] {
  return [...checks.keys()].sort()
}

const wrappers = new WeakMap<object, object>()
const wrapped = new WeakSet<object>()
const raws = new WeakMap<object, object>()

/** Validate one adapted service value. */
function checkSurface(name: string, value: unknown): true | string {
  const check = checks.get(name)
  if (check === undefined) return true
  try {
    const result = check(value)
    if (result === true) return true
    return typeof result === 'string' && result.trim().length > 0 ? result : 'required API is unavailable'
  } catch (error) {
    return errorMessage(error)
  }
}

/** Log a skip once per Cordis injection attempt without letting logging break the plugin. */
function logSkipped(ctx: unknown, name: string, reason: string): void {
  try {
    const logger = (ctx as { readonly logger?: { warn?: (message: string) => void } } | null)?.logger
    logger?.warn?.(`dsh-compat: feature skipped because ${name} is unavailable: ${reason}`)
  } catch {
    // Logging is best-effort; the feature is still skipped.
  }
}

/**
 * Wrap a DSH Context without changing its API shape.
 *
 * The wrapper intercepts only the pieces needed for compatibility:
 * - `ctx.inject(deps, callback)` validates adapted services before invoking the
 *   callback, so a feature does not mount when its required shape changed. The
 *   callback receives a wrapped Context, including contexts created below it.
 * - `ctx.get(name)` returns `undefined` for an adapted Remote namespace that is
 *   missing required methods, letting optional features degrade as if absent.
 * - Every other property/method is delegated to the original Context, with
 *   functions bound to the original so Cordis internals keep working.
 *
 * @param ctx - original DSH Context (or a test stand-in with the same shape).
 * @returns a wrapped Context with the same type.
 */
export function wrapDshContext<C extends object>(ctx: C): C {
  if (ctx === null || (typeof ctx !== 'object' && typeof ctx !== 'function')) return ctx
  if (wrapped.has(ctx)) return ctx
  const existing = wrappers.get(ctx)
  if (existing !== undefined) return existing as C

  const raw = ctx as Record<PropertyKey, unknown>
  const rawGet = typeof raw.get === 'function' ? (raw.get as (name: string) => unknown).bind(ctx) : undefined
  const rawInject = typeof raw.inject === 'function'
    ? (raw.inject as (deps: unknown, callback: (...args: unknown[]) => unknown) => unknown).bind(ctx)
    : undefined

  const get = (name: string): unknown => {
    if (rawGet === undefined) return undefined
    const value = rawGet(name)
    if (typeof name === 'string' && checks.has(name) && checkSurface(name, value) !== true) return undefined
    return value
  }

  const inject = (deps: unknown, callback: (...args: unknown[]) => unknown): unknown => {
    if (rawInject === undefined) throw new TypeError('dsh-compat: the wrapped context has no inject()')
    return rawInject(deps, (child: unknown, ...args: unknown[]) => {
      const names = Array.isArray(deps) ? deps : Object.keys((deps ?? {}) as Record<string, unknown>)
      for (const name of names) {
        if (typeof name !== 'string' || !checks.has(name)) continue
        const childGet = child !== null && typeof child === 'object' && typeof (child as Record<PropertyKey, unknown>).get === 'function'
          ? ((child as Record<PropertyKey, unknown>).get as (service: string) => unknown).bind(child)
          : (service: string) => Reflect.get(child as object, service, child as object)
        const value = childGet(name)
        const result = checkSurface(name, value)
        if (result !== true) {
          logSkipped(child, name, result)
          return undefined
        }
      }
      return callback(wrapDshContext(child as object), ...args)
    })
  }

  const proxy = new Proxy(ctx, {
    get(target, property) {
      if (property === 'get' && rawGet !== undefined) return get
      if (property === 'inject' && rawInject !== undefined) return inject
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
    set(target, property, value) {
      return Reflect.set(target, property, value, target)
    },
  })

  wrapped.add(proxy)
  wrappers.set(ctx, proxy)
  raws.set(proxy, ctx)
  return proxy
}

/** Compatibility policy for one independently mountable feature. */
export type CompatPolicy = 'optional' | 'core'

/** Event passed to a feature or plugin compatibility callback. */
export interface CompatEvent {
  /** Feature key, or the core feature that blocked the plugin. */
  readonly feature: string
  /** Why the primary mount is unavailable or why a fallback/ warning was used. */
  readonly reason: string
}

/** Declaration for one independently mountable feature. */
export interface CompatFeature<Ctx> {
  /** Missing optional features are skipped; a missing core feature blocks the plugin. Defaults to optional. */
  readonly policy?: CompatPolicy
  /** DSH service names injected into this feature's own Cordis child scope. */
  readonly requires?: readonly string[]
  /** Functional sub-shapes beyond whole-service checks, separate from Cordis injection names. */
  readonly capabilities?: CompatCapabilities
  /** Standard DSH feature entry point. It receives a normal DSH-shaped Context. */
  readonly mount: (ctx: Ctx) => unknown
  /** Optional simpler implementation used when the primary API contract is unavailable. */
  readonly fallback?: (ctx: Ctx) => unknown
  /** Called once when the feature becomes disabled with a reason. */
  readonly onDisabled?: (event: CompatEvent) => void
  /** Called when the primary contract is unavailable but a fallback carries the feature. */
  readonly onWarning?: (event: CompatEvent) => void
}

/** One plugin-local compatibility declaration. */
export interface CompatDefinition<Ctx> {
  readonly features: Readonly<Record<string, CompatFeature<Ctx>>>
  /** Called when a core feature is unavailable; no business feature is mounted then. */
  readonly onBlocked?: (event: CompatEvent) => void
}

/** Options for one mount run. */
export interface RunCompatOptions {
  /** Optional render-free status sink; omitting it keeps the existing behavior. */
  readonly status?: CompatStatusStore
}

/** Structural Fiber face needed for cleanup; Cordis Fibers provide dispose(). */
interface CompatFiber {
  dispose?: () => unknown
}

/** Structural Context face used by the gate; keeps this library free of Cordis runtime imports. */
interface GateContext extends Record<PropertyKey, unknown> {
  get?: (name: string) => unknown
  inject?: (deps: unknown, callback: (ctx: any) => unknown) => CompatFiber | undefined
  on?: (event: string, listener: (...args: unknown[]) => void) => unknown
  logger?: { warn?: (message: string) => void }
}

/**
 * Declare one feature per independently degradable behavior.
 *
 * The object is read by {@link runCompat}; business modules stay unaware of it.
 */
export function defineCompat<Ctx>(definition: CompatDefinition<Ctx>): CompatDefinition<Ctx> {
  return definition
}

/** Static feature metadata kept in the single plugin manifest (`src/compat.manifest.ts`). */
export interface DshCompatManifestFeature {
  readonly policy?: CompatPolicy
  readonly requires?: readonly string[]
  readonly capabilities?: CompatCapabilities
}

/** One runtime half of a plugin compatibility manifest. */
export interface DshCompatManifestSection {
  readonly features: Readonly<Record<string, DshCompatManifestFeature>>
}

/** A plugin's single hand-written manifest; generated per-runtime files bind `mount` from markers. */
export interface DshCompatManifest {
  readonly host?: DshCompatManifestSection
  readonly client?: DshCompatManifestSection
}

/**
 * Declare the host/client feature manifest consumed by the compat build
 * generator. `mount` fields are resolved from `@compat-feature` source markers;
 * this helper is intentionally data-only.
 */
export function defineDshCompatManifest<const M extends DshCompatManifest>(manifest: M): M {
  return manifest
}

function rawOf(value: unknown): GateContext {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    return (raws.get(value as object) ?? value) as GateContext
  }
  return value as GateContext
}

function readService(ctx: GateContext, name: string): unknown {
  const get = ctx.get
  if (typeof get === 'function') return get.call(ctx, name)
  return ctx[name]
}

/** Read a service or a service-key prefix without letting a virtual-property access throw. */
function readServiceSafely(ctx: GateContext, name: string): unknown {
  try {
    return readService(ctx, name)
  } catch {
    return undefined
  }
}

function featureRequirements(feature: CompatFeature<any>): readonly string[] {
  return feature.requires ?? []
}

function checkRequirements(ctx: GateContext, requires: readonly string[], capabilities?: CompatCapabilities): string | undefined {
  for (const name of requires) {
    const value = readService(ctx, name)
    if (value === undefined || value === null) return `${name}: service is missing`
    const result = checkSurface(name, value)
    if (result !== true) return `${name}: ${result}`
  }
  const capability = checkCapabilities(ctx, capabilities)
  if (capability !== true) return capability
  return undefined
}

function logCompat(ctx: GateContext, message: string): void {
  try {
    ctx.logger?.warn?.(message)
  } catch {
    // Logging is best-effort; compatibility handling must not throw.
  }
}

function invokeHook(hook: ((event: CompatEvent) => void) | undefined, event: CompatEvent): void {
  if (hook === undefined) return
  try {
    hook(event)
  } catch (error) {
    // A broken presentation callback must not break feature isolation.
    void error
  }
}

/**
 * Mount each declared feature in its own Cordis child Fiber, preflight its
 * required DSH API shape, and run per-feature fallback/hooks on failure.
 *
 * The gate keeps a reference to each feature Fiber; this is what allows a
 * later compatibility failure (or plugin disposal) to remove that feature's
 * slots, listeners and timers without any feature-specific cleanup code.
 *
 * @param ctx - DSH plugin Context (wrapped or raw).
 * @param compat - declaration returned by {@link defineCompat}.
 * @returns a disposer for all feature scopes; Cordis also owns them as children.
 */
export function runCompat<Ctx extends object>(
  ctx: Ctx,
  compat: CompatDefinition<Ctx>,
  options: RunCompatOptions = {},
): () => void {
  const rawCtx = rawOf(ctx)
  const injectRaw = rawCtx.inject
  if (typeof injectRaw !== 'function') throw new TypeError('dsh-compat: the context does not expose inject()')
  const inject = injectRaw.bind(rawCtx)
  const fibers: CompatFiber[] = []
  const entries = Object.entries(compat.features)
  const status = options.status

  const missingOf = (requires: readonly string[]): readonly string[] => requires.filter(name => {
    try {
      const value = readService(rawCtx, name)
      return value === undefined || value === null
    } catch {
      return true
    }
  })

  if (status !== undefined) {
    for (const [id, feature] of entries) {
      const requires = featureRequirements(feature)
      status.update(id, {
        phase: 'pending',
        policy: feature.policy ?? 'optional',
        requires: [...requires],
        missing: [...missingOf(requires)],
        reason: undefined,
      })
    }
  }

  const sameNames = (left: readonly string[], right: readonly string[]): boolean =>
    left.length === right.length && left.every((name, index) => name === right[index])

  const refreshMissing = (): void => {
    if (status === undefined) return
    for (const entry of [...status.getSnapshot()]) {
      if (entry.phase !== 'pending' && entry.phase !== 'active') continue
      const missing = missingOf(entry.requires)
      const phase = entry.phase === 'active' && missing.length > 0 ? 'pending' : entry.phase
      if (phase === entry.phase && sameNames(entry.missing, missing)) continue
      status.update(entry.feature, { phase, missing: [...missing] })
    }
  }

  let offService: (() => void) | undefined
  if (status !== undefined && typeof rawCtx.on === 'function') {
    try {
      const off = rawCtx.on('internal/service', () => { refreshMissing() })
      if (typeof off === 'function') offService = off as () => void
    } catch {
      // Service events are optional; the startup snapshot still records missing services.
    }
  }

  const reportDisabled = (id: string, feature: CompatFeature<Ctx>, reason: string, rawChild: GateContext): void => {
    status?.update(id, { phase: 'disabled', missing: [], reason })
    const event: CompatEvent = { feature: id, reason }
    if (feature.onDisabled !== undefined) invokeHook(feature.onDisabled, event)
    else logCompat(rawChild, `dsh-compat: ${id} disabled: ${reason}`)
  }

  const tryFallback = (
    id: string, feature: CompatFeature<Ctx>, reason: string,
    child: Ctx, rawChild: GateContext,
  ): boolean => {
    if (feature.fallback === undefined) return false
    try {
      feature.fallback(child)
    } catch (error) {
      reportDisabled(id, feature, `${reason}; fallback failed: ${errorMessage(error)}`, rawChild)
      return false
    }
    const event: CompatEvent = { feature: id, reason: `primary unavailable: ${reason}; fallback active` }
    status?.update(id, { phase: 'fallback', missing: [], reason: event.reason })
    if (feature.onWarning !== undefined) invokeHook(feature.onWarning, event)
    else logCompat(rawChild, `dsh-compat: ${id} using fallback: ${reason}`)
    return true
  }

  const mountFeatures = (): void => {
    for (const [id, feature] of entries) {
      const requires = featureRequirements(feature)
      let fiber: CompatFiber | undefined
      const disposeFiber = (): void => {
        queueMicrotask(() => {
          try {
            void fiber?.dispose?.()
          } catch {
            // Disposal is best-effort after a failed mount.
          }
        })
      }
      fiber = inject(requires, (rawChild: unknown) => {
        const childRaw = rawOf(rawChild)
        const reason = checkRequirements(childRaw, requires, feature.capabilities)
        const child = wrapDshContext(rawChild as object) as Ctx
        if (reason !== undefined) {
          if (tryFallback(id, feature, reason, child, childRaw)) return undefined
          reportDisabled(id, feature, reason, childRaw)
          return undefined
        }
        try {
          const result = feature.mount(child)
          // A mount may return a promise; a rejection is a mount failure and
          // must not become an unhandled rejection. Synchronous returns are
          // the normal DSH plugin form.
          if (result !== null && (typeof result === 'object' || typeof result === 'function') && 'then' in result) {
            void Promise.resolve(result).then(
              () => { status?.update(id, { phase: 'active', missing: [], reason: undefined }) },
              (error: unknown) => {
                reportDisabled(id, feature, `mount failed: ${errorMessage(error)}`, childRaw)
                disposeFiber()
              },
            )
          } else {
            status?.update(id, { phase: 'active', missing: [], reason: undefined })
          }
          return result
        } catch (error) {
          reportDisabled(id, feature, `mount failed: ${errorMessage(error)}`, childRaw)
          disposeFiber()
          return undefined
        }
      })
      if (fiber !== undefined) fibers.push(fiber)
    }
  }

  const cores = entries.filter(([, feature]) => feature.policy === 'core')
  if (cores.length === 0) {
    mountFeatures()
  } else {
    const coreRequires = [...new Set(cores.flatMap(([, feature]) => featureRequirements(feature)))]
    const coreFiber = inject(coreRequires, (rawCoreCtx: unknown) => {
      const coreRaw = rawOf(rawCoreCtx)
      for (const [id, feature] of cores) {
        const reason = checkRequirements(coreRaw, featureRequirements(feature), feature.capabilities)
        if (reason !== undefined) {
          status?.update(id, { phase: 'disabled', missing: [], reason })
          const event: CompatEvent = { feature: id, reason }
          if (compat.onBlocked !== undefined) invokeHook(compat.onBlocked, event)
          else logCompat(coreRaw, `dsh-compat: plugin blocked by core feature ${id}: ${reason}`)
          return undefined
        }
      }
      mountFeatures()
      return undefined
    })
    if (coreFiber !== undefined) fibers.push(coreFiber)
  }

  return () => {
    try {
      offService?.()
    } catch {
      // Listener cleanup is best-effort alongside fiber disposal.
    }
    for (const fiber of fibers.splice(0)) {
      try {
        void fiber.dispose?.()
      } catch {
        // Disposal is best-effort during teardown.
      }
    }
  }
}
