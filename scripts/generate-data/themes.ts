import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ThemeEntry, ThemeIndex, ThemePart, ThemeReference } from '../../src/types/themes.ts'
import { parseTranscription, TRANSLATION_DIR, type Alignment } from './translation.ts'

export const THEMES_DIR = join(import.meta.dirname, '../../public/data/themes/pickthall-1930-index')

/** A misprint of the book. The transcription keeps the printed form. */
export interface IndexCorrection {
  /** The heading of the entry. */
  entry: string
  printed: string
  corrected: string
  reason: string
}

interface Manifest {
  dataset: string
  notice: string
  file: string
  source_checksum: string
  corrections_file: string
}

/** Converts verses of the book to ayahs. `last` is missing if the end is that of the surah. */
export type Convert = (surah: number, first: number, last?: number) => [from: number, to: number]

const NUMERALS: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 }

export function parseRoman(numeral: string): number {
  if (!/^C?(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(numeral) || numeral === '') throw new Error(`${numeral} is not a Roman numeral`)
  const values = [...numeral].map((letter) => NUMERALS[letter]!)
  return values.reduce((sum, value, i) => sum + (value < (values[i + 1] ?? 0) ? -value : value), 0)
}

/** Knows the verses of the book, and stops at one that does not exist. */
export function converter(counts: Map<number, number>, alignment: Alignment): Convert {
  const ayahs = (surah: number, verse: number): [number, number] => {
    if (verse < 1 || verse > (counts.get(surah) ?? 0)) throw new Error(`The book has no verse ${surah}:${verse}`)
    const segments = alignment[surah]
    if (!segments) return [verse, verse]
    const { verses: [first, last], ayahs: [from, to] } = segments.find(({ verses }) => verse >= verses[0] && verse <= verses[1])!
    return last - first === to - from ? [from + verse - first, from + verse - first] : [from, to]
  }
  return (surah, first, last = counts.get(surah) ?? 0) => {
    if (last < first) throw new Error(`${surah}:${first}-${last} is in the wrong order`)
    return [ayahs(surah, first)[0], ayahs(surah, last)[1]]
  }
}

/** Reads references such as "II. 30 ff., 177; IX. 1–17". */
export function parseReferences(text: string, convert: Convert): ThemeReference[] {
  const references: ThemeReference[] = []
  // The book sometimes has a comma where a period or a semicolon is meant, or a period too many.
  const pattern = /(?:([IVXLC]+)[.,] )?(\d+)(?:–(\d+)|( to end)| (ff?)\.?)?\.?(, footnote\.)?(?:[;,] |;?$)/y
  let surah = 0
  while (pattern.lastIndex < text.length) {
    const at = pattern.lastIndex
    const match = pattern.exec(text)
    if (!match) throw new Error(`"${text.slice(at)}" cannot be read as references`)
    const [, numeral, verse, last, toEnd, following, footnote] = match
    if (numeral) surah = parseRoman(numeral)
    const first = Number(verse)
    const [from, to] = convert(surah, first, toEnd ? undefined : last ? Number(last) : following === 'f' ? first + 1 : first)
    // "ff." needs at least one verse that follows.
    if (following === 'ff') convert(surah, first, first + 1)
    references.push({ surah, from, to, ...(following === 'ff' && { open: true }), ...(footnote && { footnote: true }) })
  }
  return references
}

/** Reads one line of the index without its indentation. */
export function parseEntry(line: string, convert: Convert): ThemeEntry {
  const match = /^(.+?)(?::$|,? (?=[IVXLC]+[.,] \d)|, (?=(?:also )?see ))(.*)$/.exec(line)
  if (!match) throw new Error(`"${line}" has no references`)
  const [, heading, rest] = match as unknown as [string, string, string]

  const footnote = /^see footnote (.+)$/.exec(rest)
  if (footnote) {
    return { heading, references: parseReferences(footnote[1]!, convert).map((reference) => ({ ...reference, footnote: true })) }
  }
  const see = /^(?:(.*?)[,.] )?(?:also see|[Ss]ee(?: also| under)?) (.+?)\.?(?:, ([IVXLC]+\. .+))?$/.exec(rest)
  if (!see) return { heading, references: parseReferences(rest, convert) }
  return {
    heading,
    references: [see[1], see[3]].flatMap((text) => (text ? parseReferences(text, convert) : [])),
    see: see[2]!.split(/, | and /),
  }
}

/** Two spaces of indentation mean one level. Lines with "#" name a part, lines with "@" a page. */
export function parseIndex(source: string, convert: Convert): ThemePart[] {
  if (!source.endsWith('\n')) throw new Error('The transcription must end with a line break')
  const parts: ThemePart[] = []
  let above: ThemeEntry[] = []
  for (const [index, line] of source.slice(0, -1).split('\n').entries()) {
    try {
      if (/^@ \d+$/.test(line)) continue
      const title = /^# (\S.*)$/.exec(line)?.[1]
      if (title) {
        parts.push({ title, entries: [] })
        above = []
        continue
      }
      const [, indentation, text] = /^((?: {2})*)(\S.*\S)$/.exec(line) ?? []
      if (text === undefined || parts.length === 0) throw new Error('A part, a page or an entry is expected')
      const level = indentation!.length / 2
      if (level > above.length) throw new Error('The entry is indented too far')
      const entry = parseEntry(text, convert)
      above = [...above.slice(0, level), entry]
      if (level === 0) parts.at(-1)!.entries.push(entry)
      else (above[level - 1]!.entries ??= []).push(entry)
    } catch (error) {
      throw new Error(`Line ${index + 1}: ${(error as Error).message}`)
    }
  }
  const empty = (entries: ThemeEntry[]): ThemeEntry | undefined =>
    entries.find(({ references, see, entries: below }) => (references.length === 0 && !see && !below) || (below && empty(below)))
  for (const { entries } of parts) {
    const found = empty(entries)
    if (found) throw new Error(`"${found.heading}" refers to nothing`)
  }
  return parts
}

export function correctIndex(source: string, corrections: IndexCorrection[]): string {
  const lines = source.split('\n')
  for (const { entry, printed, corrected } of corrections) {
    const found = lines.flatMap((line, i) => (line.startsWith(`${entry}, `) ? [i] : []))
    const line = found.length === 1 ? lines[found[0]!]! : ''
    if (line.split(printed).length !== 2) throw new Error(`"${entry}" does not contain "${printed}" exactly once`)
    lines[found[0]!] = line.replace(printed, () => corrected)
  }
  return lines.join('\n')
}

const sha256 = (content: string) => `sha256:${createHash('sha256').update(content).digest('hex')}`

/** The verses of the book, from the transcription of the translation. */
export async function bookConverter(): Promise<Convert> {
  const read = (path: string) => readFile(join(TRANSLATION_DIR, 'source', path), 'utf8')
  const surahs = parseTranscription(await read('pickthall-1930.txt'))
  const counts = new Map([...surahs].map(([surah, verses]) => [surah, Math.max(...verses.keys())]))
  return converter(counts, JSON.parse(await read('alignment.json')) as Alignment)
}

/** Returns the content of every generated file, keyed by its path relative to THEMES_DIR. */
export async function buildThemes(): Promise<Map<string, string>> {
  const read = (path: string) => readFile(join(THEMES_DIR, path), 'utf8')
  const manifest: Manifest = JSON.parse(await read('manifest.json'))
  const source = await read(manifest.file)
  const checksum = sha256(source)
  if (checksum !== manifest.source_checksum) {
    throw new Error(`${manifest.file} does not match its checksum.\n  expected ${manifest.source_checksum}\n  actual   ${checksum}`)
  }
  const corrected = correctIndex(source, JSON.parse(await read(manifest.corrections_file)) as IndexCorrection[])
  const index: ThemeIndex = { notice: manifest.notice, parts: parseIndex(corrected, await bookConverter()) }
  const content = `${JSON.stringify(index)}\n`
  const checksums = { [manifest.dataset]: { sourceChecksum: checksum, files: { 'index.json': sha256(content) } } }
  return new Map([
    ['index.json', content],
    ['checksums.json', `${JSON.stringify(checksums, null, 1)}\n`],
  ])
}
