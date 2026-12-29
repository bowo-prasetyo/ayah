import type { AyahRef } from '../types/quran.ts'
import type { WordData } from '../types/words.ts'
import { partOf } from './parts.ts'
import { normalizeArabic } from './search.ts'
import { lemmaName, wordsIn } from './words.ts'

/*
 * Every number is counted on the device from the files that the app shows, so that it cannot differ from them.
 * The rules are explained to the reader on the page of the statistics, and in section 4.7 of the design document.
 */

export interface Size {
  ayahs: number
  words: number
  letters: number
}
export type Measure = keyof Size

export interface Frequency {
  name: string
  count: number
  /** The root of a dictionary form, if all its words have the same one. */
  root?: string
}

/** Forms of alef, waw and yeh are counted as the letter that carries the hamza or the wasla. */
const CARRIERS: Record<string, string> = { أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ؤ: 'و', ئ: 'ي', ى: 'ي' }

/** The letters of a text as it is written. Vowel signs, small letters and a hamza above the line are signs, not letters. */
export const lettersIn = (text: string): string[] => (text.match(/\p{Lo}/gu) ?? []).map((letter) => CARRIERS[letter] ?? letter)

/** The size of every part. `starts` are the first ayahs of the parts, and `texts` the Uthmani text by surah. */
export function sizesOf(starts: AyahRef[], texts: string[][], { surahs }: WordData): Size[] {
  const sizes = starts.map((): Size => ({ ayahs: 0, words: 0, letters: 0 }))
  texts.forEach((ayahs, s) =>
    ayahs.forEach((text, a) => {
      const size = sizes[partOf(starts, { surah: s + 1, ayah: a + 1 }) - 1]!
      size.ayahs++
      size.words += surahs[s]![a]!.length
      size.letters += lettersIn(text).length
    }),
  )
  return sizes
}

export const sumOf = (sizes: Size[]): Size => ({
  ayahs: sizes.reduce((sum, { ayahs }) => sum + ayahs, 0),
  words: sizes.reduce((sum, { words }) => sum + words, 0),
  letters: sizes.reduce((sum, { letters }) => sum + letters, 0),
})

/** The most frequent first. What is equally frequent stays in the order of the Qur'an. */
function count(names: Iterable<string>): Frequency[] {
  const counts = new Map<string, number>()
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
}

export const countLetters = (texts: string[][]) => count(texts.flat().flatMap(lettersIn))

/** Words with all their signs. The pause signs after a word do not belong to it. */
export const countWritten = (texts: string[][], data: WordData) =>
  count(
    texts.flatMap((ayahs, s) =>
      ayahs.flatMap((text, a) => wordsIn(text, { surah: s + 1, ayah: a + 1 }, data).map(({ start, end }) => text.slice(start, end))),
    ),
  )

/** Words of the text in modern spelling, which has no vowel signs, between spaces. */
export const countModern = (texts: string[][]) => count(texts.flat().flatMap((text) => text.split(' ')))

/** A word is counted once for each different name that `namesOf` finds in its parts. */
function countParts({ surahs, analyses }: WordData, namesOf: (part: WordData['analyses'][number][number]) => string | undefined) {
  const names = analyses.map((parts) => [...new Set(parts.map(namesOf).filter((name) => name !== undefined))])
  return count(surahs.flat(2).flatMap((number) => names[number]!))
}

/** How many words have a root, or a dictionary form. A few words have two, and are counted here once. */
export function countWordsWith(kind: 'root' | 'lemma', { surahs, analyses }: WordData): number {
  const has = analyses.map((parts) => parts.some((part) => part[kind] !== undefined))
  return surahs.flat(2).filter((number) => has[number]).length
}

export const countRoots = (data: WordData): Frequency[] =>
  countParts(data, ({ root }) => (root === undefined ? undefined : data.roots[root])).map((item) => ({ ...item, root: item.name }))

export function countForms(data: WordData): Frequency[] {
  const rootsOf = new Map<string, Set<number | undefined>>()
  for (const { lemma, root } of data.analyses.flat()) {
    if (lemma === undefined) continue
    const name = lemmaName(data.lemmas[lemma]!)
    rootsOf.set(name, (rootsOf.get(name) ?? new Set()).add(root))
  }
  return countParts(data, ({ lemma }) => (lemma === undefined ? undefined : lemmaName(data.lemmas[lemma]!))).map((item) => {
    const [root, ...others] = rootsOf.get(item.name)!
    return root === undefined || others.length > 0 ? item : { ...item, root: data.roots[root]! }
  })
}

/** What was typed can be any part of a word. Vowel signs and forms of alef make no difference. */
export function filterFrequencies(list: Frequency[], query: string): Frequency[] {
  const wanted = normalizeArabic(query).replaceAll(' ', '')
  return wanted ? list.filter(({ name }) => normalizeArabic(name).replaceAll(' ', '').includes(wanted)) : list
}
