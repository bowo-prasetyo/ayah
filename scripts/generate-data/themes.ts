import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Theme, ThemeEntry, ThemeIndex, ThemeLink, ThemePart, ThemeReference } from '../../src/types/themes.ts'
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

/** An explanation by Ayah, for an entry below a heading. */
export interface IndexNote {
  entry: string
  below: string
  note: string
}

/** An entry as it is read, before its links to other headings are resolved. */
export interface ReadEntry extends Omit<ThemeEntry, 'see' | 'entries'> {
  see?: string[]
  entries?: ReadEntry[]
}

interface Manifest {
  dataset: string
  notice: string
  file: string
  source_checksum: string
  corrections_file: string
  notes_file: string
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
export function parseEntry(line: string, convert: Convert): ReadEntry {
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
export function parseIndex(source: string, convert: Convert): { title: string; entries: ReadEntry[] }[] {
  if (!source.endsWith('\n')) throw new Error('The transcription must end with a line break')
  const parts: { title: string; entries: ReadEntry[] }[] = []
  let above: ReadEntry[] = []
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
  const empty = (entries: ReadEntry[]): ReadEntry | undefined =>
    entries.find(({ references, see, entries: below }) => (references.length === 0 && !see && !below) || (below && empty(below)))
  for (const { entries } of parts) {
    const found = empty(entries)
    if (found) throw new Error(`"${found.heading}" refers to nothing`)
  }
  return parts
}

const PART_IDS: Record<string, string> = { 'General Index': 'general', 'Index of Legislation': 'legislation' }
/** Where the first word of a link does not lead to one heading. The key is the entry and the link, as printed. */
const LINKS: Record<string, string> = {
  'Al-Lât, see Lât-Al': 'Lât (Al)',
  'Children of, see Children': 'Children (the, of Israel)',
  'Daughters, see Legislation': 'Children',
  'People of the Scriptures, see Scripture': 'Scripture (People of the)',
}

const letters = (text: string) => text.normalize('NFD').replaceAll(/[\p{M}‘’]/gu, '').toLowerCase()
/** For an address, for example "dhul-qarneyn". */
export const themeId = (heading: string) => letters(heading).replaceAll(/[^a-z]+/g, '-').replaceAll(/^-|-$/g, '')
const firstWord = (text: string) => letters(text).split(' ')[0]!.replaceAll(/[^a-z]/g, '')

/** Gives every main heading an address, and finds the headings that the book refers to. */
export function linkIndex(parts: { title: string; entries: ReadEntry[] }[]): ThemePart[] {
  const read = parts.map(({ title, entries }) => {
    const id = PART_IDS[title]
    if (!id) throw new Error(`"${title}" is not a known part`)
    return { id, title, themes: entries.map((entry) => ({ ...entry, id: themeId(entry.heading) })) }
  })
  for (const { title, themes } of read) {
    if (new Set(themes.map(({ id }) => id)).size < themes.length) throw new Error(`Two headings of "${title}" have the same address`)
  }

  function findLink(partId: string, heading: string, text: string): ThemeLink {
    const part = read.find(({ id }) => id === (text === 'Legislation' ? 'legislation' : partId))!
    const wanted = LINKS[`${heading}, see ${text}`]
    const word = firstWord(text === 'Legislation' ? heading : text)
    const found = part.themes.filter((theme) => (wanted ? theme.heading === wanted : firstWord(theme.heading) === word))
    if (found.length !== 1) throw new Error(`"${heading}, see ${text}" leads to ${found.length} headings`)
    const [theme] = found as [(typeof found)[0]]
    // A heading that only refers to another one is skipped.
    const isOnlyLink = theme.references.length === 0 && !theme.entries && theme.see?.length === 1
    return isOnlyLink ? { ...findLink(part.id, theme.heading, theme.see![0]!), text } : { text, part: part.id, id: theme.id }
  }
  const link = <T extends ReadEntry>(partId: string, { see, entries, ...entry }: T): Omit<T, 'see' | 'entries'> & ThemeEntry => ({
    ...entry,
    ...(see && { see: see.map((text) => findLink(partId, entry.heading, text)) }),
    ...(entries && { entries: entries.map((below) => link(partId, below)) }),
  })
  return read.map(({ id, title, themes }) => ({ id, title, themes: themes.map((theme): Theme => link(id, theme)) }))
}

/** Adds the explanations of Ayah. */
export function annotate(parts: { entries: ReadEntry[] }[], notes: IndexNote[]) {
  for (const { entry, below, note } of notes) {
    const found = parts
      .flatMap(({ entries }) => entries.filter(({ heading }) => heading === entry))
      .flatMap(({ entries = [] }) => entries.filter(({ heading }) => heading === below))
    if (found.length !== 1) throw new Error(`"${entry}" does not have "${below}" exactly once`)
    found[0]!.note = note
  }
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
  const parts = parseIndex(corrected, await bookConverter())
  annotate(parts, JSON.parse(await read(manifest.notes_file)) as IndexNote[])
  const index: ThemeIndex = { notice: manifest.notice, parts: linkIndex(parts) }
  const content = `${JSON.stringify(index)}\n`
  const checksums = { [manifest.dataset]: { sourceChecksum: checksum, files: { 'index.json': sha256(content) } } }
  return new Map([
    ['index.json', content],
    ['checksums.json', `${JSON.stringify(checksums, null, 1)}\n`],
  ])
}
