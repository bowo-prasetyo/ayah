import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { TranslationFile, TranslationNote } from '../../src/types/translation.ts'

const TRANSLATIONS = join(import.meta.dirname, '../../public/data/translations')
export const INDONESIAN_DIR = join(TRANSLATIONS, 'id/quranenc-indonesian-affairs')
export const JAPANESE_DIR = join(TRANSLATIONS, 'ja/quranenc-saeed-sato')

interface Manifest {
  dataset: string
  notice: string
  file: string
  source_checksum: string
}
interface Row {
  surah: number
  ayah: number
  text: string
  footnotes: string
}

const COLUMNS = 'id,sura,aya,translation,footnotes'
const unquote = (field: string) => field.slice(1, -1).replaceAll('""', '"')

/** Reads QuranEnc's CSV file. The block with its version comes first, and belongs to every copy. */
export function parseCsv(csv: string): { information: string; rows: Row[] } {
  const content = csv.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n')
  const head = /^("[^"]*"),,,,\n(.*)\n/.exec(content)
  if (!head || head[2] !== COLUMNS) throw new Error('The beginning of the file is not as expected')
  const row = /(\d+),(\d+),(\d+),("(?:[^"]|"")*"),("(?:[^"]|"")*")(?:\n|$)/y
  row.lastIndex = head[0].length
  const rows: Row[] = []
  while (row.lastIndex < content.length) {
    const at = row.lastIndex
    const match = row.exec(content)
    if (!match || Number(match[1]) !== rows.length + 1) throw new Error(`Row ${rows.length + 1} is not as expected, at ${at}`)
    rows.push({ surah: Number(match[2]), ayah: Number(match[3]), text: unquote(match[4]!), footnotes: unquote(match[5]!) })
  }
  return { information: unquote(head[1]!), rows }
}

/** Takes the marks, such as [12], out of the text, and remembers where they stand. Nothing else changes. */
export function readNotes({ ayah, text, footnotes }: Row): { text: string; notes: TranslationNote[] } {
  const texts = footnotes === '' ? [] : footnotes.split(/[ \n](?=\[\d+\])/)
  const notes: TranslationNote[] = []
  let plain = ''
  let read = 0
  for (const mark of text.matchAll(/\[(\d+)\]/g)) {
    plain += text.slice(read, mark.index)
    read = mark.index + mark[0].length
    const note = texts[notes.length]
    if (!note?.startsWith(mark[0])) throw new Error(`Footnote ${mark[0]} is missing`)
    notes.push({ ayah, number: Number(mark[1]), at: plain.length, text: note.slice(mark[0].length).replace(/^\s/, '') })
  }
  if (notes.length !== texts.length) throw new Error('A footnote is not used')
  return { text: plain + text.slice(read), notes }
}

const sha256 = (content: string | Uint8Array) => `sha256:${createHash('sha256').update(content).digest('hex')}`
const toJson = (value: unknown) => `${JSON.stringify(value, null, 1)}\n`

/** Returns the content of every generated file, keyed by its path relative to the folder of the translation. */
export async function buildQuranEnc(directory: string): Promise<Map<string, string>> {
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8')) as Manifest
  const source = await readFile(join(directory, manifest.file))
  if (sha256(source) !== manifest.source_checksum) throw new Error(`${manifest.file} does not match its checksum`)
  const { information, rows } = parseCsv(source.toString('utf8'))
  const surahs: TranslationFile['surahs'] = []
  for (const row of rows) {
    if (row.ayah === 1) surahs.push({ ayahs: [], notes: [] })
    const surah = surahs.at(-1)
    if (row.surah !== surahs.length || row.ayah !== surah!.ayahs.length + 1) throw new Error(`Unexpected ayah ${row.surah}:${row.ayah}`)
    const { text, notes } = readNotes(row)
    if (!text) throw new Error(`Ayah ${row.surah}:${row.ayah} is empty`)
    surah!.ayahs.push(text)
    surah!.notes.push(...notes)
  }
  const file: TranslationFile = { notice: `${manifest.notice}\n\n${information}`, surahs }
  const content = toJson(file)
  return new Map([
    ['translation.json', content],
    ['checksums.json', toJson({ [manifest.dataset]: { files: { 'translation.json': sha256(content) } } })],
  ])
}
