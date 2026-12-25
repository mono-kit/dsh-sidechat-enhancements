/**
 * Transparent DSH API compatibility wrappers.
 *
 * A wrapped Context keeps the DSH API shape: feature code still reads
 * `ctx.sessionTitle`, calls `ctx.shortcuts.edit(...)`, and uses `ctx.get()`
 * exactly as it would with the real Context. The wrapper only validates the
 * runtime surfaces it knows about before a `ctx.inject(...)` callback runs and
 * filters optional Remote namespaces that no longer satisfy their contract.
 */
import { errorMessage, methodsCheck } from '@monozx/capability-kit'

type SurfaceCheck = (value: unknown) => boolean | string

/**
 * Runtime surfaces this wrapper knows how to validate. The check mirrors the
 * methods the current plugins actually call; it never compares DSH versions.
 */
const checks = new Map<string, SurfaceCheck>([
  ['sessionTitle', value => methodsCheck('sessionTitle', value, ['get', 'refresh', 'rename'])()],
  ['slots', value => methodsCheck('slots', value, ['inject', 'register'])()],
  ['locale', value => methodsCheck('locale', value, ['register', 'bind'])()],
  ['shortcuts', value => methodsCheck('shortcuts', value, ['edit', 'describeBinding'])()],
  ['sidebarRightTabs', value => methodsCheck('sidebarRightTabs', value, ['register'])()],
  ['remote', value => methodsCheck('remote', value, ['$on'])()],
  ['remote:pluginManager', value => methodsCheck('pluginManager', value, ['listBundles', 'installBundle', 'setBundleEnabled', 'removeBundle'])()],
  ['remote:sidechat', value => value === undefined || value === null ? 'service is missing' : true],
])

const wrappers = new WeakMap<object, object>()
const wrapped = new WeakSet<object>()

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
  return proxy
}
