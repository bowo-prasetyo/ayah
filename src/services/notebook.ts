import type { AyahRef, SurahInfo } from '../types/quran.ts'

/** What the reader has added to one ayah. An entry without a bookmark, a note or a collection does not exist. */
export interface Entry extends AyahRef {
  /** ISO 8601, UTC. Null if the ayah has no bookmark. */
  bookmarkedAt: string | null
  /** Empty if there is none. */
  note: string
  noteUpdatedAt: string | null
  /** The names of the collections that the ayah is in, sorted. A collection exists as long as an ayah is in it. */
  collections: string[]
  /** Null if the ayah is in no collection. */
  collectionsUpdatedAt: string | null
}

/** What was saved or exported before version 1.2.0 has no collections. */
export type SavedEntry = Omit<Entry, 'collections' | 'collectionsUpdatedAt'> & Partial<Entry>
export const complete = (saved: SavedEntry): Entry => ({ collections: [], collectionsUpdatedAt: null, ...saved })

/** What to do where the notebook and the file have different notes for the same ayah. */
export type NoteChoice = 'both' | 'mine' | 'file'

const FORMAT = 'ayah-notebook'
/** Version 2 added collections. */
const VERSION = 2
/** Far more than a notebook needs. Protects against choosing a wrong, very large file. */
export const MAX_FILE_SIZE = 50_000_000
const ENTRY_FIELDS = ['surah', 'ayah', 'bookmarkedAt', 'note', 'noteUpdatedAt', 'collections', 'collectionsUpdatedAt']
const FILE_FIELDS = ['format', 'version', 'exportedAt', 'ayahNumbering', 'entries']
/** The numbering that surah and ayah numbers in the file refer to. */
const NUMBERING = 'Kufan (6,236 ayahs)'

export const keyOf = ({ surah, ayah }: AyahRef) => `${surah}:${ayah}`
export const isEmpty = ({ bookmarkedAt, note, collections }: Entry) =>
  bookmarkedAt === null && note === '' && collections.length === 0
export const inQuranOrder = (a: AyahRef, b: AyahRef) => a.surah - b.surah || a.ayah - b.ayah

export const MAX_NAME_LENGTH = 60
/** The name of a collection as it is saved. */
export const cleanName = (name: string) => name.normalize('NFC').replace(/\s+/gu, ' ').trim()
/** Names that differ only in capital letters mean the same collection. */
export const nameKey = (name: string) => name.toLowerCase()
const byKey = (a: string, b: string) => (nameKey(a) < nameKey(b) ? -1 : 1)

/** Puts an ayah into a collection, or takes it out. */
export function withCollection(entry: Entry, name: string, included: boolean, now: Date): Entry {
  const others = entry.collections.filter((other) => nameKey(other) !== nameKey(name))
  if ((others.length < entry.collections.length) === included) return entry
  const collections = included ? [...others, name].sort(byKey) : others
  return { ...entry, collections, collectionsUpdatedAt: collections.length > 0 ? now.toISOString() : null }
}

/** Gives a collection another name. If the ayah is already in one with the new name, they become one. */
export function withRenamed(entry: Entry, from: string, to: string, now: Date): Entry {
  if (!entry.collections.some((name) => nameKey(name) === nameKey(from))) return entry
  return withCollection(withCollection(withCollection(entry, from, false, now), to, false, now), to, true, now)
}

/** All collections with the number of their ayahs, by name. */
export function listCollections(entries: Iterable<Entry>): { name: string; count: number }[] {
  const found = new Map<string, { name: string; count: number }>()
  for (const name of [...entries].flatMap((entry) => entry.collections)) {
    const known = found.get(nameKey(name))
    if (known) known.count++
    else found.set(nameKey(name), { name, count: 1 })
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** Changes whenever the entry does. FNV-1a over everything in it: short, and only to notice a difference. */
export function fingerprint({ bookmarkedAt, note, noteUpdatedAt, collections, collectionsUpdatedAt }: Entry): number {
  // Without collections, it is the same as before version 1.2.0, so that copies made then still count.
  const content = [bookmarkedAt, note, noteUpdatedAt, ...(collections.length > 0 ? [collections, collectionsUpdatedAt] : [])]
  let hash = 0x811c9dc5
  for (const byte of new TextEncoder().encode(JSON.stringify(content))) {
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

const isName = (value: unknown): value is string =>
  typeof value === 'string' && value !== '' && value === cleanName(value) && [...value].length <= MAX_NAME_LENGTH

function readEntry(value: unknown, position: number, surahs: SurahInfo[]): Entry {
  const where = `Entry ${position}`
  if (!isObject(value)) refuse(`${where} is not readable.`)
  const { surah, ayah, bookmarkedAt, note, noteUpdatedAt, collections = [], collectionsUpdatedAt = null } = value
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
  if (!Array.isArray(collections) || !collections.every(isName)) refuse(`${at} has a collection whose name is not readable.`)
  if (new Set(collections.map(nameKey)).size < collections.length) refuse(`${at} is in the same collection twice.`)
  if (collections.length === 0 ? collectionsUpdatedAt !== null : !isTime(collectionsUpdatedAt)) {
    refuse(`${at} has collections without a valid date.`)
  }
  const entry: Entry = {
    surah: surah as number,
    ayah: ayah as number,
    bookmarkedAt,
    note,
    noteUpdatedAt: noteUpdatedAt as string | null,
    collections: [...collections].sort(byKey),
    collectionsUpdatedAt: collectionsUpdatedAt as string | null,
  }
  if (isEmpty(entry)) refuse(`${at} has neither a bookmark nor a note, and is in no collection.`)
  return entry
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
  if ((file.version !== VERSION && file.version !== 1) || file.ayahNumbering !== NUMBERING || !isTime(file.exportedAt) || !Array.isArray(file.entries)) {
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

/** Adds an entry from a file to the one in the notebook. Bookmarks, notes and collections are never removed. */
export function mergeEntry(mine: Entry | undefined, theirs: Entry, choice: NoteChoice, now: Date): Entry {
  if (!mine) return theirs
  const bookmarkedAt = mine.bookmarkedAt ?? theirs.bookmarkedAt
  const missing = theirs.collections.filter((name) => !mine.collections.some((own) => nameKey(own) === nameKey(name)))
  const together = missing.reduce((entry, name) => withCollection(entry, name, true, now), mine)
  const { collections, collectionsUpdatedAt } = mine.collections.length > 0 ? together : theirs
  const withNote = ({ note, noteUpdatedAt }: Pick<Entry, 'note' | 'noteUpdatedAt'>) => ({
    ...mine,
    bookmarkedAt,
    note,
    noteUpdatedAt,
    collections,
    collectionsUpdatedAt,
  })
  if (mine.note === '') return withNote(theirs)
  if (!notesDiffer(mine, theirs) || choice === 'mine') return withNote(mine)
  if (choice === 'file') return withNote(theirs)
  return withNote({ note: `${mine.note}\n\n${theirs.note}`, noteUpdatedAt: now.toISOString() })
}

/** What an import would do, to tell the reader before anything changes. */
export function compareNotebooks(mine: ReadonlyMap<string, Entry>, theirs: Entry[]) {
  const at = (entry: Entry) => mine.get(keyOf(entry))
  const isNew = (entry: Entry) => (name: string) => !at(entry)?.collections.some((own) => nameKey(own) === nameKey(name))
  return {
    bookmarks: theirs.filter((entry) => entry.bookmarkedAt).length,
    notes: theirs.filter((entry) => entry.note).length,
    newBookmarks: theirs.filter((entry) => entry.bookmarkedAt && !at(entry)?.bookmarkedAt).length,
    newNotes: theirs.filter((entry) => entry.note && !at(entry)?.note).length,
    collections: listCollections(theirs).length,
    newInCollections: theirs.filter((entry) => entry.collections.some(isNew(entry))).length,
    differentNotes: theirs.filter((entry) => notesDiffer(at(entry), entry)).length,
  }
}
