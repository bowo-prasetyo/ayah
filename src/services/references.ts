import type { AyahRef, SurahInfo } from '../types/quran.ts'

/** Splits a text at the ayahs that it names, such as 2:255. The parts together are the same text. */
export function splitReferences(text: string, surahs: SurahInfo[]): { text: string; to: AyahRef | null }[] {
  // The parentheses keep what is found, so every second part is a group of numbers.
  return text
    .split(/(\d+(?::\d+)+)/)
    .map((part) => {
      // Not "05:30", which is a time.
      const [, surah, ayah] = /^([1-9]\d{0,2}):([1-9]\d{0,2})$/.exec(part)?.map(Number) ?? []
      const exists = surah && ayah && ayah <= (surahs[surah - 1]?.ayahCount ?? 0)
      return { text: part, to: exists ? { surah, ayah } : null }
    })
    .filter((part) => part.text !== '')
}
