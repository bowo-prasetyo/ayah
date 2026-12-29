import type { GeneratedTranslationSurah, TranslationNote } from '../types/translation.ts'
import { TRANSLATIONS, type Preferences } from './preferences.ts'

export type TranslationId = Preferences['translations'][number]

interface TranslationInfo {
  /** Its name in the settings. */
  option: string
  /** The name of its language in English, for sentences of the interface. */
  language: string
  lang: string
  by: string
  /** How much is downloaded to save it, if that is the reader's choice. English is always saved, because search can always use it. */
  download?: string
  /** What a reader has to know to understand its text. */
  remark?: string
}

export const TRANSLATION_INFO: Record<TranslationId, TranslationInfo> = {
  'pickthall-1930': { option: 'English: Pickthall, 1930', language: 'English', lang: 'en', by: 'by Marmaduke Pickthall (1930)' },
  'quranenc-indonesian-affairs': {
    option: 'Indonesia: Kemenag, QuranEnc.com',
    language: 'Indonesian',
    lang: 'id',
    by: 'by the Ministry of Religious Affairs of Indonesia, published by QuranEnc.com (version 1.0.1)',
    download: '0.4 MB',
  },
  'quranenc-saeed-sato': {
    option: 'Japanese: Saeed Sato, QuranEnc.com',
    language: 'Japanese',
    lang: 'ja',
    by: 'by Saeed Sato, published by QuranEnc.com (version 1.0.13)',
    download: '0.7 MB',
    remark: 'For the terms with a star (*), the footnotes of the Japanese translation refer to a glossary, which QuranEnc.com does not include.',
  },
}

/** Which translations are searched, and shown with what was found in them. A reader who has chosen none can still search. */
export const searchedTranslations = (chosen: Preferences['translations']): Preferences['translations'] =>
  chosen.length === 0 ? ['pickthall-1930'] : chosen

/** For example "English by Marmaduke Pickthall (1930); Japanese by Saeed Sato". */
export const nameTranslations = (ids: Preferences['translations']) =>
  ids.map((id) => `${TRANSLATION_INFO[id].language} ${TRANSLATION_INFO[id].by}`).join('; ')

/** For example "English and Japanese". */
export const nameLanguages = (ids: readonly TranslationId[]) =>
  new Intl.ListFormat('en-GB').format(ids.map((id) => TRANSLATION_INFO[id].language))

/** Which translations are in these lists, in the usual order. */
export const translationsIn = (lists: TranslationId[][]): TranslationId[] => TRANSLATIONS.filter((id) => lists.some((ids) => ids.includes(id)))

/** Says what the translations are, and by whom. */
export function describeTranslations(ids: Preferences['translations'], { of = '', notReplacing = false } = {}): string {
  const [first] = ids
  if (!first) return ''
  if (ids.length > 1) {
    const but = notReplacing ? ', not replacements for the Arabic' : ''
    return `The translations are interpretations of the meaning${of}${but}: ${nameTranslations(ids)}.`
  }
  const { language, by } = TRANSLATION_INFO[first]
  return `The ${language} is an interpretation of the meaning${of} ${by}${notReplacing ? ', not a replacement for the Arabic' : ''}.`
}

/** What a reader has to know about the texts of the translations. */
export const remarksOn = (ids: Preferences['translations']) => ids.flatMap((id) => TRANSLATION_INFO[id].remark ?? [])

/** One ayah of a translation. */
export interface ShownTranslation {
  id: TranslationId
  text: string
  notes?: TranslationNote[] | undefined
}

export function notesByAyah({ notes = [] }: Pick<GeneratedTranslationSurah, 'notes'>): Map<number, TranslationNote[]> {
  const byAyah = new Map<number, TranslationNote[]>()
  for (const note of notes) byAyah.set(note.ayah, [...(byAyah.get(note.ayah) ?? []), note])
  return byAyah
}

/** Divides a text after each place with a footnote mark. Joined, the parts give the text again. */
export function splitAtNotes(text: string, notes: TranslationNote[]): { text: string; note: number | null }[] {
  const places = [0, ...notes.map(({ at }) => at), text.length]
  return places.slice(1).map((end, index) => ({ text: text.slice(places[index], end), note: notes[index]?.number ?? null }))
}

/** Those that are saved for offline reading only if the reader wants them. */
export const OPTIONAL_TRANSLATIONS = TRANSLATIONS.filter((id) => TRANSLATION_INFO[id].download)
