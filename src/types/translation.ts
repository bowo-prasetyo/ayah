/** The content of a surah file of a translation. Shared by the app and the generator. */
export interface GeneratedTranslationSurah {
  notice: string
  number: number
  /** One entry per ayah, in the numbering of the Arabic text. */
  ayahs: string[]
  /** For readers who compare with the printed book. Missing if it numbers this surah in the same way. */
  numberingNote?: string
  /** In the order of the text. Missing if Ayah has the translation without its footnotes. */
  notes?: TranslationNote[]
}

export interface TranslationNote {
  ayah: number
  /** As in the original. */
  number: number
  /** Where its mark stands: after this many characters of the ayah. */
  at: number
  text: string
}

/** The content of a file with a whole translation. */
export interface TranslationFile {
  notice: string
  surahs: { ayahs: string[]; notes: TranslationNote[] }[]
}
