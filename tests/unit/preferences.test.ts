import { describe, expect, it } from 'vitest'
import { DEFAULTS, parsePosition, parsePreferences } from '../../src/services/preferences.ts'

describe('parsePreferences', () => {
  it('reads valid preferences', () => {
    const stored = { theme: 'dark', textSize: 150, lineSpacing: 'wide', translation: 'pickthall-1930' }
    expect(parsePreferences(JSON.stringify(stored))).toEqual(stored)
  })

  it.each([null, '', 'not JSON', 'null', '5', '[]', '{}'])('uses the defaults for %j', (stored) => {
    expect(parsePreferences(stored)).toEqual(DEFAULTS)
  })

  it('replaces only the invalid values', () => {
    expect(parsePreferences('{"theme":"dark","textSize":900,"lineSpacing":2}')).toEqual({ ...DEFAULTS, theme: 'dark' })
    expect(parsePreferences('{"textSize":"150"}')).toEqual(DEFAULTS)
    expect(parsePreferences('{"translation":"other"}').translation).toBe('none')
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
