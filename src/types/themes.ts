/** The content of the file with the subject index of a book. Shared by the app and the generator. */
export interface ThemeIndex {
  notice: string
  parts: ThemePart[]
}

export interface ThemePart {
  /** For the address of a page. */
  id: string
  title: string
  themes: Theme[]
}

export interface ThemeEntry {
  /** As printed. */
  heading: string
  references: ThemeReference[]
  see?: ThemeLink[]
  /** What the book lists below the heading. */
  entries?: ThemeEntry[]
  /** An explanation by Ayah, which is not in the book. */
  note?: string
}

/** A main heading. */
export interface Theme extends ThemeEntry {
  /** For the address of its page. Unique in its part. */
  id: string
}

/** Another heading that the book refers to. */
export interface ThemeLink {
  /** As printed. "Legislation" is the second part. */
  text: string
  part: string
  id: string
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
