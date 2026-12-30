/** The content of the file with the subject index of a book. Shared by the app and the generator. */
export interface ThemeIndex {
  notice: string
  parts: ThemePart[]
}

export interface ThemePart {
  title: string
  entries: ThemeEntry[]
}

export interface ThemeEntry {
  /** As printed. */
  heading: string
  references: ThemeReference[]
  /** Other headings that the book refers to, as printed. "Legislation" is the second part. */
  see?: string[]
  /** What the book lists below the heading. */
  entries?: ThemeEntry[]
}

/** Ayahs in the numbering of the Arabic text. */
export interface ThemeReference {
  surah: number
  from: number
  to: number
  /** The book says "ff.": more ayahs follow, and it does not say how many. */
  open?: true
  /** The book means its footnote, which Ayah does not have. */
  footnote?: true
}
