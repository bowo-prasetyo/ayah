import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

interface Entry {
  dataset: string
  rights?: { basis?: string; scopes?: Record<string, unknown>[]; elsewhere?: string }
  [field: string]: unknown
}

/** Every manifest, so that a new dataset cannot be left out. */
const entries = globSync('public/data/**/manifest.json').flatMap((path) => {
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as Entry | { datasets: Entry[] }
  return 'datasets' in manifest ? (manifest.datasets as Entry[]) : [manifest]
})
const PERMISSIONS = ['text_modification_allowed', 'verbatim_redistribution_allowed', 'attribution_required']
const unscoped = (entry: Entry) => Object.keys(entry).filter((field) => /_(allowed|required)$/.test(field))

describe('rights', () => {
  it('are stated for every dataset', () => {
    expect(entries.map(({ dataset }) => dataset).sort()).toEqual([
      'quran-arabic-simple-clean',
      'quran-arabic-uthmani',
      'quran-metadata',
      'themes-en-pickthall-1930-index',
      'translation-en-pickthall-1930',
      'translation-id-quranenc-indonesian-affairs',
      'translation-ja-quranenc-saeed-sato',
      'words-quranic-arabic-corpus',
    ])
  })

  it.each(entries.map((entry) => [entry.dataset, entry] as const))('%s states what they are based on', (_, entry) => {
    expect(['provider_terms', 'license', 'copyright_expired']).toContain(entry.rights?.basis)
    if (entry.rights!.basis !== 'copyright_expired') {
      expect(unscoped(entry)).toHaveLength(3)
      return
    }
    // Copyright ends country by country: a field without a scope would read as valid everywhere.
    expect(unscoped(entry)).toEqual([])
    expect(entry.rights!.elsewhere).toBe('not_verified')
    expect(entry.rights!.scopes!.length).toBeGreaterThan(0)
    for (const scope of entry.rights!.scopes!) {
      expect(Object.keys(scope).sort()).toEqual(['applies_to', 'reason', ...PERMISSIONS].sort())
      expect(scope.applies_to).toMatch(/\S/)
      expect(scope.reason).toMatch(/\S/)
      for (const field of PERMISSIONS) expect([true, false, 'not_verified'], field).toContain(scope[field])
    }
  })
})
