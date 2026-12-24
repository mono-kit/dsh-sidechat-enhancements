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
    expected: OFFICIAL_VERSION, minimum: OFFICIAL_MIN_VERSION, inSync: false,
    ...overrides,
  }
}

describe('official sidechat health', () => {
  it('reports a missing plugin', () => {
    expect(officialSideChatIssue(status())).toBe('missing')
  })

  it('reports outdated when installed below the minimum or not in sync with the catalog', () => {
    expect(officialSideChatIssue(status({
      installed: true, enabled: true, active: true, version: '0.2.3', inSync: true,
    }))).toBe('outdated')
    expect(officialSideChatIssue(status({
      installed: true, enabled: true, active: true, version: '0.2.3', expected: OFFICIAL_VERSION, inSync: false,
    }))).toBe('outdated')
  })

  it('reports disabled and pending for otherwise synchronized plugins', () => {
    expect(officialSideChatIssue(status({
      installed: true, enabled: false, active: true, version: OFFICIAL_VERSION, inSync: true,
    }))).toBe('disabled')
    expect(officialSideChatIssue(status({
      installed: true, enabled: true, active: false, version: OFFICIAL_VERSION, inSync: true,
    }))).toBe('pending')
  })

  it('reports no issue for a running, synchronized plugin', () => {
    expect(officialSideChatIssue(status({
      installed: true, enabled: true, active: true, version: OFFICIAL_VERSION, inSync: true,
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
