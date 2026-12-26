/** Every built-in locale has its own complete, non-empty dictionary. */
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dictionaries, en, noticeDictionaries, type Dictionary } from '../src/client/locales.ts'

/** Locale ids the DSH locale service registers, in display order. */
const LOCALES = ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt'] as const

describe('locale dictionaries', () => {
  it('registers every built-in locale in order', () => {
    expect(Object.keys(dictionaries)).toEqual([...LOCALES])
  })

  it('fills every key in every locale with non-empty copy', () => {
    const keys = Object.keys(en).sort()
    for (const locale of LOCALES) {
      const dictionary: Dictionary = dictionaries[locale]
      expect(Object.keys(dictionary).sort()).toEqual(keys)
      for (const value of Object.values(dictionary)) expect(value.trim()).not.toBe('')
    }
  })

  it('does not alias a non-English locale to the English dictionary', () => {
    for (const locale of LOCALES) {
      if (locale === 'en') continue
      expect(dictionaries[locale]).not.toBe(en)
    }
  })

  it('does not reuse English copy for a non-English locale', () => {
    // "Status" is the normal spelling in German and Portuguese.
    const universal = new Set(['officialStatus'])
    for (const locale of LOCALES) {
      if (locale === 'en') continue
      const identical = Object.keys(en).filter(key => dictionaries[locale][key] === en[key])
      expect(identical.filter(key => !universal.has(key)), locale).toEqual([])
    }
  })

  it('ships Plugin Manager metadata and every UI dictionary in the locale JSON files', () => {
    const directory = new URL('../locale/', import.meta.url)
    expect(readdirSync(directory).sort()).toEqual(LOCALES.map(id => `${id}.json`).sort())
    for (const locale of LOCALES) {
      const parsed = JSON.parse(readFileSync(new URL(`${locale}.json`, directory), 'utf8')) as {
        meta?: { title?: unknown; description?: unknown }
        messages?: Record<string, string>
        notices?: Record<string, string>
      }
      expect(Object.keys(parsed).sort()).toEqual(['messages', 'meta', 'notices'])
      expect(typeof parsed.meta?.title).toBe('string')
      expect((parsed.meta?.title as string).trim()).not.toBe('')
      expect(typeof parsed.meta?.description).toBe('string')
      expect((parsed.meta?.description as string).trim()).not.toBe('')
      expect(parsed.messages).toEqual(dictionaries[locale])
      expect(parsed.notices).toEqual(noticeDictionaries[locale])
    }
  })
})
