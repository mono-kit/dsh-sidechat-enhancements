/** Every bundle notice, including self-update feedback, is localized consistently. */
import { describe, expect, it } from 'vitest'
import { NOTICE_COPY } from '../src/client/notices/index.tsx'

const UPDATE_KEYS = ['dshUpdateAction', 'dshUpdateBusy', 'dshUpdateComplete', 'dshUpdateFailed']

describe('bundle notice copy', () => {
  it('defines the same non-empty keys in all supported locales', () => {
    const locales = Object.keys(NOTICE_COPY).sort()
    expect(locales).toEqual(['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh'])
    const english = NOTICE_COPY['en']
    expect(english).toBeDefined()
    const keys = Object.keys(english ?? {}).sort()
    for (const locale of locales) {
      const dictionary = NOTICE_COPY[locale]
      expect(dictionary, locale).toBeDefined()
      expect(Object.keys(dictionary ?? {}).sort(), locale).toEqual(keys)
      for (const [key, value] of Object.entries(dictionary ?? {})) {
        expect(value.trim().length, `${locale}.${key}`).toBeGreaterThan(0)
      }
    }
  })

  it('interpolates the target version into every self-update message', () => {
    for (const [locale, dictionary] of Object.entries(NOTICE_COPY)) {
      for (const key of UPDATE_KEYS) {
        expect(dictionary[key], `${locale}.${key}`).toContain('{version}')
      }
    }
  })

  it('keeps the visible version detail and update placeholders in every locale', () => {
    for (const [locale, dictionary] of Object.entries(NOTICE_COPY)) {
      expect(dictionary.dshVersionDetail, `${locale}.dshVersionDetail`).toContain('\n')
      for (const placeholder of ['{current}', '{supported}', '{baseline}']) {
        expect(dictionary.dshVersionDetail, `${locale}.dshVersionDetail`).toContain(placeholder)
      }
      expect(dictionary.dshUpdateAvailable, `${locale}.dshUpdateAvailable`).toContain('{version}')
    }
  })
})
