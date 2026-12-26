/** This bundle's DSH support range plus the shared release helpers. */
import {
  isDshVersionSupported as supportsDshRange,
  readDshVersion,
} from '@monozx/dsh-release';
import support from '../../support.json';

export { readDshVersion };

/** Advisory range from support.json; it warns but never blocks loading. */
export const SUPPORTED_DSH_RANGE = support.dsh.supportedRange;

/** Exact DSH release this build was validated against. */
export const DSH_BASELINE = support.dsh.baseline;

/**
 * Check one DSH version against an exact version or a caret range. The check
 * follows the same caret bounds used by the package's advisory range.
 * @param version - running DSH release version.
 * @param range - exact version or caret range from support.json.
 * @returns true when the version is inside the range.
 */
export function isDshVersionSupported(version: string, range: string = SUPPORTED_DSH_RANGE): boolean {
  return supportsDshRange(version, range);
}
