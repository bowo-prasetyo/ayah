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

/** All ayahs, normalized for searching. Prepared once, only in memory. */
export async function loadLines(source: SearchSource, translation: TranslationId): Promise<SearchLine[]> {
  const key = source === 'translation' ? translation : source
  const known = prepared.get(key)
  if (known) return known
  const surahs =
    source === 'translation'
      ? (await everySurah((number) => loadTranslation(translation, number))).map(({ ayahs }) => ayahs)
      : await loadTexts(source)
  const normalize = source === 'translation' ? normalizeTranslation : normalizeArabic
  const lines = surahs.flatMap((ayahs, s) => ayahs.map((text, a) => ({ surah: s + 1, ayah: a + 1, text: normalize(text) })))
  prepared.set(key, lines)
  return lines
}
