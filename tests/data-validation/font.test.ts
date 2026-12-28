import { openSync } from 'fontkit'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { DATA_DIR } from '../../scripts/generate-data/build.ts'
import { arabicNumber } from '../../src/services/surah-text.ts'
import type { SurahFile } from '../../src/types/quran.ts'

/**
 * Checks which characters the bundled font has. This does not show that marks are positioned
 * correctly: that needs a person who knows Qur'anic script.
 */
const font = openSync(join(import.meta.dirname, '../../public/fonts/scheherazade-new/scheherazade-new-regular.woff2'))
if (!('characterSet' in font)) throw new Error('Expected a single font, not a collection')
const available = new Set(font.characterSet)

/** Characters are named by code point, because marks are unreadable on their own. */
const missing = (text: string) =>
  [...new Set(text)]
    .map((character) => character.codePointAt(0)!)
    .filter((codePoint) => !available.has(codePoint))
    .map((codePoint) => `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`)

it('has every character of the Uthmani text', () => {
  let text = ''
  for (let surah = 1; surah <= 114; surah++) {
    const file = join(DATA_DIR, `surahs/${String(surah).padStart(3, '0')}.json`)
    text += (JSON.parse(readFileSync(file, 'utf8')) as SurahFile).ayahs.join('')
  }
  expect(new Set(text).size).toBe(70)
  expect(missing(text)).toEqual([])
})

it('has the end-of-ayah sign, its digits and the space before it', () => {
  expect(missing(`\u00A0\u06DD${arabicNumber(1234567890)}`)).toEqual([])
})

it('reports a character that the font does not have', () => {
  expect(missing('\u0628\u65E5')).toEqual(['U+65E5'])
})
