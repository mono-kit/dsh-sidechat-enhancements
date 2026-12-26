/** Read the running DSH release advertised to a Client plugin. */

/** Structural Context face needed to read the modules service. */
export interface DshContextLike {
  get(name: string): unknown
}

interface ReleaseCarrier {
  readonly manifest?: {
    readonly release?: {
      readonly version?: unknown
    }
  }
}

/**
 * Read the Host release version advertised to the Client module system.
 * Older or custom Hosts may omit the release field; absence is not a mismatch.
 * @param ctx - context exposing the modules service through `get`.
 * @returns the release version, or undefined when the Host does not advertise one.
 */
export function readDshVersion(ctx: Pick<DshContextLike, 'get'>): string | undefined {
  try {
    const read = ctx.get.bind(ctx) as (name: string) => unknown
    const modules = read('modules') as ReleaseCarrier | undefined
    const version = modules?.manifest?.release?.version
    return typeof version === 'string' && version.trim().length > 0 ? version.trim() : undefined
  } catch {
    return undefined
  }
}
