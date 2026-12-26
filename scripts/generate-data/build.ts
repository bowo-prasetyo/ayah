import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseTanzilMetadata, parseTanzilText, type QuranText } from './parse.ts'

export const DATA_DIR = join(import.meta.dirname, '../../public/data/quran')

/** Surahs whose first ayah does not start with a separate basmalah. */
const NO_BASMALAH_PREFIX = new Set([1, 9])

interface Manifest {
  datasets: { dataset: string; file: string; checksum: string }[]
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

/** Marks and letter forms that vary between surahs are ignored when recognizing the basmalah. */
const skeleton = (text: string) => text.replace(/[\p{M}\u0640]/gu, '').replaceAll('\u0671', '\u0627')

export function basmalahLength(text: QuranText, surah: number): number {
  if (NO_BASMALAH_PREFIX.has(surah)) return 0
  const basmalah = text.surahs[0]![0]!
  const words = basmalah.split(' ').length
  const firstAyah = text.surahs[surah - 1]![0]!.split(' ')
  const prefix = firstAyah.slice(0, words).join(' ')
  if (firstAyah.length <= words || skeleton(prefix) !== skeleton(basmalah)) {
    throw new Error(`Surah ${surah}: ayah 1 does not start with the basmalah`)
  }
  return prefix.length
}

/** Reads an original file and refuses to continue if it differs from the recorded checksum. */
async function readSource(manifest: Manifest, dataset: string): Promise<string> {
  const entry = manifest.datasets.find((d) => d.dataset === dataset)
  if (!entry) throw new Error(`Dataset "${dataset}" is not in the manifest`)
  const bytes = await readFile(join(DATA_DIR, entry.file))
  const checksum = `sha256:${createHash('sha256').update(bytes).digest('hex')}`
  if (checksum !== entry.checksum) {
    throw new Error(`${entry.file} does not match its checksum.\n  expected ${entry.checksum}\n  actual   ${checksum}`)
  }
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
}

const toJson = (value: unknown) => `${JSON.stringify(value, null, 1)}\n`

/** Returns the content of every generated file, keyed by its path relative to DATA_DIR. */
export async function buildData(): Promise<Map<string, string>> {
  const manifest: Manifest = JSON.parse(await readFile(join(DATA_DIR, 'manifest.json'), 'utf8'))
  const uthmani = parseTanzilText(await readSource(manifest, 'quran-arabic-uthmani'))
  const simple = parseTanzilText(await readSource(manifest, 'quran-arabic-simple-clean'))
  const metadata = parseTanzilMetadata(await readSource(manifest, 'quran-metadata'))

  for (const text of [uthmani, simple]) {
    if (text.surahs.length !== metadata.surahs.length) throw new Error('Surah counts differ between datasets')
    for (const { number, ayahCount } of metadata.surahs) {
      if (text.surahs[number - 1]!.length !== ayahCount) {
        throw new Error(`Surah ${number}: ayah counts differ between datasets`)
      }
    }
  }

  const surah = (text: QuranText, number: number): GeneratedSurah => ({
    basmalahLength: basmalahLength(text, number),
    ayahs: text.surahs[number - 1]!,
  })

  const files = new Map<string, string>()
  files.set('metadata.json', toJson(metadata))
  files.set(
    'search/simple-clean.json',
    toJson({ notice: simple.notice, surahs: simple.surahs.map((_, i) => surah(simple, i + 1)) }),
  )
  for (const { number } of metadata.surahs) {
    files.set(
      `surahs/${String(number).padStart(3, '0')}.json`,
      toJson({ notice: uthmani.notice, number, ...surah(uthmani, number) }),
    )
  }
  return files
}
