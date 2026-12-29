import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  isPart,
  joinFound,
  markMatches,
  normalizeArabic,
  normalizeTranslation,
  parseQuery,
  parseReference,
  searchLines,
  type SearchLine,
} from '../../src/services/search.ts'
import { splitBasmalah } from '../../src/services/surah-text.ts'
import type { GeneratedMetadata, GeneratedSurah } from '../../src/types/quran.ts'
import type { TranslationFile } from '../../src/types/translation.ts'

const json = <T>(path: string) => JSON.parse(readFileSync(join(import.meta.dirname, '../../public/data', path), 'utf8')) as T
const metadata = json<GeneratedMetadata>('quran/metadata.json')
const surahFiles = <T>(folder: string) =>
  metadata.surahs.map(({ number }) => json<T>(`${folder}/surahs/${String(number).padStart(3, '0')}.json`))
const toLines = (surahs: { ayahs: string[] }[], normalize: (text: string) => string): SearchLine[] =>
  surahs.flatMap(({ ayahs }, s) => ayahs.map((text, a) => ({ surah: s + 1, ayah: a + 1, text: normalize(text) })))

const uthmani = surahFiles<GeneratedSurah>('quran').map(splitBasmalah)
const english = surahFiles<{ ayahs: string[] }>('translations/en/pickthall-1930')
const lines = {
  arabic: toLines(json<{ surahs: GeneratedSurah[] }>('quran/search/simple-clean.json').surahs.map(splitBasmalah), normalizeArabic),
  uthmani: toLines(uthmani, normalizeArabic),
  translation: toLines(english, normalizeTranslation),
}
const find = (input: string, within = '') => {
  const query = parseQuery(input)
  return searchLines(lines[query.source], query, within, metadata).map(({ surah, ayah }) => `${surah}:${ayah}`)
}

describe('Arabic', () => {
  // Counted in the original file, without the app's own code, and without the basmalah before ayah 1.
  const source = readFileSync(join(import.meta.dirname, '../../public/data/quran/source/tanzil-simple-clean.txt'), 'utf8')
  const original = source
    .split('\n')
    .filter((line) => /^\d/.test(line))
    .map((line) => (/^(1|9)\|1\|/.test(line) ? line : line.replace(/^(\d+\|1\|)بسم الله الرحمن الرحيم /, '$1')))
  const count = (word: string) => original.filter((line) => line.includes(word)).length

  it.each(['العالمين', 'الكتاب', 'الرحمن', 'موسى', 'السماوات'])('finds modern spelling: %s', (word) => {
    expect(count(word)).toBeGreaterThan(10)
    expect(find(word)).toHaveLength(count(word))
  })

  it('counts the basmalah only where it is an ayah or part of one', () => {
    expect(find('"بسم الله الرحمن الرحيم"')).toEqual(['1:1', '27:30'])
  })

  it.each([
    ['vowel signs', 'الْعَالَمِينَ', 'العالمين'],
    ['alef without hamza', 'ابراهيم', 'إبراهيم'],
    ['teh marbuta typed as heh', 'الصلاه', 'الصلاة'],
    ['alef maksura typed as yeh', 'موسي', 'موسى'],
    ['Persian letters', 'الکتاب', 'الكتاب'],
    ['tatweel and punctuation', '«الكتـــاب»،', 'الكتاب'],
  ])('treats %s in the same way', (_, typed, plain) => {
    expect(find(plain).length).toBeGreaterThan(0)
    expect(find(typed)).toEqual(find(plain))
  })

  it('needs every word, in any order, but a phrase exactly', () => {
    expect(find('الرحيم الرحمن')).toEqual(find('الرحمن الرحيم'))
    expect(find('"الرحيم الرحمن"')).toEqual([])
    expect(find('"الرحمن الرحيم"').length).toBeGreaterThan(3)
  })

  it('finds every ayah when it is copied from the reader', () => {
    const missed = uthmani.flatMap(({ ayahs }, s) =>
      ayahs.flatMap((text, a) => {
        const { source, terms } = parseQuery(`"${text}\u00A0\u06DD\u0661\u0662"`)
        const line = lines[source].find(({ surah, ayah }) => surah === s + 1 && ayah === a + 1)!
        return terms.length === 1 && line.text.includes(terms[0]!) ? [] : [`${s + 1}:${a + 1}`]
      }),
    )
    expect(missed).toEqual([])
  })
})

describe('English', () => {
  it('ignores case, accents, apostrophes and punctuation', () => {
    expect(normalizeTranslation('The Qur’ân, Ṣâliḥ—“Say:”')).toBe('the quran salih say')
    expect(find('quran')).toEqual(find("QUR'ÂN"))
    expect(find('quran').length).toBeGreaterThan(40)
  })

  it('finds the beginning of a word, not the middle', () => {
    expect(find('merci')).toContain('1:1')
    const ayahs = find('art').map((ref) => ref.split(':').map(Number))
    expect(ayahs.length).toBeGreaterThan(10)
    for (const [surah, ayah] of ayahs) expect(english[surah! - 1]!.ayahs[ayah! - 1]).toMatch(/\bart/i)
  })

  it('finds a phrase across punctuation', () => {
    expect(find('"the beneficent the merciful"')).toContain('1:1')
    expect(find('“merciful the beneficent”')).not.toContain('1:1')
    expect(find('merciful beneficent')).toContain('1:1')
  })

  it('marks what was found, without changing the text', () => {
    expect(markMatches('The Qur’ân, (the) Quran.', ['quran'])).toEqual([
      { text: 'The ', match: false },
      { text: 'Qur’ân', match: true },
      { text: ', (the) ', match: false },
      { text: 'Quran', match: true },
      { text: '.', match: false },
    ])
    for (const { ayahs } of english) {
      for (const text of ayahs) {
        const parts = markMatches(text, ['the', 'lord of'])
        expect(parts.map((part) => part.text).join('')).toBe(text)
        const found = ['the', 'lord of'].some((term) => ` ${normalizeTranslation(text)}`.includes(` ${term}`))
        expect(parts.some(({ match }) => match)).toBe(found)
      }
    }
  })
})

it('finds Indonesian words, with or without signs', () => {
  expect(normalizeTranslation('Al-Qur’an, “rāji‘ūn” (salat)')).toBe('al quran rajiun salat')
  expect(normalizeTranslation('ʻArasy')).toBe(normalizeTranslation('Arasy'))
  // As QuranEnc writes them, with an invisible hyphen.
  expect(normalizeTranslation('Al-Qur`an memper\u00ADsekutukan')).toBe('al quran mempersekutukan')
})

describe('Japanese', () => {
  const japanese = json<TranslationFile>('translations/ja/quranenc-saeed-sato/translation.json')
  const lines = toLines(japanese.surahs, normalizeTranslation)
  const search = (input: string) => searchLines(lines, parseQuery(input), '', metadata).map(({ surah, ayah }) => `${surah}:${ayah}`)

  it('finds a word anywhere, because there are no spaces', () => {
    expect(search('愛深き')).toContain('1:1')
    expect(search('慈悲 アッラー')).toContain('1:1')
    // Every ayah that has the word, and no other.
    const having = japanese.surahs.flatMap(({ ayahs }, index) =>
      ayahs.flatMap((text, at) => (text.replaceAll('*', '').includes('天使たち') ? [`${index + 1}:${at + 1}`] : [])),
    )
    expect(having.length).toBeGreaterThan(20)
    expect(search('天使たち')).toEqual(having)
  })

  it('ignores the stars and the width of letters, but not the marks of kana', () => {
    expect(search('アッラーの御名')).toContain('1:1')
    expect(search('ｱｯﾗｰの御名')).toEqual(search('アッラーの御名'))
    expect(normalizeTranslation('か\u3099')).toBe('が')
    expect(normalizeTranslation('が')).not.toBe(normalizeTranslation('か'))
  })

  it('marks what was found, without changing the text', () => {
    expect(markMatches('慈愛深き*アッラー*の御名', ['アッラーの'])).toEqual([
      { text: '慈愛深き*', match: false },
      { text: 'アッラー*の', match: true },
      { text: '御名', match: false },
    ])
  })

  it('reads an ayah number in full-width digits', () => {
    expect(parseReference('２：２５５', metadata)).toEqual({ surah: 2, ayah: 255 })
  })
})

it('joins what was found in several translations, in the order of the Qur\'an', () => {
  const at = (surah: number, ayah: number) => ({ surah, ayah })
  expect(joinFound([[at(2, 9), at(10, 1)], [at(2, 9), at(2, 10), at(3, 1)], []])).toEqual([at(2, 9), at(2, 10), at(3, 1), at(10, 1)])
  expect(joinFound([])).toEqual([])
})

it('finds nothing for an empty query', () => {
  for (const input of ['', '  ', '""', '!?', 'َ']) expect(find(input), input).toEqual([])
})

const unknownParts = ['s0', 's115', 's999', 'j0', 'j31', 'x1', 's1x', 's', 'S2', 's02', 'j030', ' ', '2']

it('limits the results to a surah or a juz', () => {
  const all = find('Allah')
  const bySurah = metadata.surahs.flatMap(({ number }) => find('Allah', `s${number}`))
  const byJuz = metadata.juzs.flatMap((_, i) => find('Allah', `j${i + 1}`))
  expect(bySurah).toEqual(all)
  expect(byJuz).toEqual(all)
  expect(find('Allah', 's112')).toEqual(['112:1', '112:2'])
  expect(['s1', 's114', 'j1', 'j30'].every((part) => isPart(part, metadata))).toBe(true)
  expect(['', ...unknownParts].some((part) => isPart(part, metadata))).toBe(false)
})

it.each(unknownParts)('never searches more widely because a part does not exist: %j', (part) => {
  expect(() => find('Allah', part)).toThrow('Unknown part')
  expect(() => find('', part)).toThrow('Unknown part')
})

it('reads an ayah number', () => {
  expect(parseReference(' 2:255 ', metadata)).toEqual({ surah: 2, ayah: 255 })
  expect(parseReference('٢:٢٥٥', metadata)).toEqual({ surah: 2, ayah: 255 })
  for (const input of ['2:287', '0:1', '115:1', '2:0', '2', '2:255 x', '']) expect(parseReference(input, metadata), input).toBeNull()
})
