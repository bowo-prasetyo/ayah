/** The content of a surah file of a translation. Shared by the app and the generator. */
export interface GeneratedTranslationSurah {
  notice: string
  number: number
  /** One entry per ayah, in the numbering of the Arabic text. */
  ayahs: string[]
}
