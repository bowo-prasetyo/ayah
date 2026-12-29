import { describe, expect, it } from 'vitest'
import { DEFAULTS, parsePosition, parsePreferences } from '../../src/services/preferences.ts'

describe('parsePreferences', () => {
  it('reads valid preferences', () => {
    const stored = { theme: 'dark', textSize: 150, lineSpacing: 'wide', translations: ['pickthall-1930', 'quranenc-saeed-sato'] }
    expect(parsePreferences(JSON.stringify(stored))).toEqual(stored)
  })

  it.each([null, '', 'not JSON', 'null', '5', '[]', '{}'])('uses the defaults for %j', (stored) => {
    expect(parsePreferences(stored)).toEqual(DEFAULTS)
  })

  it('replaces only the invalid values', () => {
    expect(parsePreferences('{"theme":"dark","textSize":900,"lineSpacing":2}')).toEqual({ ...DEFAULTS, theme: 'dark' })
    expect(parsePreferences('{"textSize":"150"}')).toEqual(DEFAULTS)
    expect(parsePreferences('{"translations":["other",5,"pickthall-1930"]}').translations).toEqual(['pickthall-1930'])
    expect(parsePreferences('{"translations":"pickthall-1930"}').translations).toEqual([])
  })

  it('shows translations once, and always in the same order', () => {
    const stored = { translations: ['quranenc-saeed-sato', 'pickthall-1930', 'pickthall-1930'] }
    expect(parsePreferences(JSON.stringify(stored)).translations).toEqual(['pickthall-1930', 'quranenc-saeed-sato'])
  })

  it('keeps the translation that was chosen before version 1.11.0', () => {
    expect(parsePreferences('{"translation":"quranenc-saeed-sato"}').translations).toEqual(['quranenc-saeed-sato'])
    expect(parsePreferences('{"translation":"none"}').translations).toEqual([])
    expect(parsePreferences('{"translation":"other"}').translations).toEqual([])
    // What was chosen later counts.
    expect(parsePreferences('{"translation":"pickthall-1930","translations":[]}').translations).toEqual([])
  })
})

describe('parsePosition', () => {
  it('reads a position', () => {
    expect(parsePosition('{"surah":2,"ayah":255}')).toEqual({ surah: 2, ayah: 255 })
  })

  it.each([null, 'x', '{"surah":2}', '{"surah":"2","ayah":1}'])('gives nothing for %j', (stored) => {
    expect(parsePosition(stored)).toBeNull()
  })
})
