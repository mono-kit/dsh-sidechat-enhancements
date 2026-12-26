/** Read the running DSH release advertised to a Client plugin. */
/**
 * Read the Host release version advertised to the Client module system.
 * Older or custom Hosts may omit the release field; absence is not a mismatch.
 * @param ctx - context exposing the modules service through `get`.
 * @returns the release version, or undefined when the Host does not advertise one.
 */
export function readDshVersion(ctx) {
    try {
        const read = ctx.get.bind(ctx);
        const modules = read('modules');
        const version = modules?.manifest?.release?.version;
        return typeof version === 'string' && version.trim().length > 0 ? version.trim() : undefined;
    }
    catch {
        return undefined;
    }
}
