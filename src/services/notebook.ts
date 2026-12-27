import type { AyahRef, SurahInfo } from '../types/quran.ts'

/** What the reader has added to one ayah. An entry without a bookmark and without a note does not exist. */
export interface Entry extends AyahRef {
  /** ISO 8601, UTC. Null if the ayah has no bookmark. */
  bookmarkedAt: string | null
  /** Empty if there is none. */
  note: string
  noteUpdatedAt: string | null
}

/** What to do where the notebook and the file have different notes for the same ayah. */
export type NoteChoice = 'both' | 'mine' | 'file'

const FORMAT = 'ayah-notebook'
const VERSION = 1
/** Far more than a notebook needs. Protects against choosing a wrong, very large file. */
export const MAX_FILE_SIZE = 50_000_000
const ENTRY_FIELDS = ['surah', 'ayah', 'bookmarkedAt', 'note', 'noteUpdatedAt']
const FILE_FIELDS = ['format', 'version', 'exportedAt', 'ayahNumbering', 'entries']
/** The numbering that surah and ayah numbers in the file refer to. */
const NUMBERING = 'Kufan (6,236 ayahs)'

export const keyOf = ({ surah, ayah }: AyahRef) => `${surah}:${ayah}`
export const isEmpty = ({ bookmarkedAt, note }: Entry) => bookmarkedAt === null && note === ''
export const inQuranOrder = (a: AyahRef, b: AyahRef) => a.surah - b.surah || a.ayah - b.ayah

/** Changes whenever the entry does. FNV-1a over everything in it: short, and only to notice a difference. */
export function fingerprint({ bookmarkedAt, note, noteUpdatedAt }: Entry): number {
  let hash = 0x811c9dc5
  for (const byte of new TextEncoder().encode(JSON.stringify([bookmarkedAt, note, noteUpdatedAt]))) {
    hash = Math.imul(hash ^ byte, 0x01000193)
  }
  return hash >>> 0
}

/**
 * What the reader has in a file outside the browser. It lists the content rather than only the time
 * of the export: an entry can be saved during an export, and clocks can be set back.
 */
export interface Copy {
  exportedAt: string | null
  /** The fingerprint of every entry in the file, by "surah:ayah". */
  entries: Record<string, number>
}

export const copyOf = (entries: Iterable<Entry>, exportedAt: string | null): Copy => ({
  exportedAt,
  entries: Object.fromEntries([...entries].map((entry) => [keyOf(entry), fingerprint(entry)])),
})

export const isCopied = (entry: Entry, copy: Copy) => copy.entries[keyOf(entry)] === fingerprint(entry)

/** The content of an export file. */
export const writeNotebook = (entries: Iterable<Entry>, now: Date) =>
  `${JSON.stringify(
    {
      format: FORMAT,
      version: VERSION,
      exportedAt: now.toISOString(),
      ayahNumbering: NUMBERING,
      entries: [...entries].sort(inQuranOrder),
    },
    null,
    2,
  )}\n`

/** A reason for refusing a file, in words for the reader. */
export class NotebookFileError extends Error {}

function refuse(reason: string): never {
  throw new NotebookFileError(reason)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isTime = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString() === value

function readEntry(value: unknown, position: number, surahs: SurahInfo[]): Entry {
  const where = `Entry ${position}`
  if (!isObject(value)) refuse(`${where} is not readable.`)
  const { surah, ayah, bookmarkedAt, note, noteUpdatedAt } = value
  const unknown = Object.keys(value).find((field) => !ENTRY_FIELDS.includes(field))
  if (unknown !== undefined) refuse(`${where} contains something that this version of Ayah does not know: “${unknown.slice(0, 40)}”.`)
  const info = Number.isInteger(surah) ? surahs[(surah as number) - 1] : undefined
  if (!info || !Number.isInteger(ayah) || (ayah as number) < 1 || (ayah as number) > info.ayahCount) {
    refuse(`${where} belongs to an ayah that does not exist.`)
  }
  const at = `${where} (${surah}:${ayah})`
  if (bookmarkedAt !== null && !isTime(bookmarkedAt)) refuse(`${at} has a bookmark without a valid date.`)
  if (typeof note !== 'string' || (note !== '' && note.trim() === '')) refuse(`${at} has a note that is not readable.`)
  if (note === '' ? noteUpdatedAt !== null : !isTime(noteUpdatedAt)) refuse(`${at} has a note without a valid date.`)
  if (bookmarkedAt === null && note === '') refuse(`${at} has neither a bookmark nor a note.`)
  return { surah: surah as number, ayah: ayah as number, bookmarkedAt, note, noteUpdatedAt: noteUpdatedAt as string | null }
}

/**
 * Reads an export file. It is refused as a whole if any part of it is not understood: a partial
 * import would look complete.
 */
export function readNotebook(text: string, surahs: SurahInfo[]): { exportedAt: string; entries: Entry[] } {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    refuse('The file is damaged, or it is not a notebook exported from Ayah.')
  }
  if (!isObject(file) || file.format !== FORMAT) refuse('This is not a notebook exported from Ayah.')
  if (typeof file.version === 'number' && file.version > VERSION) {
    refuse('The file comes from a newer version of Ayah. Load the new version, then try again.')
  }
  if (file.version !== VERSION || file.ayahNumbering !== NUMBERING || !isTime(file.exportedAt) || !Array.isArray(file.entries)) {
    refuse('The file is damaged: its beginning is not complete.')
  }
  const unknown = Object.keys(file).find((field) => !FILE_FIELDS.includes(field))
  if (unknown !== undefined) refuse(`The file contains something that this version of Ayah does not know: “${unknown.slice(0, 40)}”.`)

  const entries = file.entries.map((entry, index) => readEntry(entry, index + 1, surahs))
  const known = new Set<string>()
  for (const entry of entries) {
    const key = keyOf(entry)
    if (known.has(key)) refuse(`The file contains ayah ${key} twice.`)
    known.add(key)
  }
  return { exportedAt: file.exportedAt, entries }
}

/** Whether a note is part of another as whole paragraphs, for example because it was imported before. */
const contains = (note: string, part: string) => `\n\n${note}\n\n`.includes(`\n\n${part}\n\n`)

export const notesDiffer = (mine: Entry | undefined, theirs: Entry) =>
  !!mine?.note && theirs.note !== '' && !contains(mine.note, theirs.note)

/** Adds an entry from a file to the one in the notebook. Bookmarks and notes are never removed. */
export function mergeEntry(mine: Entry | undefined, theirs: Entry, choice: NoteChoice, now: Date): Entry {
  if (!mine) return theirs
  const bookmarkedAt = mine.bookmarkedAt ?? theirs.bookmarkedAt
  const withNote = ({ note, noteUpdatedAt }: Pick<Entry, 'note' | 'noteUpdatedAt'>) => ({ ...mine, bookmarkedAt, note, noteUpdatedAt })
  if (mine.note === '') return withNote(theirs)
  if (!notesDiffer(mine, theirs) || choice === 'mine') return withNote(mine)
  if (choice === 'file') return withNote(theirs)
  return withNote({ note: `${mine.note}\n\n${theirs.note}`, noteUpdatedAt: now.toISOString() })
}

/** What an import would do, to tell the reader before anything changes. */
export function compareNotebooks(mine: ReadonlyMap<string, Entry>, theirs: Entry[]) {
  const at = (entry: Entry) => mine.get(keyOf(entry))
  return {
    bookmarks: theirs.filter((entry) => entry.bookmarkedAt).length,
    notes: theirs.filter((entry) => entry.note).length,
    newBookmarks: theirs.filter((entry) => entry.bookmarkedAt && !at(entry)?.bookmarkedAt).length,
    newNotes: theirs.filter((entry) => entry.note && !at(entry)?.note).length,
    differentNotes: theirs.filter((entry) => notesDiffer(at(entry), entry)).length,
  }
}
