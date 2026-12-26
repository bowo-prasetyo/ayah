import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { GeneratedSurah } from '../generate-data/build.ts'
import { DATA_DIR } from '../generate-data/build.ts'
import type { QuranMetadata } from '../generate-data/parse.ts'
import type { KING_FAHD_HAFS } from './king-fahd.ts'

/** A difference in the text itself, in canonical code points. */
export interface TextDifference {
  ayah: string
  tanzil: string
  reference: string
  /**
   * "encoding": the same written text in different code points, so it counts as a match.
   * "needs-review": may be a real difference, so it is left out of the match and reported.
   */
  status: 'encoding' | 'needs-review'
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
  pauseMarksDigest: string
  pauseMarkDifferences: { ayah: string; tanzil: string; reference: string }[]
}

export const RECORD_PATH = join(import.meta.dirname, 'king-fahd-hafs-3.0.json')

export const readRecord = async (): Promise<ReferenceRecord> => JSON.parse(await readFile(RECORD_PATH, 'utf8'))

export interface TanzilText {
  surahs: { basmalah: string | null; ayahs: string[] }[]
  pageStarts: string[]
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
  return { surahs, pageStarts: metadata.pages.map(({ surah, ayah }) => `${surah}:${ayah}`) }
}

const fromCodePoints = (codes: string) =>
  codes
    .split(' ')
    .map((code) => String.fromCodePoint(parseInt(code, 16)))
    .join('')

/** Stands for words whose difference is unresolved. It cannot occur in the text itself. */
export const UNRESOLVED = '\uFFFD'

/**
 * Prepares a canonical ayah from either source for comparison. Encoding differences take the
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
      const resolved = difference.status === 'encoding' ? fromCodePoints(difference.reference) : UNRESOLVED
      return text.replace(own, resolved)
    }, canonical)
}

export const unresolvedAyahs = (differences: TextDifference[]) =>
  differences.filter((difference) => difference.status !== 'encoding').map((difference) => difference.ayah)
