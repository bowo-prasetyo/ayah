import type { AyahRef, GeneratedMetadata } from '../types/quran.ts'

/**
 * Which text is searched:
 * - "arabic": Tanzil Simple Clean, in the modern spelling that people type.
 * - "uthmani": the text that the reader shows, for words copied from it. Its spelling differs.
 * - "translation": the translation that the reader has chosen.
 */
export type SearchSource = 'arabic' | 'uthmani' | 'translation'

export interface Query {
  source: SearchSource
  /** Normalized words and phrases. An ayah must contain all of them. */
  terms: string[]
}

/** An ayah with its normalized text, which exists only in memory and is never shown. */
export interface SearchLine extends AyahRef {
  text: string
}

/** Vowel signs, tatweel, small letters and pause marks, and invisible direction signs. */
const ARABIC_MARKS = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06DC\u06DE-\u06ED\u08D3-\u08FF\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g
/** Signs of the Uthmani spelling that modern spelling does not have. */
const UTHMANI = /[\u0670\u0671\u06D6-\u06ED]/
const LETTERS: Record<string, string> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ٱ: 'ا',
  ى: 'ي',
  ة: 'ه',
  // Persian and Urdu keyboards.
  ی: 'ي',
  ک: 'ك',
  ہ: 'ه',
  ۃ: 'ه',
}

/** Unifies letters that are often typed in place of each other. Applied to the query and to the text. */
export const normalizeArabic = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/\u06DD?[\u0660-\u0669]+/g, ' ') // the ayah number, when a whole ayah was copied
    .replace(ARABIC_MARKS, '')
    .replace(/[أإآٱىةیکہۃ]/g, (letter) => LETTERS[letter]!)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/**
 * Ignores case, accents, apostrophes and punctuation. `positions` gives the place of every
 * character of the result in the original text.
 */
function readLatin(original: string): { text: string; positions: number[] } {
  let text = ''
  const positions: number[] = []
  for (let i = 0; i < original.length; i++) {
    for (const character of original[i]!.normalize('NFD').toLowerCase()) {
      if (/[\p{M}'’‘ʼʻ`\u00AD]/u.test(character)) continue
      const isLetter = /[\p{L}\p{N}]/u.test(character)
      if (!isLetter && (text === '' || text.endsWith(' '))) continue
      text += isLetter ? character : ' '
      positions.push(i)
    }
  }
  return { text, positions }
}

export const normalizeLatin = (text: string) => readLatin(text).text.trim()

/** Reads what was typed. Words in quotation marks form a phrase. */
export function parseQuery(input: string): Query {
  const source = !/\p{Script=Arabic}/u.test(input) ? 'translation' : UTHMANI.test(input) ? 'uthmani' : 'arabic'
  const normalize = source === 'translation' ? normalizeLatin : normalizeArabic
  const terms = [...input.matchAll(/["“”„«»]([^"“”„«»]*)|[^\s"“”„«»]+/g)].flatMap(([word, phrase]) => {
    const term = normalize(phrase ?? word)
    return term ? [term] : []
  })
  return { source, terms: [...new Set(terms)] }
}

/** An ayah number such as 2:255, or null. */
export function parseReference(input: string, { surahs }: Pick<GeneratedMetadata, 'surahs'>): AyahRef | null {
  const latin = input.replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
  const [, surah, ayah] = /^\s*(\d{1,3})\s*:\s*(\d{1,3})\s*$/.exec(latin)?.map(Number) ?? []
  const info = surahs[(surah ?? 0) - 1]
  return info && ayah! >= 1 && ayah! <= info.ayahCount ? { surah: surah!, ayah: ayah! } : null
}

/** The first ayah of a part of the Qur'an, and the first ayah after it. The part is "s2" (surah) or "j30" (juz). Null if it does not exist. */
function rangeOf(within: string, { surahs, juzs }: Pick<GeneratedMetadata, 'surahs' | 'juzs'>): [AyahRef, AyahRef] | null {
  const number = Number(within.slice(1))
  const end = { surah: surahs.length + 1, ayah: 1 }
  if (/^s[1-9]\d*$/.test(within) && surahs[number - 1]) return [{ surah: number, ayah: 1 }, { surah: number + 1, ayah: 1 }]
  if (/^j[1-9]\d*$/.test(within) && juzs[number - 1]) return [juzs[number - 1]!, juzs[number] ?? end]
  return null
}

export const isPart = (within: string, metadata: Pick<GeneratedMetadata, 'surahs' | 'juzs'>) => rangeOf(within, metadata) !== null

const isBefore = (a: AyahRef, b: AyahRef) => a.surah < b.surah || (a.surah === b.surah && a.ayah < b.ayah)

/**
 * Finds the ayahs that contain every term, in the order of the Qur'an. Arabic terms can be any part
 * of a word, because Arabic joins "and", "the" and others to it. Terms in a translation are the beginning of a word.
 *
 * `within` is a part, or empty for the whole Qur'an. An unknown part is an error, never a wider search.
 */
export function searchLines(
  lines: SearchLine[],
  { source, terms }: Query,
  within: string,
  metadata: Pick<GeneratedMetadata, 'surahs' | 'juzs'>,
): AyahRef[] {
  const range = within === '' ? null : rangeOf(within, metadata)
  if (within !== '' && !range) throw new Error(`Unknown part of the Qur'an: ${within}`)
  if (terms.length === 0) return []
  const wanted = source === 'translation' ? terms.map((term) => ` ${term}`) : terms
  return lines
    .filter((line) => wanted.every((term) => ` ${line.text}`.includes(term)))
    .filter((line) => !range || (!isBefore(line, range[0]) && isBefore(line, range[1])))
    .map(({ surah, ayah }) => ({ surah, ayah }))
}

/** Divides a translation into parts that match a term and parts that do not. Joined, they give the text again. */
export function markMatches(original: string, terms: string[]): { text: string; match: boolean }[] {
  const { text, positions } = readLatin(original)
  const matched = new Array<boolean>(original.length).fill(false)
  for (const term of terms) {
    for (let at = ` ${text}`.indexOf(` ${term}`); at >= 0; at = ` ${text}`.indexOf(` ${term}`, at + 1)) {
      matched.fill(true, positions[at], positions[at + term.length - 1]! + 1)
    }
  }
  const parts: { text: string; match: boolean }[] = []
  for (let i = 0; i < original.length; i++) {
    const last = parts.at(-1)
    if (last && last.match === matched[i]) last.text += original[i]
    else parts.push({ text: original[i]!, match: matched[i]! })
  }
  return parts
}
