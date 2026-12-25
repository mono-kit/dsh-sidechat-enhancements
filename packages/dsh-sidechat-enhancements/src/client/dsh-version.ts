/** Read the running DSH release and check it against this package's support range. */
import support from '../../support.json';
import type { ClientContext } from './context.ts';
import { officialVersionAtLeast } from './install-guide/state.ts';

/** Advisory range from support.json; it warns but never blocks loading. */
export const SUPPORTED_DSH_RANGE = support.dsh.supportedRange;

/** Exact DSH release this build was validated against. */
export const DSH_BASELINE = support.dsh.baseline;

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
 * @param ctx - Client context carrying the modules service.
 * @returns the release version, or undefined when the Host does not advertise one.
 */
export function readDshVersion(ctx: Pick<ClientContext, 'get'>): string | undefined {
  try {
    const read = ctx.get.bind(ctx) as (name: string) => unknown;
    const modules = read('modules') as ReleaseCarrier | undefined;
    const version = modules?.manifest?.release?.version;
    return typeof version === 'string' && version.trim().length > 0 ? version.trim() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Check one DSH version against an exact version or a caret range. The check
 * follows the same caret bounds used by the package's advisory range.
 * @param version - running DSH release version.
 * @param range - exact version or caret range from support.json.
 * @returns true when the version is inside the range.
 */
export function isDshVersionSupported(version: string, range: string = SUPPORTED_DSH_RANGE): boolean {
  const candidate = version.trim();
  const wanted = range.trim();
  if (candidate.length === 0 || wanted.length === 0) return false;
  if (!wanted.startsWith('^')) return candidate === wanted;
  const base = wanted.slice(1).trim();
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(base);
  if (match === null || !officialVersionAtLeast(candidate, base)) return false;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  const upper = major > 0
    ? `${major + 1}.0.0-0`
    : minor > 0
      ? `0.${minor + 1}.0-0`
      : `0.0.${patch + 1}-0`;
  return !officialVersionAtLeast(candidate, upper);
}
