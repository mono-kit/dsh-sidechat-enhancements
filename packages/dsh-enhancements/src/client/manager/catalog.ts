/** The enhancement bundles this manager knows how to install and manage. */
export interface CatalogEntry {
  /** npm package name and DSH bundle name. */
  readonly packageName: string
  /** Locale key of the display title. */
  readonly titleKey: string
  /** Locale key of the one-line description. */
  readonly descriptionKey: string
}

/** Packages listed in the manager, in display order: one entry per real DSH plugin bundle. */
export const CATALOG: readonly CatalogEntry[] = [
  {
    packageName: '@monozx/dsh-sidechat-enhancements',
    titleKey: 'sidechatEnhancementsTitle',
    descriptionKey: 'sidechatEnhancementsDescription',
  },
]

/** Package names the manager is allowed to act on. */
export const CATALOG_PACKAGE_NAMES: readonly string[] = CATALOG.map(entry => entry.packageName)

/**
 * Whether an arbitrary bundle name is one of this repository's catalog entries.
 * @param name - bundle/package name.
 * @returns true only for a catalog entry.
 */
export function isCatalogPackage(name: string): boolean {
  return CATALOG_PACKAGE_NAMES.includes(name)
}
