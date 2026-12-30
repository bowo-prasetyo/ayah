import type { AyahRef, SurahInfo } from '../types/quran.ts'
import { isSame, parsePassages, type Passage } from './memorize.ts'
import { parsePlan, type Plan } from './plan.ts'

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

/** A text in the study journal. An entry without a text does not exist. */
export interface JournalEntry {
  /** Random. It keeps an entry the same one when its text or day changes, also in another browser. */
  id: string
  /** The day that the reader gave it, as YYYY-MM-DD. */
  day: string
  text: string
  /** ISO 8601, UTC. */
  createdAt: string
  updatedAt: string
}

/** Everything that an export contains. */
export interface Notebook {
  entries: Entry[]
  journal: JournalEntry[]
}

/** What the reader is doing over a longer time. An export contains it only if the reader wants. */
export interface Progress {
  /** Null if there is none. */
  plan: Plan | null
  /** What the reader memorizes. */
  passages: Passage[]
}
export const NO_PROGRESS: Readonly<Progress> = { plan: null, passages: [] }

/** What to do where the notebook and the file have different texts for the same ayah or journal entry. */
export type NoteChoice = 'both' | 'mine' | 'file'

const FORMAT = 'ayah-notebook'
/** Version 2 added collections, version 3 the journal, and version 4 the reading plan and the passages to memorize. */
const VERSION = 4
/** Far more than a notebook needs. Protects against choosing a wrong, very large file. */
export const MAX_FILE_SIZE = 50_000_000
const ENTRY_FIELDS = ['surah', 'ayah', 'bookmarkedAt', 'note', 'noteUpdatedAt', 'collections', 'collectionsUpdatedAt']
const FILE_FIELDS = ['format', 'version', 'exportedAt', 'ayahNumbering', 'entries', 'journal', 'plan', 'passages']
const JOURNAL_FIELDS = ['id', 'day', 'text', 'createdAt', 'updatedAt']
const PLAN_FIELDS = ['id', 'unit', 'amount', 'first', 'days', 'place']
const PASSAGE_FIELDS = ['surah', 'from', 'to', 'revised', 'next', 'pause']
/** The numbering that surah and ayah numbers in the file refer to. */
export const NUMBERING = 'Kufan (6,236 ayahs)'

export const keyOf = ({ surah, ayah }: AyahRef) => `${surah}:${ayah}`
type Item = Entry | JournalEntry | Plan | Passage
/** Everything shares one record of copies, so the keys must differ. */
function copyKey(item: Item) {
  if ('unit' in item) return `plan:${item.id}`
  if ('from' in item) return `passage:${item.surah}:${item.from}:${item.to}`
  return 'id' in item ? `journal:${item.id}` : keyOf(item)
}
const isProgressKey = (key: string) => /^(plan|passage):/.test(key)
/** The newest day first, and on the same day the newest entry. */
export const newestFirst = (a: JournalEntry, b: JournalEntry) =>
  a.day === b.day ? (a.createdAt < b.createdAt ? 1 : -1) : a.day < b.day ? 1 : -1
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
export function fingerprint(item: Item): number {
  // Without the place, which changes with every page that is read.
  if ('unit' in item) return hashOf([item.unit, item.amount, item.first, item.days])
  if ('from' in item) return hashOf([item.revised, item.next, item.pause])
  if ('id' in item) return hashOf([item.day, item.text, item.updatedAt])
  const { bookmarkedAt, note, noteUpdatedAt, collections, collectionsUpdatedAt } = item
  // Without collections, it is the same as before version 1.2.0, so that copies made then still count.
  return hashOf([bookmarkedAt, note, noteUpdatedAt, ...(collections.length > 0 ? [collections, collectionsUpdatedAt] : [])])
}

function hashOf(content: unknown[]): number {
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
  /** The fingerprint of everything in the file, by "surah:ayah", "journal:id", "plan:id" or "passage:surah:from:to". */
  entries: Record<string, number>
}

export const copyOf = ({ entries, journal, plan, passages }: Notebook & Progress, exportedAt: string | null): Copy => ({
  exportedAt,
  entries: Object.fromEntries(
    [...entries, ...journal, ...(plan ? [plan] : []), ...passages].map((item) => [copyKey(item), fingerprint(item)]),
  ),
})

/** For a file without the progress: what an earlier file has of it still counts. */
export const withEarlierProgress = (copy: Copy, earlier: Copy): Copy => ({
  ...copy,
  entries: { ...Object.fromEntries(Object.entries(earlier.entries).filter(([key]) => isProgressKey(key))), ...copy.entries },
})

export const isCopied = (item: Item, copy: Copy) => copy.entries[copyKey(item)] === fingerprint(item)

/** The content of an export file. */
export const writeNotebook = ({ entries, journal, plan, passages }: Notebook & Progress, now: Date) =>
  `${JSON.stringify(
    {
      format: FORMAT,
      version: VERSION,
      exportedAt: now.toISOString(),
      ayahNumbering: NUMBERING,
      entries: [...entries].sort(inQuranOrder),
      journal: [...journal].sort(newestFirst),
      plan,
      passages: [...passages].sort((a, b) => a.surah - b.surah || a.from - b.from || a.to - b.to),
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

/** Whether it is a name as Ayah saves it. */
export const isName = (value: unknown): value is string =>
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

const isDay = (value: unknown): value is string => typeof value === 'string' && isTime(`${value}T00:00:00.000Z`)
const isId = (value: unknown): value is string => typeof value === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(value)

function readJournalEntry(value: unknown, position: number): JournalEntry {
  const where = `Journal entry ${position}`
  if (!isObject(value)) refuse(`${where} is not readable.`)
  const { id, day, text, createdAt, updatedAt } = value
  const unknown = Object.keys(value).find((field) => !JOURNAL_FIELDS.includes(field))
  if (unknown !== undefined) refuse(`${where} contains something that this version of Ayah does not know: “${unknown.slice(0, 40)}”.`)
  if (!isId(id)) refuse(`${where} has no valid ID.`)
  if (!isDay(day) || !isTime(createdAt) || !isTime(updatedAt)) refuse(`${where} has no valid date.`)
  if (typeof text !== 'string' || text.trim() === '') refuse(`${where} has no text that is readable.`)
  return { id, day, text, createdAt, updatedAt }
}

const exists = ({ surah, ayah }: AyahRef, surahs: SurahInfo[]) => ayah >= 1 && ayah <= (surahs[surah - 1]?.ayahCount ?? 0)

function readPlan(value: unknown, surahs: SurahInfo[]): Plan | null {
  if (value === null) return null
  if (!isObject(value)) refuse('The reading plan is not readable.')
  const unknown = Object.keys(value).find((field) => !PLAN_FIELDS.includes(field))
  if (unknown !== undefined) refuse(`The reading plan contains something that this version of Ayah does not know: “${unknown.slice(0, 40)}”.`)
  const plan = parsePlan(JSON.stringify(value))
  if (!plan || !isId(plan.id) || !plan.days.every(isDay)) refuse('The reading plan is not readable.')
  if (value.place !== null && (!plan.place || !exists(plan.place, surahs))) refuse('The reading plan has a place that does not exist.')
  return plan
}

function readPassage(value: unknown, position: number, surahs: SurahInfo[]): Passage {
  const where = `Passage ${position} to memorize`
  if (!isObject(value)) refuse(`${where} is not readable.`)
  const unknown = Object.keys(value).find((field) => !PASSAGE_FIELDS.includes(field))
  if (unknown !== undefined) refuse(`${where} contains something that this version of Ayah does not know: “${unknown.slice(0, 40)}”.`)
  const [passage] = parsePassages(JSON.stringify([value]))
  const isRead = passage && passage.pause === value.pause && [passage.revised, passage.next].every((day) => day === null || isDay(day))
  if (!isRead) refuse(`${where} is not readable.`)
  if (!exists({ surah: passage.surah, ayah: passage.to }, surahs)) refuse(`${where} does not exist in the Qur'an.`)
  return passage
}

/**
 * Reads an export file. It is refused as a whole if any part of it is not understood: a partial
 * import would look complete.
 */
export function readNotebook(text: string, surahs: SurahInfo[]): Notebook & Progress & { exportedAt: string } {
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
  if (![1, 2, 3, VERSION].includes(file.version as number) || file.ayahNumbering !== NUMBERING || !isTime(file.exportedAt) || !Array.isArray(file.entries)) {
    refuse('The file is damaged: its beginning is not complete.')
  }
  // Files of versions 1 and 2 have no journal.
  const { journal = Number(file.version) >= 3 ? null : [] } = file
  if (!Array.isArray(journal)) refuse('The file is damaged: its journal is missing.')
  // Files of versions 1 to 3 have no plan and no passages.
  const { plan, passages } = file.version === VERSION ? file : { ...NO_PROGRESS, ...file }
  if (plan === undefined || !Array.isArray(passages)) refuse('The file is damaged: its reading plan or passages are missing.')
  const unknown = Object.keys(file).find((field) => !FILE_FIELDS.includes(field))
  if (unknown !== undefined) refuse(`The file contains something that this version of Ayah does not know: “${unknown.slice(0, 40)}”.`)

  const entries = file.entries.map((entry, index) => readEntry(entry, index + 1, surahs))
  const known = new Set<string>()
  for (const entry of entries) {
    const key = keyOf(entry)
    if (known.has(key)) refuse(`The file contains ayah ${key} twice.`)
    known.add(key)
  }
  const texts = journal.map((entry, index) => readJournalEntry(entry, index + 1))
  if (new Set(texts.map(({ id }) => id)).size < texts.length) refuse('The file contains a journal entry twice.')
  const memorized = passages.map((passage, index) => readPassage(passage, index + 1, surahs))
  if (memorized.some((passage, index) => memorized.findIndex((other) => isSame(other, passage)) < index)) {
    refuse('The file contains a passage to memorize twice.')
  }
  return { exportedAt: file.exportedAt, entries, journal: texts, plan: readPlan(plan, surahs), passages: memorized }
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

export const journalDiffers = (mine: JournalEntry | undefined, theirs: JournalEntry) => !!mine && !contains(mine.text, theirs.text)

/** Adds a journal entry from a file. */
export function mergeJournal(mine: JournalEntry | undefined, theirs: JournalEntry, choice: NoteChoice, now: Date): JournalEntry {
  if (!mine) return theirs
  if (!journalDiffers(mine, theirs) || choice === 'mine') return mine
  if (choice === 'file') return theirs
  return { ...mine, text: `${mine.text}\n\n${theirs.text}`, updatedAt: now.toISOString() }
}

/** What to do if the file has another reading plan. There is only one at a time. */
export type PlanChoice = 'mine' | 'file'
export const plansDiffer = (mine: Plan | null, theirs: Plan | null) => !!mine && !!theirs && mine.id !== theirs.id

export function mergePlan(mine: Plan | null, theirs: Plan | null, choice: PlanChoice): Plan | null {
  if (!mine || !theirs) return mine ?? theirs
  if (plansDiffer(mine, theirs)) return choice === 'file' ? theirs : mine
  // The same plan: where more is read.
  return theirs.days.length > mine.days.length ? theirs : mine
}

/** Adds the passages of a file. Where both have one, the one that was revised last counts. Gives back `mine` if nothing is new. */
export function mergePassages(mine: Passage[], theirs: Passage[]): Passage[] {
  const newer = (own: Passage) => theirs.find((other) => isSame(own, other) && (other.revised ?? '') > (own.revised ?? ''))
  const added = theirs.filter((other) => !mine.some((own) => isSame(own, other)))
  return added.length > 0 || mine.some(newer) ? [...mine.map((own) => newer(own) ?? own), ...added] : mine
}

/** What an import would do, to tell the reader before anything changes. */
export function compareNotebooks(
  mine: ReadonlyMap<string, Entry>,
  myJournal: ReadonlyMap<string, JournalEntry>,
  myProgress: Progress,
  { entries: theirs, journal, plan, passages }: Notebook & Progress,
) {
  const merged = mergePassages(myProgress.passages, passages)
  const at = (entry: Entry) => mine.get(keyOf(entry))
  const isNew = (entry: Entry) => (name: string) => !at(entry)?.collections.some((own) => nameKey(own) === nameKey(name))
  return {
    bookmarks: theirs.filter((entry) => entry.bookmarkedAt).length,
    notes: theirs.filter((entry) => entry.note).length,
    newBookmarks: theirs.filter((entry) => entry.bookmarkedAt && !at(entry)?.bookmarkedAt).length,
    newNotes: theirs.filter((entry) => entry.note && !at(entry)?.note).length,
    collections: listCollections(theirs).length,
    newInCollections: theirs.filter((entry) => entry.collections.some(isNew(entry))).length,
    journal: journal.length,
    newJournal: journal.filter(({ id }) => !myJournal.has(id)).length,
    differentJournal: journal.filter((entry) => journalDiffers(myJournal.get(entry.id), entry)).length,
    plan,
    isPlanNew: mergePlan(myProgress.plan, plan, 'mine') !== myProgress.plan,
    isPlanDifferent: plansDiffer(myProgress.plan, plan),
    passages: passages.length,
    newPassages: merged.length - myProgress.passages.length,
    revisedPassages: myProgress.passages.filter((passage) => !merged.includes(passage)).length,
    differentNotes: theirs.filter((entry) => notesDiffer(at(entry), entry)).length,
  }
}
