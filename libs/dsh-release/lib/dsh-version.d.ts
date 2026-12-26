/** Read the running DSH release advertised to a Client plugin. */
/** Structural Context face needed to read the modules service. */
export interface DshContextLike {
    get(name: string): unknown;
}
/**
 * Read the Host release version advertised to the Client module system.
 * Older or custom Hosts may omit the release field; absence is not a mismatch.
 * @param ctx - context exposing the modules service through `get`.
 * @returns the release version, or undefined when the Host does not advertise one.
 */
export declare function readDshVersion(ctx: Pick<DshContextLike, 'get'>): string | undefined;
