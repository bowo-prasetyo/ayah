import { shallowRef } from 'vue'
import { addPlace, dayOf, parseHistory, type History } from '../services/history.ts'
import type { AyahRef } from '../types/quran.ts'

const KEY = 'ayah:history'
/** Shorter visits are not recorded, such as opening a wrong surah. */
const SHORTEST_VISIT = 10_000

// The saved history is also the switch: there is none until the reader starts one. It is read again
// before every change, so that a tab never continues a history that was deleted in another one.
function read(): History | null {
  try {
    return parseHistory(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

/** Null if the reader has not started a history. */
export const history = shallowRef(read())

window.addEventListener('storage', ({ key }) => {
  // The key is null when everything is deleted.
  if (key !== KEY && key !== null) return
  history.value = read()
  // Not needed to keep an old visit out. It lets a reader who does not scroll be recorded in a new history.
  if (visit && history.value && history.value.id !== visit.history) beginVisit(visit.place, history.value.id)
})

/** Returns whether it was saved. Storage can be blocked or full. */
function save(value: History): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    return false
  }
  history.value = value
  return true
}

export const startHistory = () => save(read() ?? { id: crypto.randomUUID(), entries: [] })

/** Deletes the history, and records nothing until the reader starts a new one. */
export function deleteHistory() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Blocked storage has no history.
  }
  history.value = read()
}

/** A surah that is open. It belongs to the history that was there when it began, or to none (null). */
let visit: { place: AyahRef; history: string | null; timer: ReturnType<typeof setTimeout> | undefined } | null = null

function beginVisit(place: AyahRef, history: string | null) {
  endVisit()
  visit = { place, history, timer: waitForVisit() }
}

function record({ place, history }: NonNullable<typeof visit>) {
  const saved = read()
  if (!saved) return
  if (saved.id !== history) {
    // The reader has started this history since then. Nothing from before belongs in it, so the visit begins again.
    beginVisit(place, saved.id)
    return
  }
  save({ id: saved.id, entries: addPlace(saved.entries, place, dayOf(new Date())) })
}

function waitForVisit() {
  return setTimeout(() => {
    if (!visit) return
    if (document.visibilityState === 'hidden') {
      // For example opened in a background tab, and not seen yet.
      visit.timer = waitForVisit()
      return
    }
    visit.timer = undefined
    record(visit)
  }, SHORTEST_VISIT)
}

/** Records where the reader is, once the visit is long enough. */
export function visitPlace({ surah, ayah }: AyahRef) {
  if (visit?.place.surah !== surah) {
    beginVisit({ surah, ayah }, read()?.id ?? null)
    return
  }
  visit.place = { surah, ayah }
  if (visit.timer === undefined) record(visit)
}

export function endVisit() {
  clearTimeout(visit?.timer)
  visit = null
}
