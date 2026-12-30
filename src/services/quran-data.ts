import type { AyahRef, GeneratedMetadata, GeneratedSurah, MushafDivisions, MushafPages, SurahFile } from '../types/quran.ts'
import type { ThemeIndex } from '../types/themes.ts'
import type { GeneratedTranslationSurah, TranslationFile } from '../types/translation.ts'
import type { WordData } from '../types/words.ts'
import { TRANSLATION_INFO, type ShownTranslation, type TranslationId } from './translations.ts'

const cache = new Map<string, Promise<unknown>>()

/**
 * Loads a generated data file once. This cache is only in memory. For offline reading, the service
 * worker answers the requests from the files it has saved. A failed request is not remembered, so it can be retried.
 */
function load<T>(path: string): Promise<T> {
  const cached = cache.get(path)
  if (cached) return cached as Promise<T>

  const request = fetch(`${import.meta.env.BASE_URL}data/${path}`).then((response) => {
    if (!response.ok) throw new Error(`Could not load ${path}: ${response.status}`)
    return response.json() as Promise<T>
  })
  cache.set(path, request)
  request.catch(() => cache.delete(path))
  return request
}

const surahFile = (number: number) => `surahs/${String(number).padStart(3, '0')}.json`

export const loadMetadata = () => load<GeneratedMetadata>('quran/metadata.json')

export const loadPages = () => load<MushafPages>('quran/pages.json')

export const loadDivisions = () => load<MushafDivisions>('quran/divisions.json')

export const loadSurah = (number: number) => load<SurahFile>(`quran/${surahFile(number)}`)

/** The text in modern spelling. Only for searching, never shown. */
export const loadSearchText = () => load<{ notice: string; surahs: GeneratedSurah[] }>('quran/search/simple-clean.json')

/** The grammar and the roots of all words. */
export const loadWords = () => load<WordData>('words/words.json')

/** The subject index of a book from 1930. */
export const loadThemes = () => load<ThemeIndex>('themes/pickthall-1930-index/index.json')

/** The file of a translation that has one for all surahs, below `data/`. */
export const translationFile = (id: TranslationId) => `translations/${TRANSLATION_INFO[id].lang}/${id}/translation.json`

export async function loadTranslation(translation: TranslationId, number: number): Promise<GeneratedTranslationSurah> {
  if (translation === 'pickthall-1930') return load(`translations/en/pickthall-1930/${surahFile(number)}`)
  // One file for all surahs: saving a hundred more files for offline reading would be slow on some phones.
  const { notice, surahs } = await load<TranslationFile>(translationFile(translation))
  const surah = surahs[number - 1]
  if (!surah) throw new Error(`Surah ${number} does not exist`)
  return { notice, number, ...surah }
}

/** One ayah in several translations, in their order. Those that cannot be loaded do not hide the others, and are named. */
export async function loadTranslationsOf({ surah, ayah }: AyahRef, ids: readonly TranslationId[]) {
  const translations: ShownTranslation[] = []
  const failed: TranslationId[] = []
  const files = await Promise.allSettled(ids.map((id) => loadTranslation(id, surah)))
  files.forEach((file, index) => {
    const id = ids[index]!
    // A damaged file can also lack the ayah.
    const text = file.status === 'fulfilled' && file.value.ayahs[ayah - 1]
    if (!text) return failed.push(id)
    const notes = file.value.notes?.filter((note) => note.ayah === ayah) ?? []
    translations.push({ id, text, notes: notes.length > 0 ? notes : undefined })
  })
  return { translations, failed }
}
