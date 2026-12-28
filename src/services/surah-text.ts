import type { GeneratedSurah, SurahInfo } from '../types/quran.ts'

/**
 * Separates the basmalah from ayah 1 for display. The text is only divided at the recorded
 * position: joining the parts with a space gives the stored text again.
 */
export function splitBasmalah({ basmalahLength, ayahs }: GeneratedSurah): { basmalah: string | null; ayahs: string[] } {
  if (basmalahLength === 0) return { basmalah: null, ayahs }
  const [first = '', ...rest] = ayahs
  return { basmalah: first.slice(0, basmalahLength), ayahs: [first.slice(basmalahLength + 1), ...rest] }
}

/** Ayah number in Arabic-Indic digits, as used in the end-of-ayah sign. */
export const arabicNumber = (number: number) =>
  String(number).replace(/\d/g, (digit) => String.fromCharCode(0x660 + Number(digit)))

/**
 * A kasra before a final ayn, hah or similar letter, whose tail reaches below it, as in \u062A\u064E\u0628\u0650\u0639\u064E.
 * Not in a word that also has a kasra or its tanwin with a shadda: there, the place below the letter matters more.
 */
const BESIDE_TAIL = /^(?!.*\u0651[\u0650\u064D]).*\u0650[\u062C\u062D\u062E\u0639\u063A]\P{L}*$/u

/** A word with the pause or sajdah signs after it, which Tanzil's text writes after a space. Or a word, or a space. */
const PARTS = /[^ ]+(?: [\u06D6-\u06DC\u06E9](?![^ ]))+|[^ ]+| /g

export interface TextRun {
  text: string
  besideTail: boolean
  /** A word and its signs, which must stay on one line. */
  together: boolean
}

/** Every word, with its signs, and every space between them. Joining the parts gives the text again. */
export const textParts = (text: string): TextRun[] =>
  (text.match(PARTS) ?? []).map((part) => ({
    text: part,
    besideTail: BESIDE_TAIL.test(part),
    together: part.length > 1 && part.includes(' '),
  }))

/** Not a space, and not a sign that stands alone, such as the one where a quarter of a hizb begins. */
export const isWord = ({ text }: TextRun) => /\p{L}/u.test(text)

/**
 * Divides the text at spaces into runs that are drawn differently. `.quran` in styles.css puts every kasra
 * below its letter, but in `besideTail` words it would then touch the tail of the next letter.
 * Joining the runs gives the text again.
 */
export function textRuns(text: string): TextRun[] {
  const runs: TextRun[] = []
  for (const run of textParts(text)) {
    const last = runs.at(-1)
    const plain = !run.besideTail && !run.together
    if (last && plain && !last.besideTail && !last.together) last.text += run.text
    else runs.push(run)
  }
  return runs
}

/** Ignores case, spaces and punctuation, so "al baqara" finds "Al-Baqara". */
const simplify = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Finds surahs by number, Arabic name, transliteration or English name. */
export function filterSurahs(surahs: SurahInfo[], query: string): SurahInfo[] {
  const wanted = simplify(query)
  if (wanted === '') return surahs
  if (/^\d+$/.test(wanted)) return surahs.filter((surah) => surah.number === Number(wanted))
  return surahs.filter((surah) =>
    [surah.name, surah.transliteration, surah.englishName].some((name) => simplify(name).includes(wanted)),
  )
}
