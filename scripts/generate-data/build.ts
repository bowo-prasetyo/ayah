import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  type AyahRef,
  CLASSIFIED,
  type Classification,
  type GeneratedMetadata,
  type GeneratedSurah,
  type MushafDivisions,
  type MushafPages,
  type QuranMetadata,
} from '../../src/types/quran.ts'
import { digest } from '../verify-reference/canonical.ts'
import { KING_FAHD_HAFS } from '../verify-reference/king-fahd.ts'
import { readRecord } from '../verify-reference/record.ts'
import { parseTanzilMetadata, parseTanzilText, type QuranText } from './parse.ts'

export const DATA_DIR = join(import.meta.dirname, '../../public/data/quran')

/** Surahs whose first ayah does not start with a separate basmalah. */
const NO_BASMALAH_PREFIX = new Set([1, 9])

interface ReadingTradition {
  qiraah: string
  riwayah: string
  orthography: string
  ayah_numbering: string
}

interface Dataset {
  dataset: string
  provider: string
  version: string
  file: string
  source_checksum: string
  reading_tradition?: ReadingTradition
  classifications?: Record<string, Pick<Classification, 'convention' | 'note'>>
}

interface Manifest {
  datasets: Dataset[]
}

/** The content of checksums.json: which source produced each generated file, and its checksum. */
export type GeneratedChecksums = Record<string, { sourceChecksum: string; files: Record<string, string> }>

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

const sha256 = (content: string | Uint8Array) => `sha256:${createHash('sha256').update(content).digest('hex')}`

function findDataset(manifest: Manifest, dataset: string): Dataset {
  const entry = manifest.datasets.find((d) => d.dataset === dataset)
  if (!entry) throw new Error(`Dataset "${dataset}" is not in the manifest`)
  return entry
}

/** Reads an original file and refuses to continue if it differs from the recorded checksum. */
async function readSource(entry: Dataset): Promise<string> {
  const bytes = await readFile(join(DATA_DIR, entry.file))
  const checksum = sha256(bytes)
  if (checksum !== entry.source_checksum) {
    throw new Error(`${entry.file} does not match its checksum.\n  expected ${entry.source_checksum}\n  actual   ${checksum}`)
  }
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
}

const toJson = (value: unknown) => `${JSON.stringify(value, null, 1)}\n`

/** Adds the reading tradition and the origin of each classification to the navigation metadata. */
function describe(metadata: QuranMetadata, dataset: Dataset, text: Dataset): GeneratedMetadata {
  const tradition = text.reading_tradition
  if (!tradition) throw new Error(`Dataset "${text.dataset}" does not state its reading tradition`)

  const classifications = Object.fromEntries(
    CLASSIFIED.map((name) => {
      const entry = dataset.classifications?.[name]
      if (!entry) throw new Error(`The origin of "${name}" is not in the manifest`)
      return [name, { source: dataset.provider, sourceVersion: dataset.version, ...entry }]
    }),
  ) as GeneratedMetadata['classifications']

  const { notice, ...rest } = metadata
  return {
    notice,
    readingTradition: {
      qiraah: tradition.qiraah,
      riwayah: tradition.riwayah,
      orthography: tradition.orthography,
      ayahNumbering: tradition.ayah_numbering,
    },
    classifications,
    ...rest,
  }
}

const toName = ({ surah, ayah }: AyahRef) => `${surah}:${ayah}`

function toRef(name: string): AyahRef {
  const [surah, ayah] = name.split(':').map(Number)
  return { surah: surah!, ayah: ayah! }
}

/**
 * The page starts of the King Fahd Complex's text: Tanzil's, with the recorded differences applied.
 * The result must have the digest that was taken from the Complex's own file.
 */
async function mushafPages(metadata: QuranMetadata): Promise<MushafPages> {
  const { pageDifferences, pageStartsDigest } = await readRecord()
  const starts = metadata.pages.map(toName)
  for (const { page, tanzil, reference } of pageDifferences) {
    if (starts[page - 1] !== tanzil) throw new Error(`Page ${page} does not start at ${tanzil} in Tanzil's metadata`)
    starts[page - 1] = reference
  }
  if (digest(starts) !== pageStartsDigest) throw new Error('The page starts differ from the King Fahd Complex text')
  const source = `${KING_FAHD_HAFS.provider}, ${KING_FAHD_HAFS.title}, version ${KING_FAHD_HAFS.version}`
  return {
    notice: `${metadata.notice} Changed for Ayah: ${pageDifferences.length} of ${starts.length} page starts follow the ${source}.`,
    layout: `Medina Mushaf, ${starts.length} pages, as in the ${source}`,
    starts: starts.map(toRef),
  }
}

/**
 * The quarters of the hizbs: Tanzil's table, with the recorded differences applied. Every quarter that does
 * not begin with a surah must then be where the King Fahd Complex's text has its sign.
 */
async function mushafDivisions(metadata: QuranMetadata): Promise<MushafDivisions> {
  const { quarterDifferences, quarterSignsDigest } = await readRecord()
  const starts = metadata.hizbQuarters.map(toName)
  for (const { quarter, tanzil, reference } of quarterDifferences) {
    if (starts[quarter - 1] !== tanzil) throw new Error(`Quarter ${quarter} does not start at ${tanzil} in Tanzil's metadata`)
    starts[quarter - 1] = reference
  }
  if (digest(starts.filter((start) => !start.endsWith(':1'))) !== quarterSignsDigest) {
    throw new Error('The quarters differ from the signs in the King Fahd Complex text')
  }
  if (metadata.juzs.some((start, i) => toName(start) !== starts[i * 8])) throw new Error('A juz does not begin with a hizb')
  return {
    notice: `${metadata.notice} Changed for Ayah: ${quarterDifferences.length} of ${starts.length} quarters of a hizb begins where the text has its sign.`,
    quarters: starts.map(toRef),
  }
}

/** Returns the content of every generated file, keyed by its path relative to DATA_DIR. */
export async function buildData(): Promise<Map<string, string>> {
  const manifest: Manifest = JSON.parse(await readFile(join(DATA_DIR, 'manifest.json'), 'utf8'))
  const uthmaniDataset = findDataset(manifest, 'quran-arabic-uthmani')
  const simpleDataset = findDataset(manifest, 'quran-arabic-simple-clean')
  const metadataDataset = findDataset(manifest, 'quran-metadata')
  const uthmani = parseTanzilText(await readSource(uthmaniDataset))
  const simple = parseTanzilText(await readSource(simpleDataset))
  const metadata = parseTanzilMetadata(await readSource(metadataDataset))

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
  const checksums: GeneratedChecksums = {}
  const add = (dataset: Dataset, path: string, value: unknown) => {
    const content = toJson(value)
    files.set(path, content)
    checksums[dataset.dataset] ??= { sourceChecksum: dataset.source_checksum, files: {} }
    checksums[dataset.dataset]!.files[path] = sha256(content)
  }

  add(metadataDataset, 'metadata.json', describe(metadata, metadataDataset, uthmaniDataset))
  add(metadataDataset, 'pages.json', await mushafPages(metadata))
  add(metadataDataset, 'divisions.json', await mushafDivisions(metadata))
  add(
    simpleDataset,
    'search/simple-clean.json',
    { notice: simple.notice, surahs: simple.surahs.map((_, i) => surah(simple, i + 1)) },
  )
  for (const { number } of metadata.surahs) {
    add(uthmaniDataset, `surahs/${String(number).padStart(3, '0')}.json`, {
      notice: uthmani.notice,
      number,
      ...surah(uthmani, number),
    })
  }
  files.set('checksums.json', toJson(checksums))
  return files
}
