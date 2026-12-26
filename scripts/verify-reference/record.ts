import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { GeneratedSurah } from '../generate-data/build.ts'
import { DATA_DIR } from '../generate-data/build.ts'
import type { QuranMetadata } from '../generate-data/parse.ts'
import type { KING_FAHD_HAFS } from './king-fahd.ts'

/** A difference in the text itself, reviewed by a person. Words are canonical code points. */
export interface TextDifference {
  ayah: string
  tanzil: string
  reference: string
  /** "encoding": the same written text. "needs-review": a qualified reader should confirm it. */
  status: 'encoding' | 'needs-review'
  note: string
}

export interface ReferenceRecord {
  source: typeof KING_FAHD_HAFS
  ayahCounts: number[]
  /** SHA-256 of each surah's canonical text in the reference, starting with its basmalah line. */
  surahDigests: string[]
  pageStartsDigest: string
  textDifferences: TextDifference[]
  pageDifferences: { page: number; tanzil: string; reference: string }[]
  pauseMarkDifferences: string[]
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

/** Replaces reviewed differences in a canonical Tanzil ayah with the reference's form. */
export function applyKnownDifferences(ayah: string, canonical: string, differences: TextDifference[]): string {
  return differences
    .filter((difference) => difference.ayah === ayah)
    .reduce((text, difference) => {
      const tanzil = fromCodePoints(difference.tanzil)
      if (text.split(tanzil).length !== 2) throw new Error(`${ayah}: the recorded difference must occur exactly once`)
      return text.replace(tanzil, fromCodePoints(difference.reference))
    }, canonical)
}
