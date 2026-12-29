import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { divisionsFrom } from '../../src/services/parts.ts'
import { countForms, countLetters, countModern, countRoots, countWordsWith, countWritten, filterFrequencies, sizesOf, sumOf } from '../../src/services/statistics.ts'
import { splitBasmalah } from '../../src/services/surah-text.ts'
import { findRoot } from '../../src/services/words.ts'
import type { GeneratedMetadata, GeneratedSurah, MushafDivisions, SurahFile } from '../../src/types/quran.ts'
import type { WordData } from '../../src/types/words.ts'

const read = <T>(path: string) => JSON.parse(readFileSync(`public/data/${path}`, 'utf8')) as T
const data = read<WordData>('words/words.json')
const { surahs } = read<GeneratedMetadata>('quran/metadata.json')
const texts = Array.from({ length: 114 }, (_, i) => splitBasmalah(read<SurahFile>(`quran/surahs/${String(i + 1).padStart(3, '0')}.json`)).ayahs)
const modern = read<{ surahs: GeneratedSurah[] }>('quran/search/simple-clean.json').surahs.map((surah) => splitBasmalah(surah).ayahs)
const starts = surahs.map(({ number }) => ({ surah: number, ayah: 1 }))
const sizes = sizesOf(starts, texts, data)
const total = { ayahs: 6236, words: 77429, letters: 325386 }
const sum = (list: { count: number }[]) => list.reduce((all, { count }) => all + count, 0)

describe('sizes', () => {
  it('of the surahs add up', () => {
    expect(sizes.map(({ ayahs }) => ayahs)).toEqual(surahs.map(({ ayahCount }) => ayahCount))
    expect(sumOf(sizes)).toEqual(total)
  })

  it('have the well-known numbers of letters of two short surahs', () => {
    expect(sizes[0]).toEqual({ ayahs: 7, words: 29, letters: 139 })
    expect(sizes[111]).toEqual({ ayahs: 4, words: 15, letters: 47 })
  })

  it('of the juz add up, and follow their first ayahs', () => {
    const juzs = sizesOf(divisionsFrom(read<MushafDivisions>('quran/divisions.json').quarters).juzs, texts, data)
    expect(juzs).toHaveLength(30)
    expect(sumOf(juzs)).toEqual(total)
    // Juz 1 is 1:1 to 2:141, and juz 30 is surahs 78 to 114.
    expect(juzs[0]!.ayahs).toBe(148)
    expect(juzs[29]).toEqual(sumOf(sizes.slice(77)))
  })

  it('match a separate count of the letters in the original file', () => {
    const letters = readFileSync('public/data/quran/source/tanzil-uthmani.txt', 'utf8')
      .split('\n')
      .map((line) => line.split('|'))
      .filter((fields) => fields.length === 3)
      .map(([surah, ayah, text]) => (ayah === '1' && surah !== '1' && surah !== '9' ? text!.split(' ').slice(4).join(' ') : text!))
      // The letters between U+0621 and U+064A without the tatweel, and the alef with wasla.
      .reduce((all, text) => all + text.replace(/[^\u0621-\u063A\u0641-\u064A\u0671]/g, '').length, 0)
    expect(letters).toBe(total.letters)
  })
})

describe('frequencies', () => {
  it('count every letter and every written word once', () => {
    const letters = countLetters(texts)
    expect(letters).toHaveLength(30)
    expect(sum(letters)).toBe(total.letters)
    const written = countWritten(texts, data)
    expect(sum(written)).toBe(total.words)
    // Nothing but letters and their signs. A few words of the corpus contain a space.
    expect(written.filter(({ name }) => !/^\p{L}[\p{L}\p{M}]*$/u.test(name)).length).toBeLessThan(5)
    const words = countModern(modern)
    expect(sum(words)).toBe(77800)
    expect(words.every(({ name }) => /^\p{Lo}+$/u.test(name))).toBe(true)
  })

  it('of roots and forms are those of their own pages', () => {
    const roots = countRoots(data)
    expect(roots).toHaveLength(1642)
    expect(roots[0]).toEqual({ name: 'أله', count: 2851, root: 'أله' })
    for (const { name, count } of roots.filter((_, i) => i % 50 === 0)) {
      expect(findRoot(data.roots.indexOf(name), '', data).flatMap(({ words }) => words)).toHaveLength(count)
    }
    const forms = countForms(data)
    for (const { name, count, root } of forms.filter((form, i) => i % 50 === 0 && form.root)) {
      expect(findRoot(data.roots.indexOf(root!), name, data).flatMap(({ words }) => words)).toHaveLength(count)
    }
    // One word has two roots.
    expect(sum(roots) - countWordsWith('root', data)).toBe(1)
    expect(countWordsWith('lemma', data)).toBeLessThanOrEqual(sum(forms))
    expect(filterFrequencies(forms, 'رحمن')).toEqual([{ name: expect.any(String) as string, count: 57, root: 'رحم' }])
  })
})
