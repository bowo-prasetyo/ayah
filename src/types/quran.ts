/** The shape of the generated files in public/data/quran. Shared by the app and the generator. */

export interface AyahRef {
  surah: number
  ayah: number
}

export interface SurahInfo {
  number: number
  name: string
  transliteration: string
  englishName: string
  revelationType: 'Meccan' | 'Medinan'
  revelationOrder: number
  ayahCount: number
  rukuCount: number
}

/** Where a classification comes from. None of them is universally agreed. */
export interface Classification {
  source: string
  sourceVersion: string
  convention: string
  note: string
}

export const CLASSIFIED = ['revelation', 'juzs', 'hizbQuarters', 'manzils', 'rukus', 'pages', 'sajdahs'] as const

export interface QuranMetadata {
  notice: string
  surahs: SurahInfo[]
  /** Each entry is the first ayah of that division; the index is its number minus one. */
  juzs: AyahRef[]
  /** As given by Tanzil. Ayah shows those of divisions.json. */
  hizbQuarters: AyahRef[]
  manzils: AyahRef[]
  rukus: AyahRef[]
  /** As given by Tanzil. Ayah shows those of pages.json. */
  pages: AyahRef[]
  /**
   * The provider's label is not a ruling: schools of law differ on the number of sajdahs and
   * on whether they are obligatory.
   */
  sajdahs: (AyahRef & { tanzilClassification: 'recommended' | 'obligatory' })[]
}

/** The content of pages.json. The page numbers that Ayah shows, not those of `QuranMetadata`. */
export interface MushafPages {
  notice: string
  /** The Mushaf that the page numbers belong to. Printings differ. */
  layout: string
  /** The first ayah of each page. Every page starts with a new ayah. */
  starts: AyahRef[]
}

/** The content of divisions.json. */
export interface MushafDivisions {
  notice: string
  /**
   * The first ayah of each quarter of a hizb. A hizb has 4 quarters and a juz has 2 hizb, so every
   * 4th entry also begins a hizb, and every 8th a juz.
   */
  quarters: AyahRef[]
}

/** The content of metadata.json. */
export interface GeneratedMetadata extends QuranMetadata {
  readingTradition: { qiraah: string; riwayah: string; orthography: string; ayahNumbering: string }
  classifications: Record<(typeof CLASSIFIED)[number], Classification>
}

export interface GeneratedSurah {
  /**
   * Length, in UTF-16 code units, of the basmalah that precedes ayah 1, without the space
   * after it. Zero if there is none. The basmalah stays in the text of ayah 1; this only
   * lets the reader show it on a separate line.
   */
  basmalahLength: number
  ayahs: string[]
}

/** The content of a file in surahs/. */
export interface SurahFile extends GeneratedSurah {
  notice: string
  number: number
}
