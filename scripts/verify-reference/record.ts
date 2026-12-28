import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { DATA_DIR } from '../generate-data/build.ts'
import type { AyahRef, GeneratedSurah, QuranMetadata } from '../../src/types/quran.ts'
import type { KING_FAHD_HAFS } from './king-fahd.ts'

/** A difference in the text itself, in canonical code points. */
export interface TextDifference {
  ayah: string
  tanzil: string
  reference: string
  /**
   * What differs. These are separate properties of a text, and only the first is its encoding.
   * "code-point": different characters for the same sign.
   * "word-spacing": the same characters, but a space in only one source.
   * "font-rendering": signs that are characters in one source, and only drawn by the font in the other.
   */
  kind: 'code-point' | 'word-spacing' | 'font-rendering'
  /**
   * "explained": judged not to change the wording. Tests accept exactly this difference in exactly this
   * ayah. It is still reported as a difference, never as a match.
   * "needs-review": may change the wording, so the words are left out of the comparison and reported.
   */
  status: 'explained' | 'needs-review'
  /** A person qualified in Qur'anic orthography who confirmed the status, or null. */
  reviewedBy: string | null
  note: string
}

export interface ReferenceRecord {
  source: typeof KING_FAHD_HAFS
  ayahCounts: number[]
  /**
   * SHA-256 of each surah's canonical text in the reference, starting with its basmalah line.
   * Unresolved words are replaced by a placeholder, so the digests make no claim about them.
   */
  surahDigests: string[]
  pageStartsDigest: string
  textDifferences: TextDifference[]
  pageDifferences: { page: number; tanzil: string; reference: string }[]
  /** Of the ayahs with the sign \u06DE in the reference. Its text is the only place where it marks the quarters of a hizb. */
  quarterSignsDigest: string
  /** Quarters, from 1 to 240, that begin elsewhere in Tanzil's table than at the sign in the reference. */
  quarterDifferences: { quarter: number; tanzil: string; reference: string }[]
  pauseMarksDigest: string
  pauseMarkDifferences: { ayah: string; tanzil: string; reference: string }[]
}

export const RECORD_PATH = join(import.meta.dirname, 'king-fahd-hafs-3.0.json')

export const readRecord = async (): Promise<ReferenceRecord> => JSON.parse(await readFile(RECORD_PATH, 'utf8'))

export interface TanzilText {
  surahs: { basmalah: string | null; ayahs: string[] }[]
  pageStarts: string[]
  /** The first ayah of each quarter of a hizb, in Tanzil's table. */
  quarterStarts: string[]
}

/** Reads the committed files, with the basmalah separated from ayah 1. */
export async function readTanzil(): Promise<TanzilText> {
  const metadata: QuranMetadata = JSON.parse(await readFile(join(DATA_DIR, 'metadata.json'), 'utf8'))
  const surahs = await Promise.all(
    metadata.surahs.map(async ({ number }) => {
      const path = join(DATA_DIR, 'surahs', `${String(number).padStart(3, '0')}.json`)
      const { basmalahLength, ayahs }: GeneratedSurah = JSON.parse(await readFile(path, 'utf8'))
      if (basmalahLength === 0) return { basmalah: null, ayahs }
      const [first, ...rest] = ayahs
      return { basmalah: first!.slice(0, basmalahLength), ayahs: [first!.slice(basmalahLength + 1), ...rest] }
    }),
  )
  const names = (starts: AyahRef[]) => starts.map(({ surah, ayah }) => `${surah}:${ayah}`)
  return { surahs, pageStarts: names(metadata.pages), quarterStarts: names(metadata.hizbQuarters) }
}

const fromCodePoints = (codes: string) =>
  codes
    .split(' ')
    .map((code) => String.fromCodePoint(parseInt(code, 16)))
    .join('')

/** Stands for words whose difference is unresolved. It cannot occur in the text itself. */
export const UNRESOLVED = '\uFFFD'

/**
 * Prepares a canonical ayah from either source for comparison. Explained differences take the
 * reference's form, and unresolved words become a placeholder. Every recorded form must be
 * present exactly once, so a change to it is always an error.
 */
export function resolveDifferences(
  source: 'tanzil' | 'reference',
  ayah: string,
  canonical: string,
  differences: TextDifference[],
): string {
  return differences
    .filter((difference) => difference.ayah === ayah)
    .reduce((text, difference) => {
      const own = fromCodePoints(difference[source])
      if (text.split(own).length !== 2) {
        throw new Error(`${ayah}: the recorded ${source} form must occur exactly once`)
      }
      const resolved = difference.status === 'explained' ? fromCodePoints(difference.reference) : UNRESOLVED
      return text.replace(own, resolved)
    }, canonical)
}

export const unresolvedAyahs = (differences: TextDifference[]) =>
  differences.filter((difference) => difference.status !== 'explained').map((difference) => difference.ayah)
