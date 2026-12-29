/** The shape of public/data/words/words.json. Shared by the app and the generator. */

/** A part of a word, for example the article, or a pronoun at its end. */
export interface WordPart {
  /** How many characters of the word belong to it, in Tanzil's text. Zero if it is not written. */
  length: number
  /** The corpus's code for the part of speech, for example "N". */
  tag: string
  /** The other codes of the corpus, for example ["STEM", "M", "GEN"]. */
  features: string[]
  /** The number of its dictionary form. */
  lemma?: number
  /** The number of its root. */
  root?: number
}

export interface WordData {
  notice: string
  /** In Arabic letters, without spaces. */
  roots: string[]
  /** Dictionary forms. The corpus marks the second of two that are written the same with "2". */
  lemmas: string[]
  /** Every different analysis, once. */
  analyses: WordPart[][]
  /** surahs[s][a] has the number of the analysis of every word. The basmalah above a surah is not in it. */
  surahs: number[][][]
}
