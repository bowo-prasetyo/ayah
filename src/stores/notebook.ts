import { computed, reactive, ref, shallowReactive, watch } from 'vue'
import { changeEntries, deleteAll, readAll } from '../services/notebook-db.ts'
import { keyOf, mergeEntry, writeNotebook, type Entry, type NoteChoice } from '../services/notebook.ts'
import type { AyahRef } from '../types/quran.ts'

const LAST_EXPORT_KEY = 'ayah:last-export'
const DRAFTS_KEY = 'ayah:drafts'
const WEEK = 7 * 24 * 3_600_000

/** Everything in the notebook, by "surah:ayah". Only the functions below change it. */
export const entries = shallowReactive(new Map<string, Entry>())
export const notebookStatus = ref<'loading' | 'ready' | 'unavailable'>('loading')
/** Counts changes that did not happen on this page: loading, and other tabs. */
export const outsideChanges = ref(0)

/** Notes that are being written. Kept until they are saved or cancelled, also while other pages are open. */
export interface Draft {
  text: string
  /** The saved note when writing began, to notice that another tab has changed it. */
  base: string
}

function readDrafts(): [string, Draft][] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(DRAFTS_KEY) ?? '[]')
    return (saved as [string, Draft][]).filter(
      ([key, draft]) => /^\d+:\d+$/.test(key) && typeof draft.text === 'string' && typeof draft.base === 'string',
    )
  } catch {
    return []
  }
}
export const drafts = reactive(new Map<string, Draft>(readDrafts()))
const isUnsaved = ({ text, base }: Draft) => text.trim() !== base
export const unsavedDrafts = computed(() => [...drafts].filter(([, draft]) => isUnsaved(draft)).map(([key]) => key))

// Phones often close a page in the background, and load it again later.
watch(drafts, () => {
  try {
    sessionStorage.setItem(DRAFTS_KEY, JSON.stringify([...drafts]))
  } catch {
    // Storage can be blocked. The draft is still in memory.
  }
})
window.addEventListener('beforeunload', (event) => {
  if (unsavedDrafts.value.length > 0) event.preventDefault()
})

function readLastExport() {
  try {
    return localStorage.getItem(LAST_EXPORT_KEY)
  } catch {
    return null
  }
}
export const lastExport = ref(readLastExport())
function setLastExport(time: string | null) {
  lastExport.value = time
  try {
    if (time === null) localStorage.removeItem(LAST_EXPORT_KEY)
    else localStorage.setItem(LAST_EXPORT_KEY, time)
  } catch {
    // Only the reminder depends on it.
  }
}

const changedAt = ({ bookmarkedAt, noteUpdatedAt }: Entry) => [bookmarkedAt ?? '', noteUpdatedAt ?? ''].sort()[1]!
/** Entries that are newer than the last export. */
const notExported = computed(() => [...entries.values()].filter((entry) => changedAt(entry) > (lastExport.value ?? '')))
export const notExportedCount = computed(() => notExported.value.length)
/** Whether something has been without a copy for a week. Checked when a page opens. */
export const isExportDue = () => notExported.value.some((entry) => Date.now() - Date.parse(changedAt(entry)) > WEEK)

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('ayah-notebook') : null

function show(changed: Entry[]) {
  for (const entry of changed) {
    if (entry.bookmarkedAt === null && entry.note === '') entries.delete(keyOf(entry))
    else entries.set(keyOf(entry), entry)
  }
}

export async function loadNotebook() {
  try {
    const saved = await readAll()
    outsideChanges.value++
    entries.clear()
    show(saved)
    notebookStatus.value = 'ready'
  } catch {
    if (notebookStatus.value === 'loading') notebookStatus.value = 'unavailable'
  }
}

/** Reads the notebook, and follows changes in other tabs. */
export function startNotebook() {
  if (channel) channel.onmessage = loadNotebook
  loadNotebook()
}

/** Whether the browser promised not to delete the notebook on its own. Null if it does not say. */
export const storageIsPersistent = ref<boolean | null>(null)
export async function checkStorage() {
  storageIsPersistent.value = (await navigator.storage?.persisted?.().catch(() => null)) ?? null
}

async function save(changes: Parameters<typeof changeEntries>[0]) {
  const changed = await changeEntries(changes)
  show(changed)
  // The first load may have failed, for example because the storage was busy.
  if (notebookStatus.value !== 'ready') await loadNotebook()
  channel?.postMessage(null)
  // Some browsers ask the reader, so only once there is something to protect.
  if (entries.size > 0) navigator.storage?.persist?.().then(checkStorage, () => {})
}

const emptyEntry = ({ surah, ayah }: AyahRef): Entry => ({ surah, ayah, bookmarkedAt: null, note: '', noteUpdatedAt: null })

export const setBookmark = (at: AyahRef, bookmarked: boolean) =>
  save([
    {
      ref: at,
      change: (saved = emptyEntry(at)) => ({
        ...saved,
        bookmarkedAt: bookmarked ? (saved.bookmarkedAt ?? new Date().toISOString()) : null,
      }),
    },
  ])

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
  save([
    {
      ref: at,
      change: (saved = emptyEntry(at)) => {
        const note = text.trim()
        if (saved.note !== base && saved.note !== note) throw new NoteChangedError(saved.note)
        if (saved.note === note) return saved
        return { ...saved, note, noteUpdatedAt: note === '' ? null : new Date().toISOString() }
      },
    },
  ])

/** Adds the entries of a file, all or none. */
export async function importEntries({ exportedAt, entries: imported }: { exportedAt: string; entries: Entry[] }, choice: NoteChoice) {
  const now = new Date()
  const wasEmpty = entries.size === 0
  await save(imported.map((theirs) => ({ ref: theirs, change: (mine) => mergeEntry(mine, theirs, choice, now) })))
  // The file is a copy of everything, so there is nothing to remind the reader of.
  if (wasEmpty) setLastExport(exportedAt < now.toISOString() ? exportedAt : now.toISOString())
}

/** Offers the notebook as a file. The browser does not tell whether the reader kept it. */
export async function exportNotebook() {
  // From the storage, not from memory: the file must contain what is really saved.
  const saved = await readAll()
  const now = new Date()
  const url = URL.createObjectURL(new Blob([writeNotebook(saved, now)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `ayah-notebook-${now.toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  setLastExport(now.toISOString())
}

export async function deleteNotebook() {
  await deleteAll()
  entries.clear()
  drafts.clear()
  setLastExport(null)
  channel?.postMessage(null)
}
