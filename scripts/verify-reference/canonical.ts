import { createHash } from 'node:crypto'

/**
 * Tanzil and the King Fahd Complex encode the same written text with different Unicode
 * conventions. These functions convert both to one canonical form, for comparison only.
 * Their output must never be displayed or stored as Qur'an text.
 *
 * Every rule is documented in docs/data-sources/textual-verification.md. A rule may only
 * equate two encodings of the same written sign. Anything else is a known difference.
 */

const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671]/
const PAUSE_MARK = /[\u06D6-\u06DB]/g
/** Tanzil writes a space before the small seen of a saktah, the Complex does not. */
const SPACE_BEFORE_SAKTAH = / (?=\u06DC)/g

/** Pause marks, rub-el-hizb and sajdah signs, and tatweel, which is only a seat for marks. */
const SIGNS = /[\u06D6-\u06DB\u06DE\u06E9\u0640]/g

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
    .replace(SIGNS, '')
    .replaceAll('\u00A0', ' ')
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
          letter = character === '\u064A' ? '\u0649' : character // final yeh, dotted or not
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

export function canonicalKingFahd(text: string): string {
  return (
    canonicalize(text, (marks, letter) =>
      marks
        .filter((mark) => mark !== '\u06E4') // the line above the words of a sajdah
        .map((mark) => KING_FAHD_MARKS[mark] ?? mark)
        // Hamza below a yeh or waw: Tanzil uses the code point for hamza above, with a kasra.
        .map((mark) => (mark === '\u0655' && (letter === '\u0649' || letter === '\u0648') ? '\u0654' : mark)),
    )
      // Hamza, fatha and alif after lam: the Complex writes them as alif + madda + hamza.
      .replace(/(\u0644)([^\u0621-\u064A\u0671 ]*)\u0627\u0653\u0654/g, (_, lam: string, marks: string) =>
        [lam, ...[...marks, '\u064E', '\u0654'].sort(), '\u0627'].join(''),
      )
  )
}

/** The pause marks of an ayah, each with the number of words before it. */
export const pauseMarks = (text: string): string =>
  [...text.matchAll(PAUSE_MARK)].map((mark) => `${splitWords(text.slice(0, mark.index)).length}${mark[0]}`).join(' ')

export const digest = (lines: string[]) => createHash('sha256').update(lines.join('\n')).digest('hex')
