import { describe, expect, it } from 'vitest'
import type { CompatFeatureStatus } from '@monozx/dsh-compat'
import { collectCompatIssues, formatCompatIssues } from '../src/client/compat-status.ts'

function status(feature: string, patch: Partial<CompatFeatureStatus> = {}): CompatFeatureStatus {
  return {
    feature,
    phase: 'pending',
    policy: 'optional',
    requires: [],
    missing: [],
    ...patch,
  }
}

describe('collectCompatIssues', () => {
  it('includes missing-service waits, disabled features and fallbacks', () => {
    const issues = collectCompatIssues([
      status('shortcut', { requires: ['shortcuts'], missing: ['shortcuts'] }),
      status('closed-history', { phase: 'disabled', reason: 'sidebarRight: method missing' }),
      status('auto-title', { phase: 'fallback', reason: 'primary unavailable; fallback active' }),
      status('install-guide', { phase: 'active', requires: ['slots'] }),
      status('notices', { phase: 'disabled', reason: 'renderer missing' }),
    ])
    expect(issues).toEqual([
      { feature: 'shortcut', phase: 'pending', detail: 'missing: shortcuts' },
      { feature: 'closed-history', phase: 'disabled', detail: 'sidebarRight: method missing' },
      { feature: 'auto-title', phase: 'fallback', detail: 'primary unavailable; fallback active' },
    ])
  })

  it('does not call a pending feature without missing services unavailable', () => {
    expect(collectCompatIssues([status('auto-title', { phase: 'pending' })])).toEqual([])
    expect(collectCompatIssues([status('auto-title', { phase: 'active' })])).toEqual([])
  })

  it('formats localized feature names, phases and reasons as visible detail lines', () => {
    const dictionary: Record<string, string> = {
      featureShortcut: 'Shortcuts',
      featureClosedHistory: 'Closed history',
      phasePending: 'Waiting',
      phaseDisabled: 'Disabled',
    }
    const t = (key: string): string => dictionary[key] ?? key
    const issues = [
      { feature: 'shortcut', phase: 'pending', detail: 'missing: shortcuts' },
      { feature: 'closed-history', phase: 'disabled', detail: 'sidebarRight: method missing' },
      { feature: 'custom-feature', phase: 'fallback', detail: '' },
    ] as const
    expect(formatCompatIssues(issues, t)).toBe([
      'Shortcuts — Waiting (missing: shortcuts)',
      'Closed history — Disabled (sidebarRight: method missing)',
      'custom-feature — phaseFallback',
    ].join('\n'))
  })
})
