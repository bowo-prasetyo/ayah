import { computed, ref, shallowReactive, shallowRef } from 'vue'
import { offerFile } from '../services/download.ts'
import { changeNotebook, deleteAll, readAll, type Changes } from '../services/notebook-db.ts'
import {
  complete,
  copyOf,
  isCopied,
  isEmpty,
  keyOf,
  listCollections,
  mergeEntry,
  mergeJournal,
  mergePassages,
  mergePlan,
  nameKey,
  NO_PROGRESS,
  withCollection,
  withEarlierProgress,
  withRenamed,
  writeNotebook,
  type Copy,
  type Entry,
  type JournalEntry,
  type Notebook,
  type NoteChoice,
  type PlanChoice,
  type Progress,
} from '../services/notebook.ts'
import type { AyahRef } from '../types/quran.ts'
import { keepDrafts } from './drafts.ts'
import { passages, readPassages, savePassages } from './memorize.ts'
import { plan, readPlan, replacePlan } from './plan.ts'

const COPY_KEY = 'ayah:notebook-copy'
const WEEK = 7 * 24 * 3_600_000

/** What the reader has added to ayahs, by "surah:ayah". Only the functions below change it. */
export const entries = shallowReactive(new Map<string, Entry>())
/** The study journal, by ID. */
export const journal = shallowReactive(new Map<string, JournalEntry>())
export const notebookStatus = ref<'loading' | 'ready' | 'unavailable'>('loading')
/** Counts changes that did not happen on this page: loading, and other tabs. */
export const outsideChanges = ref(0)

/** A note that is being written. */
export interface Draft {
  text: string
  /** The saved note when writing began, to notice that another tab has changed it. */
  base: string
}
const keptNotes = keepDrafts<Draft>('ayah:drafts', /^\d+:\d+$/, ['text', 'base'])
export const { drafts } = keptNotes
const isUnsaved = ({ text, base }: Draft) => text.trim() !== base
export const unsavedDrafts = computed(() => [...drafts].filter(([, draft]) => isUnsaved(draft)).map(([key]) => key))

/** A journal entry that is being written, by its ID. */
export interface JournalDraft {
  day: string
  text: string
  /** When the entry was last saved before writing began. Empty for a new one. */
  base: string
}
const keptJournal = keepDrafts<JournalDraft>('ayah:journal-drafts', /^[\da-f-]{36}$/, ['day', 'text', 'base'])
export const journalDrafts = keptJournal.drafts
/**
 * What another tab saved while an entry was being written here, once the reader has been told. By the
 * ID of the entry, and not in its form, because the form moves when the entry is deleted or gets another day.
 */
export const journalConflicts = shallowReactive(new Map<string, { entry: JournalEntry | undefined }>())
export const unsavedJournalDrafts = computed(() =>
  [...journalDrafts].filter(([id, draft]) => isUnsavedInJournal(id, draft)),
)
function isUnsavedInJournal(id: string, { day, text }: JournalDraft) {
  const saved = journal.get(id)
  return saved ? text.trim() !== saved.text || day !== saved.day : text.trim() !== ''
}

window.addEventListener('beforeunload', (event) => {
  if (unsavedDrafts.value.length + unsavedJournalDrafts.value.length > 0) event.preventDefault()
})

const NO_COPY: Copy = { exportedAt: null, entries: {} }

function readCopy(): Copy {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(COPY_KEY) ?? 'null')
    const { exportedAt, entries } = saved as Copy
    if ((exportedAt === null || typeof exportedAt === 'string') && typeof entries === 'object' && entries) return { exportedAt, entries }
  } catch {
    // Nothing was saved, or it cannot be read. Then the reader is reminded once more, which is safe.
  }
  return NO_COPY
}
/** What the reader has told Ayah to have in a file. Only the reminder depends on it. */
export const copy = shallowRef(readCopy())
function setCopy(value: Copy) {
  copy.value = value
  try {
    localStorage.setItem(COPY_KEY, JSON.stringify(value))
  } catch {
    // Until the page closes, it is still in memory.
  }
}

const notCopied = computed(() => [...entries.values()].filter((entry) => !isCopied(entry, copy.value)))
const journalNotCopied = computed(() => [...journal.values()].filter((entry) => !isCopied(entry, copy.value)))
export const notCopiedCount = computed(() => notCopied.value.length)
export const isPlanNotCopied = computed(() => !!plan.value && !isCopied(plan.value, copy.value))
export const passagesNotCopiedCount = computed(() => passages.value.filter((passage) => !isCopied(passage, copy.value)).length)
export const journalNotCopiedCount = computed(() => journalNotCopied.value.length)
/** Whether something has been without a copy for a week. Checked when a page opens. */
export const isExportDue = () =>
  [
    ...notCopied.value.flatMap(({ bookmarkedAt, noteUpdatedAt, collectionsUpdatedAt }) => [bookmarkedAt, noteUpdatedAt, collectionsUpdatedAt]),
    ...journalNotCopied.value.map(({ updatedAt }) => updatedAt),
    // Also if the date is in the future, because the clock was wrong then or is wrong now.
  ].some((time) => time && Math.abs(Date.now() - Date.parse(time)) > WEEK)

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('ayah-notebook') : null

function show(changed: Notebook) {
  for (const entry of changed.journal) {
    if (entry.text === '') journal.delete(entry.id)
    else journal.set(entry.id, entry)
  }
  for (const entry of changed.entries) {
    if (isEmpty(entry)) entries.delete(keyOf(entry))
    else entries.set(keyOf(entry), entry)
  }
}

export async function loadNotebook() {
  try {
    const saved = await readAll()
    outsideChanges.value++
    entries.clear()
    journal.clear()
    show(saved)
    notebookStatus.value = 'ready'
  } catch {
    if (notebookStatus.value === 'loading') notebookStatus.value = 'unavailable'
  }
}

/** Reads the notebook, and follows changes in other tabs. */
export function startNotebook() {
  if (channel) {
    channel.onmessage = () => {
      copy.value = readCopy()
      loadNotebook()
    }
  }
  loadNotebook().then(recoverDrafts)
}

/** Brings back what was being written when the browser was closed. */
async function recoverDrafts() {
  // The reader keeps the ayah in place when a form appears above it.
  const before = () => outsideChanges.value++
  const isLost = (key: string, draft: Draft) => isUnsaved(draft) && draft.text.trim() !== (entries.get(key)?.note ?? '')
  // Storage can be blocked. Then there is nothing to bring back.
  await keptNotes.recover(isLost, before).catch(() => {})
  await keptJournal.recover(isUnsavedInJournal, before).catch(() => {})
}

/** Whether the browser promised not to delete the notebook on its own. Null if it does not say. */
export const storageIsPersistent = ref<boolean | null>(null)
export async function checkStorage() {
  storageIsPersistent.value = (await navigator.storage?.persisted?.().catch(() => null)) ?? null
}

async function save(changes: Changes) {
  const changed = await changeNotebook(changes)
  show(changed)
  // The first load may have failed, for example because the storage was busy.
  if (notebookStatus.value !== 'ready') await loadNotebook()
  channel?.postMessage(null)
  // Some browsers ask the reader, so only once there is something to protect.
  if (entries.size + journal.size > 0) navigator.storage?.persist?.().then(checkStorage, () => {})
}

const emptyEntry = ({ surah, ayah }: AyahRef) => complete({ surah, ayah, bookmarkedAt: null, note: '', noteUpdatedAt: null })

const saveEntry = (at: AyahRef, change: (saved: Entry) => Entry) =>
  save({ entries: [{ ref: at, change: (saved = emptyEntry(at)) => change(saved) }] })

export const setBookmark = (at: AyahRef, bookmarked: boolean) =>
  saveEntry(at, (saved) => ({
    ...saved,
    bookmarkedAt: bookmarked ? (saved.bookmarkedAt ?? new Date().toISOString()) : null,
  }))

/** The note was changed in another tab while it was being written here. */
export class NoteChangedError extends Error {
  readonly current: string
  constructor(current: string) {
    super('The note has changed')
    this.current = current
  }
}

/** Saves a note, or deletes it if the text is empty. */
export const setNote = (at: AyahRef, text: string, base: string) =>
  saveEntry(at, (saved) => {
    const note = text.trim()
    if (saved.note !== base && saved.note !== note) throw new NoteChangedError(saved.note)
    if (saved.note === note) return saved
    return { ...saved, note, noteUpdatedAt: note === '' ? null : new Date().toISOString() }
  })

/** A journal entry was changed in another tab while it was being written here. */
export class JournalChangedError extends Error {
  /** Undefined if it was deleted. */
  readonly current: JournalEntry | undefined
  constructor(current: JournalEntry | undefined) {
    super('The journal entry has changed')
    this.current = current
  }
}

/** Saves a journal entry, or deletes it if the text is empty. */
export const setJournalEntry = (id: string, { day, text, base }: JournalDraft) =>
  save({
    journal: [
      {
        id,
        change: (saved) => {
          const trimmed = text.trim()
          if (saved?.text === trimmed && saved.day === day) return saved
          if ((saved?.updatedAt ?? '') !== base && !(trimmed === '' && !saved)) throw new JournalChangedError(saved)
          const now = new Date().toISOString()
          return { id, day, text: trimmed, createdAt: saved?.createdAt ?? now, updatedAt: now }
        },
      },
    ],
  })

export const collections = computed(() => listCollections(entries.values()))
/** The collection with this name, also if it is written with other capital letters. */
export const findCollection = (name: string) => collections.value.find((known) => nameKey(known.name) === nameKey(name))

export const setCollection = (at: AyahRef, name: string, included: boolean) =>
  saveEntry(at, (saved) => withCollection(saved, findCollection(name)?.name ?? name, included, new Date()))

const isInside = (name: string) => (entry: Entry) => entry.collections.some((other) => nameKey(other) === nameKey(name))
/** The ayahs of a collection, and nothing else about them. */
export const ayahsIn = (name: string): AyahRef[] => [...entries.values()].filter(isInside(name)).map(({ surah, ayah }) => ({ surah, ayah }))

/** Puts several ayahs into a collection, all or none, and returns its name as it is written there. */
export async function addToCollection(ayahs: AyahRef[], name: string) {
  const known = findCollection(name)?.name ?? name
  const now = new Date()
  await save({ entries: ayahs.map((at) => ({ ref: at, change: (saved = emptyEntry(at)) => withCollection(saved, known, true, now) })) })
  return known
}

/** Changes every ayah of a collection, all or none. */
function changeCollection(name: string, change: (entry: Entry) => Entry) {
  const inside = [...entries.values()].filter(isInside(name))
  return save({ entries: inside.map((at) => ({ ref: at, change: (saved = emptyEntry(at)) => change(saved) })) })
}
export const renameCollection = (from: string, to: string) =>
  changeCollection(from, (entry) => withRenamed(entry, from, to, new Date()))
export const deleteCollection = (name: string) =>
  changeCollection(name, (entry) => withCollection(entry, name, false, new Date()))

/** Adds the content of a file, all or none. */
export async function importNotebook(file: Notebook & Progress & { exportedAt: string }, choice: NoteChoice, planChoice: PlanChoice) {
  const now = new Date()
  const { exportedAt } = file
  // A collection has one spelling: the one on this device, or else the first in the file.
  const known = listCollections([...entries.values(), ...file.entries])
  const spelling = (name: string) => known.find((other) => nameKey(other.name) === nameKey(name))!.name
  const imported = file.entries.map((entry) => ({ ...entry, collections: entry.collections.map(spelling) }))
  const before: Progress = { plan: readPlan(), passages: readPassages() }
  const wasEmpty = entries.size + journal.size + before.passages.length === 0 && !before.plan
  const inFile = copyOf({ ...file, entries: imported }, wasEmpty ? exportedAt : copy.value.exportedAt)
  const merged: Progress = {
    plan: mergePlan(before.plan, file.plan, planChoice),
    passages: mergePassages(before.passages, file.passages),
  }
  // These are not in the database. They are saved first, because they can be put back if anything fails.
  const putBack = () => {
    if (merged.plan !== before.plan) replacePlan(before.plan)
    if (merged.passages !== before.passages) savePassages(before.passages)
  }
  const isSaved =
    (merged.plan === before.plan || replacePlan(merged.plan)) && (merged.passages === before.passages || savePassages(merged.passages))
  if (!isSaved) {
    putBack()
    throw new Error('The storage is full or blocked')
  }
  try {
    await save({
      entries: imported.map((theirs) => ({ ref: theirs, change: (mine) => mergeEntry(mine, theirs, choice, now) })),
      journal: file.journal.map((theirs) => ({ id: theirs.id, change: (mine) => mergeJournal(mine, theirs, choice, now) })),
    })
  } catch (error) {
    putBack()
    throw error
  }
  // The reader has this file, so it is a copy of the entries that are now the same as in it.
  const same = {
    entries: [...entries.values()].filter((entry) => isCopied(entry, inFile)),
    journal: [...journal.values()].filter((entry) => isCopied(entry, inFile)),
    plan: merged.plan && isCopied(merged.plan, inFile) ? merged.plan : null,
    passages: merged.passages.filter((passage) => isCopied(passage, inFile)),
  }
  setCopy({ ...inFile, entries: { ...copy.value.entries, ...copyOf(same, null).entries } })
}

/**
 * Offers the notebook as a file, and returns its name and what is in it. The browser does not tell
 * whether the reader kept the file, so only confirmCopy() records it.
 */
export async function exportNotebook(withProgress: boolean): Promise<{ name: string; copy: Copy }> {
  // From the storage, not from memory: the file must contain what is really saved.
  const progress = withProgress ? { plan: readPlan(), passages: readPassages() } : NO_PROGRESS
  const saved = { ...(await readAll()), ...progress }
  const now = new Date()
  const name = `ayah-notebook-${now.toISOString().slice(0, 10)}.json`
  offerFile(name, writeNotebook(saved, now), 'application/json')
  const exported = copyOf(saved, now.toISOString())
  return { name, copy: withProgress ? exported : withEarlierProgress(exported, copy.value) }
}

/** Records that the reader has the file. */
export function confirmCopy(exported: Copy) {
  setCopy(exported)
  channel?.postMessage(null)
}

export async function deleteNotebook() {
  await deleteAll()
  entries.clear()
  journal.clear()
  keptNotes.clear()
  keptJournal.clear()
  journalConflicts.clear()
  setCopy(NO_COPY)
  channel?.postMessage(null)
}
