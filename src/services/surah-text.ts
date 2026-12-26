import type { GeneratedSurah, SurahInfo } from '../types/quran.ts'

/**
 * Separates the basmalah from ayah 1 for display. The text is only divided at the recorded
 * position: joining the parts with a space gives the stored text again.
 */
export function splitBasmalah({ basmalahLength, ayahs }: GeneratedSurah): { basmalah: string | null; ayahs: string[] } {
  if (basmalahLength === 0) return { basmalah: null, ayahs }
  const [first = '', ...rest] = ayahs
  return { basmalah: first.slice(0, basmalahLength), ayahs: [first.slice(basmalahLength + 1), ...rest] }
}

/** Ayah number in Arabic-Indic digits, as used in the end-of-ayah sign. */
export const arabicNumber = (number: number) =>
  String(number).replace(/\d/g, (digit) => String.fromCharCode(0x660 + Number(digit)))

/** Ignores case, spaces and punctuation, so "al baqara" finds "Al-Baqara". */
const simplify = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Finds surahs by number, Arabic name, transliteration or English name. */
export function filterSurahs(surahs: SurahInfo[], query: string): SurahInfo[] {
  const wanted = simplify(query)
  if (wanted === '') return surahs
  if (/^\d+$/.test(wanted)) return surahs.filter((surah) => surah.number === Number(wanted))
  return surahs.filter((surah) =>
    [surah.name, surah.transliteration, surah.englishName].some((name) => simplify(name).includes(wanted)),
  )
}
