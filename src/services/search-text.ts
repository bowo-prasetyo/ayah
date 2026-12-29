import type { GeneratedSurah } from '../types/quran.ts'
import { loadSearchText, loadSurah, loadTranslation } from './quran-data.ts'
import { normalizeArabic, normalizeEnglish, type SearchLine, type SearchSource } from './search.ts'
import { splitBasmalah } from './surah-text.ts'

/** The only translation for now. */
export const SEARCHED_TRANSLATION = 'pickthall-1930'

const everySurah = <T>(load: (number: number) => Promise<T>) =>
  Promise.all(Array.from({ length: 114 }, (_, index) => load(index + 1)))

/** The basmalah before ayah 1 is left out: only in 1:1 is it an ayah, and in 27:30 part of one. */
const withoutBasmalah = (surahs: GeneratedSurah[]) => surahs.map((surah) => splitBasmalah(surah).ayahs)

const readers: Record<SearchSource, () => Promise<string[][]>> = {
  arabic: async () => withoutBasmalah((await loadSearchText()).surahs),
  uthmani: async () => withoutBasmalah(await everySurah(loadSurah)),
  english: async () => (await everySurah((number) => loadTranslation(SEARCHED_TRANSLATION, number))).map(({ ayahs }) => ayahs),
}

/** The unchanged text of every ayah, by surah. */
export const loadTexts = (source: SearchSource): Promise<string[][]> => readers[source]()

const prepared = new Map<SearchSource, SearchLine[]>()

/** All ayahs, normalized for searching. Prepared once, only in memory. */
export async function loadLines(source: SearchSource): Promise<SearchLine[]> {
  const known = prepared.get(source)
  if (known) return known
  const surahs = await loadTexts(source)
  const normalize = source === 'english' ? normalizeEnglish : normalizeArabic
  const lines = surahs.flatMap((ayahs, s) => ayahs.map((text, a) => ({ surah: s + 1, ayah: a + 1, text: normalize(text) })))
  prepared.set(source, lines)
  return lines
}
