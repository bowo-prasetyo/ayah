import { createHash } from 'node:crypto'

/**
 * Tanzil and the King Fahd Complex write the same text with different Unicode conventions. These functions convert both to one canonical form, for comparison only.
 * Their output must never be displayed or stored as Qur'an text.
 *
 * Every rule is documented in docs/data-sources/textual-verification.md. The table there
 * says which rules are not about encoding. Anything that no rule covers is a recorded difference.
 */

const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671]/
const PAUSE_MARK = /[\u06D6-\u06DB]/g
/** Tanzil writes a space before the small seen of a saktah, the Complex does not. */
const SPACE_BEFORE_SAKTAH = / (?=\u06DC)/g

/** The ayahs, as "surah:ayah", that begin with the sign of a quarter of a hizb. A quarter that begins with a surah has no sign. */
export const quarterSigns = (surahs: { ayahs: string[] }[]) =>
  surahs.flatMap(({ ayahs }, s) => ayahs.flatMap((text, a) => (text.startsWith('\u06DE') ? [`${s + 1}:${a + 1}`] : [])))

/** Pause marks, and the rub-el-hizb and sajdah signs. They stand between words. */
const SIGNS = /[\u06D6-\u06DB\u06DE\u06E9]/g
/** Only a seat for marks. */
const TATWEEL = /\u0640/g

/** The Complex's code points for sukun, silent letters and open tanwin, as written by Tanzil. */
const KING_FAHD_MARKS: Record<string, string> = {
  '\u0652': '\u06DF',
  '\u06E1': '\u0652',
  '\u08F0': '\u064B',
  '\u08F1': '\u064C',
  '\u08F2': '\u064D',
}

const SINGLE_VOWEL: Record<string, string> = { '\u064B': '\u064E', '\u064C': '\u064F', '\u064D': '\u0650' }

const splitWords = (text: string) =>
  text
    .replace(SIGNS, ' ')
    .replace(TATWEEL, '')
    .replaceAll('\u00A0', ' ')
    .replace(/ +/g, ' ')
    .replace(SPACE_BEFORE_SAKTAH, '')
    .split(' ')
    .filter((word) => word !== '')

/** Splits into words, drops signs, and sorts the marks on each letter. */
function canonicalize(text: string, marksOf: (marks: string[], letter: string) => string[]): string {
  return splitWords(text.normalize('NFD'))
    .map((word) => {
      let result = ''
      let letter = ''
      let marks: string[] = []
      const flush = () => {
        result += letter + marksOf(marks, letter).sort().join('')
      }
      for (const character of word) {
        if (LETTER.test(character)) {
          flush()
          letter = character
          marks = []
        } else {
          marks.push(character)
        }
      }
      flush()
      return result
    })
    .join(' ')
}

export function canonicalTanzil(text: string): string {
  return canonicalize(text, (marks) =>
    // Tanwin that becomes a small meem: Tanzil writes both vowels, the Complex writes one.
    marks.some((mark) => mark === '\u06E2' || mark === '\u06ED')
      ? marks.map((mark) => SINGLE_VOWEL[mark] ?? mark)
      : marks,
  )
}

/**
 * Tanzil writes yeh without dots at the end of a word and before a final hamza. A yeh that
 * carries a hamza is the same in both sources.
 */
const DOTLESS_YEH = /\u064A(?![^\u0621-\u064A\u0671 ]*\u0654)(?=[^\u0621-\u064A\u0671 ]*(?:\u0621[^\u0621-\u064A\u0671 ]*)?(?: |$))/g

const KASRA = /[\u0650\u064D\u08F2]/

/** `sajdahLine` allows the line above the words of a sajdah, which Tanzil does not encode. */
export function canonicalKingFahd(text: string, { sajdahLine = false } = {}): string {
  return (
    canonicalize(text, (marks, letter) =>
      marks
        // Hamza below a yeh or waw with kasra: Tanzil uses the code point for hamza above.
        .map((mark) =>
          mark === '\u0655' && /[\u0648-\u064A]/.test(letter) && marks.some((other) => KASRA.test(other)) ? '\u0654' : mark,
        )
        .filter((mark) => !(sajdahLine && mark === '\u06E4'))
        .map((mark) => KING_FAHD_MARKS[mark] ?? mark),
    )
      // Hamza, fatha and alif after lam: the Complex writes them as alif + madda + hamza.
      .replace(/(\u0644)([^\u0621-\u064A\u0671 ]*)\u0627\u0653\u0654/g, (_, lam: string, marks: string) =>
        [lam, ...[...marks, '\u064E', '\u0654'].sort(), '\u0627'].join(''),
      )
      .replace(DOTLESS_YEH, '\u0649')
  )
}

/** The pause marks of an ayah, each as the number of words before it and its code point. */
export const pauseMarks = (text: string): string =>
  [...text.matchAll(PAUSE_MARK)].map((mark) => `${splitWords(text.slice(0, mark.index)).length}:0${mark[0].charCodeAt(0).toString(16).toUpperCase()}`).join(' ')

export const digest = (lines: string[]) => createHash('sha256').update(lines.join('\n')).digest('hex')
