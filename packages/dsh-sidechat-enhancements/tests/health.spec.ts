/** Plugin-health classification drives the prompt, Start-page entry and guide state. */
import { describe, expect, it } from 'vitest'
import {
  officialSideChatIssue, officialSideChatIssueMessageKey,
} from '../src/client/install-guide/health.ts'
import type { OfficialSideChatStatus } from '../src/client/install-guide/install.ts'
import { OFFICIAL_MIN_VERSION, OFFICIAL_VERSION } from '../src/client/install-guide/state.ts'

function status(overrides: Partial<OfficialSideChatStatus> = {}): OfficialSideChatStatus {
  return {
    manager: true, installed: false, enabled: false, active: false,
    expected: OFFICIAL_VERSION, minimum: OFFICIAL_MIN_VERSION,
    ...overrides,
  }
}

describe('official sidechat health', () => {
  it('reports a missing plugin', () => {
    expect(officialSideChatIssue(status())).toBe('missing')
  })

  it('reports outdated when the installed version is below the minimum', () => {
    expect(officialSideChatIssue(status({
      installed: true, enabled: true, active: true, version: '0.2.3',
    }))).toBe('outdated')
  })

  it('reports disabled and pending for supported plugins', () => {
    expect(officialSideChatIssue(status({
      installed: true, enabled: false, active: true, version: OFFICIAL_VERSION,
    }))).toBe('disabled')
    expect(officialSideChatIssue(status({
      installed: true, enabled: true, active: false, version: OFFICIAL_VERSION,
    }))).toBe('pending')
  })

  it('reports no issue for a running plugin newer than the catalog target', () => {
    expect(officialSideChatIssue(status({
      installed: true, enabled: true, active: true,
      version: '0.4.0-alpha.1', expected: OFFICIAL_VERSION,
    }))).toBeNull()
  })

  it('does not report a plugin as missing when the plugin manager cannot read the bundle list', () => {
    expect(officialSideChatIssue(status({ error: 'list failed' }))).toBeNull()
  })

  it('reports an unavailable manager only when the official Remote is also absent', () => {
    expect(officialSideChatIssue(status({ manager: false }))).toBe('manager-unavailable')
    expect(officialSideChatIssue(status({ manager: false, active: true }))).toBeNull()
  })

  it('maps each issue to a prompt message key', () => {
    expect(officialSideChatIssueMessageKey('missing')).toBe('installHint')
    expect(officialSideChatIssueMessageKey('outdated')).toBe('installPromptOutdated')
    expect(officialSideChatIssueMessageKey('disabled')).toBe('installPromptDisabled')
    expect(officialSideChatIssueMessageKey('pending')).toBe('installPromptPending')
    expect(officialSideChatIssueMessageKey('manager-unavailable')).toBe('installUnavailable')
  })
})
