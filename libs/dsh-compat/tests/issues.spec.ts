import { describe, expect, it } from 'vitest'
import { collectCompatIssues, formatCompatIssues } from '../src/index.ts'

const entry = (feature: string, overrides = {}) => ({
  feature,
  policy: 'optional',
  phase: 'pending',
  requires: [],
  missing: [],
  ...overrides,
} as never)

describe('compat issue projection', () => {
  it('collects missing-service, disabled and fallback states and applies exclusions', () => {
    const snapshot = [
      entry('shortcut', { phase: 'pending', requires: ['shortcuts'], missing: ['shortcuts'] }),
      entry('closed-history', { phase: 'disabled', reason: 'sidebarRight: method missing' }),
      entry('auto-title', { phase: 'fallback', reason: 'primary unavailable; fallback active' }),
      entry('install-guide', { phase: 'active', requires: ['slots'] }),
      entry('notices', { phase: 'disabled', reason: 'renderer missing' }),
    ]
    expect(collectCompatIssues(snapshot, { excludeFeatures: ['notices'] })).toEqual([
      { feature: 'shortcut', phase: 'pending', detail: 'missing: shortcuts' },
      { feature: 'closed-history', phase: 'disabled', detail: 'sidebarRight: method missing' },
      { feature: 'auto-title', phase: 'fallback', detail: 'primary unavailable; fallback active' },
    ])
  })

  it('formats localized feature names, phases and reasons as visible detail lines', () => {
    const dictionary: Record<string, string> = {
      featureShortcut: 'Shortcuts',
      featureClosedHistory: 'Closed history',
      phasePending: 'Waiting',
      phaseDisabled: 'Disabled',
    }
    const t = (key: string): string => dictionary[key] ?? key
    expect(formatCompatIssues([
      { feature: 'shortcut', phase: 'pending', detail: 'missing: shortcuts' },
      { feature: 'closed-history', phase: 'disabled', detail: 'sidebarRight: method missing' },
      { feature: 'custom-feature', phase: 'fallback', detail: '' },
    ], t)).toBe([
      'Shortcuts — Waiting (missing: shortcuts)',
      'Closed history — Disabled (sidebarRight: method missing)',
      'custom-feature — phaseFallback',
    ].join('\n'))
  })
})
