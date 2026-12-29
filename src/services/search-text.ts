import type { GeneratedSurah } from '../types/quran.ts'
import { loadSearchText, loadSurah, loadTranslation } from './quran-data.ts'
import { normalizeArabic, normalizeTranslation, type SearchLine, type SearchSource } from './search.ts'
import { splitBasmalah } from './surah-text.ts'
import type { TranslationId } from './translations.ts'

const everySurah = <T>(load: (number: number) => Promise<T>) =>
  Promise.all(Array.from({ length: 114 }, (_, index) => load(index + 1)))

/** The basmalah before ayah 1 is left out: only in 1:1 is it an ayah, and in 27:30 part of one. */
const withoutBasmalah = (surahs: GeneratedSurah[]) => surahs.map((surah) => splitBasmalah(surah).ayahs)

const readers: Record<Exclude<SearchSource, 'translation'>, () => Promise<string[][]>> = {
  arabic: async () => withoutBasmalah((await loadSearchText()).surahs),
  uthmani: async () => withoutBasmalah(await everySurah(loadSurah)),
}

/** The unchanged text of every ayah, by surah. */
export const loadTexts = (source: keyof typeof readers): Promise<string[][]> => readers[source]()

const prepared = new Map<keyof typeof readers | TranslationId, SearchLine[]>()

/** All ayahs of a text or a translation, normalized for searching. Prepared once, only in memory. */
export async function loadLines(key: keyof typeof readers | TranslationId): Promise<SearchLine[]> {
  const known = prepared.get(key)
  if (known) return known
  const isArabic = key === 'arabic' || key === 'uthmani'
  const surahs = isArabic ? await loadTexts(key) : (await everySurah((number) => loadTranslation(key, number))).map(({ ayahs }) => ayahs)
  const normalize = isArabic ? normalizeArabic : normalizeTranslation
  const lines = surahs.flatMap((ayahs, s) => ayahs.map((text, a) => ({ surah: s + 1, ayah: a + 1, text: normalize(text) })))
  prepared.set(key, lines)
  return lines
}
