/** Pure manager model behavior: catalog filtering and DSH bundle state mapping. */
import { describe, expect, it } from 'vitest'
import type { BundleInfo } from '../types'
import { CATALOG, CATALOG_PACKAGE_NAMES, isCatalogPackage } from '../src/client/manager/catalog.ts'
import { bundleState, failureText, fill } from '../src/client/manager/model.ts'

function bundle(overrides: Partial<BundleInfo>): BundleInfo {
  return {
    name: '@monozx/dsh-sidechat-enhancements', official: false, availability: 'profile',
    enabled: true, installed: true, optional: false, removable: true, rows: [], overrides: [],
    ...overrides,
  } as BundleInfo
}

describe('manager catalog', () => {
  it('lists each independent enhancement bundle once', () => {
    expect(CATALOG.map(entry => entry.packageName)).toEqual(['@monozx/dsh-sidechat-enhancements'])
    expect(new Set(CATALOG_PACKAGE_NAMES).size).toBe(CATALOG.length)
  })

  it('never treats the manager or a foreign bundle as manageable', () => {
    expect(isCatalogPackage('@monozx/dsh-enhancements')).toBe(false)
    expect(isCatalogPackage('@deepseek-ai/dsh-plugin-manager')).toBe(false)
    expect(isCatalogPackage(CATALOG_PACKAGE_NAMES[0] as string)).toBe(true)
  })
})

describe('bundleState', () => {
  it('maps DSH inventory to installed/enabled/error states', () => {
    expect(bundleState(undefined)).toBe('missing')
    expect(bundleState(bundle({ installed: false, enabled: false }))).toBe('missing')
    expect(bundleState(bundle({ installed: true, enabled: false }))).toBe('disabled')
    expect(bundleState(bundle({ installed: true, enabled: true }))).toBe('enabled')
    expect(bundleState(bundle({ error: { code: 'not-bundle' } as BundleInfo['error'] }))).toBe('error')
  })
})

describe('error and copy helpers', () => {
  it('prefers the most specific remote error text', () => {
    expect(failureText({ diagnostic: 'pnpm said no', message: 'offline', code: 'network' }, 'fallback')).toBe('pnpm said no')
    expect(failureText({ message: 'denied' }, 'fallback')).toBe('denied')
    expect(failureText({ code: 'not-bundle' }, 'fallback')).toBe('not-bundle')
    expect(failureText(null, 'fallback')).toBe('fallback')
  })

  it('fills the name and reason placeholders', () => {
    expect(fill('Remove {name}?', 'pkg')).toBe('Remove pkg?')
    expect(fill('Action failed: {reason}', 'offline')).toBe('Action failed: offline')
  })
})
