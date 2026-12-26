/** Minimal semantic-version support for release selection and DSH support ranges. */
/**
 * Compare two semantic versions, including prerelease precedence.
 * @param left - a version such as `0.3.0-rc.2`.
 * @param right - a version such as `0.3.0`.
 * @returns negative when left is older, zero when equal, positive when newer.
 */
export declare function compareVersions(left: string, right: string): number;
/** Whether a string is a semantic version understood by this package. */
export declare function isValidVersion(version: string): boolean;
/**
 * Test one DSH version against an exact or caret range such as `^0.3.0-rc.2`.
 * The caret upper bound follows npm's 0.x rules: `^0.3.x` stops before 0.4.0
 * and `^0.x.y` stops before 0.(x+1).0. Prereleases are compared by semver
 * precedence, so a caret range may include prereleases of its line.
 * @param version - running DSH version.
 * @param range - exact version or caret range from a release's support.json.
 * @returns true when the version falls within the range.
 */
export declare function isDshVersionSupported(version: string, range: string): boolean;
