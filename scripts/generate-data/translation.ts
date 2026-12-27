import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { GeneratedTranslationSurah } from '../../src/types/translation.ts'

export const TRANSLATION_DIR = join(import.meta.dirname, '../../public/data/translations/en/pickthall-1930')

/** A misprint of the book. The transcription keeps the printed form. */
export interface Correction {
  surah: number
  verse: number
  printed: string
  corrected: string
  reason: string
}

/**
 * Verses of the book and the ayahs they correspond to, both as first and last number. The two
 * ranges are equally long, or one of them is a single verse or ayah.
 */
export interface Segment {
  verses: [number, number]
  ayahs: [number, number]
  /** Where to divide a verse that covers two ayahs. */
  secondAyahStartsWith?: string
}

/** Surahs that are not listed have the same numbers in the book as in the Kufan numbering. */
export type Alignment = Record<string, Segment[]>

interface Manifest {
  dataset: string
  notice: string
  file: string
  source_checksum: string
  corrections_file: string
  alignment_file: string
  numbering_note: string
}

/** Reads `surah|verse|text` lines. Verse 0 is the formula that the book does not number. */
export function parseTranscription(source: string): Map<number, Map<number, string>> {
  const surahs = new Map<number, Map<number, string>>()
  if (!source.endsWith('\n')) throw new Error('The transcription must end with a line break')
  for (const [index, line] of source.slice(0, -1).split('\n').entries()) {
    const match = /^(\d+)\|(\d+)\|(\S.*\S)$/.exec(line)
    if (!match) throw new Error(`Line ${index + 1} is not in the form "surah|verse|text"`)
    const [surah, verse] = [Number(match[1]), Number(match[2])]
    if (!surahs.has(surah)) {
      if (surah !== surahs.size + 1) throw new Error(`Line ${index + 1}: surah ${surahs.size + 1} expected`)
      surahs.set(surah, new Map())
    }
    const verses = surahs.get(surah)!
    const expected = surah === 1 ? verses.size : verses.size + 1
    if (verse !== expected) throw new Error(`Line ${index + 1}: verse ${expected} expected`)
    verses.set(verse, match[3]!)
  }
  return surahs
}

export function correct(surahs: Map<number, Map<number, string>>, corrections: Correction[]): void {
  for (const { surah, verse, printed, corrected } of corrections) {
    const text = surahs.get(surah)?.get(verse)
    if (text?.split(printed).length !== 2) throw new Error(`${surah}:${verse} does not contain "${printed}" exactly once`)
    surahs.get(surah)!.set(verse, text.replace(printed, () => corrected))
  }
}

/** Arranges the verses of one surah by ayah. Every verse is used exactly once. */
export function align(verses: Map<number, string>, segments: Segment[]): string[] {
  const ayahs: string[] = []
  let next = verses.has(0) ? 0 : 1
  for (const { verses: [first, last], ayahs: [from, to], secondAyahStartsWith } of segments) {
    const where = `Verses ${first}-${last}`
    if (first !== next || from !== ayahs.length + 1) throw new Error(`${where} do not follow the previous ones`)
    next = last + 1
    const texts = Array.from({ length: last - first + 1 }, (_, i) => {
      const text = verses.get(first + i)
      if (text === undefined) throw new Error(`${where}: verse ${first + i} does not exist`)
      return text
    })
    if (last - first === to - from) {
      ayahs.push(...texts)
    } else if (from === to) {
      ayahs.push(texts.join(' '))
    } else if (first === last && to === from + 1 && secondAyahStartsWith) {
      const parts = texts[0]!.split(` ${secondAyahStartsWith}`)
      if (parts.length !== 2) throw new Error(`${where} do not contain "${secondAyahStartsWith}" exactly once`)
      ayahs.push(parts[0]!, secondAyahStartsWith + parts[1]!)
    } else {
      throw new Error(`${where} cannot be arranged as ayahs ${from}-${to}`)
    }
  }
  if (verses.size !== (verses.has(0) ? next : next - 1)) throw new Error(`Verse ${next} and later ones are not used`)
  return ayahs
}

/** Says how the numbers in the book differ, and names an ayah that begins inside a verse of the book. */
export function numberingNote(note: string, segments: Segment[]): string {
  const divided = segments.filter(({ secondAyahStartsWith }) => secondAyahStartsWith)
  return [
    note,
    ...divided.map(({ ayahs: [first, second] }) =>
      `Ayahs ${first} and ${second} are one verse there, so ayah ${second} begins inside a sentence.`),
  ].join(' ')
}

const sha256 = (content: string | Uint8Array) => `sha256:${createHash('sha256').update(content).digest('hex')}`
const toJson = (value: unknown) => `${JSON.stringify(value, null, 1)}\n`

/** Returns the content of every generated file, keyed by its path relative to TRANSLATION_DIR. */
export async function buildTranslation(): Promise<Map<string, string>> {
  const read = (path: string) => readFile(join(TRANSLATION_DIR, path), 'utf8')
  const manifest: Manifest = JSON.parse(await read('manifest.json'))
  const source = await read(manifest.file)
  const checksum = sha256(source)
  if (checksum !== manifest.source_checksum) {
    throw new Error(`${manifest.file} does not match its checksum.\n  expected ${manifest.source_checksum}\n  actual   ${checksum}`)
  }
  const surahs = parseTranscription(source)
  correct(surahs, JSON.parse(await read(manifest.corrections_file)) as Correction[])
  const alignment = JSON.parse(await read(manifest.alignment_file)) as Alignment

  const files = new Map<string, string>()
  const checksums: Record<string, string> = {}
  for (const [number, verses] of surahs) {
    const segments = alignment[number]
    const surah: GeneratedTranslationSurah = {
      notice: manifest.notice,
      number,
      ayahs: align(verses, segments ?? [{ verses: [1, verses.size], ayahs: [1, verses.size] }]),
      ...(segments && { numberingNote: numberingNote(manifest.numbering_note, segments) }),
    }
    const path = `surahs/${String(number).padStart(3, '0')}.json`
    files.set(path, toJson(surah))
    checksums[path] = sha256(files.get(path)!)
  }
  files.set('checksums.json', toJson({ [manifest.dataset]: { sourceChecksum: checksum, files: checksums } }))
  return files
}
