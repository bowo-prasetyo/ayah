import { shallowRef } from 'vue'
import { addPlace, dayOf, parseHistory, type HistoryEntry } from '../services/history.ts'
import type { AyahRef } from '../types/quran.ts'

const KEY = 'ayah:history'
/** Shorter visits are not recorded, such as opening a wrong surah. */
const SHORTEST_VISIT = 10_000

// The saved history is also the switch: there is none until the reader starts one. It is read again
// before every change, so that a tab never continues a history that was deleted in another one.
function read(): HistoryEntry[] | null {
  try {
    return parseHistory(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

/** Newest first. Null if the reader has not started a history. */
export const history = shallowRef(read())

window.addEventListener('storage', ({ key }) => {
  // The key is null when everything is deleted.
  if (key === KEY || key === null) history.value = read()
})

/** Returns whether it was saved. Storage can be blocked or full. */
function save(value: HistoryEntry[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    return false
  }
  history.value = value
  return true
}

export const startHistory = () => save(read() ?? [])

/** Deletes the history, and records nothing until the reader starts a new one. */
export function deleteHistory() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Blocked storage has no history.
  }
  history.value = read()
}

let visit: { place: AyahRef; timer: ReturnType<typeof setTimeout> | undefined } | null = null

function record({ surah, ayah }: AyahRef) {
  const saved = read()
  if (saved) save(addPlace(saved, { surah, ayah }, dayOf(new Date())))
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
    record(visit.place)
  }, SHORTEST_VISIT)
}

/** Records where the reader is, once the visit is long enough. */
export function visitPlace(place: AyahRef) {
  if (visit?.place.surah !== place.surah) {
    endVisit()
    visit = { place, timer: waitForVisit() }
    return
  }
  visit.place = place
  if (visit.timer === undefined) record(place)
}

export function endVisit() {
  clearTimeout(visit?.timer)
  visit = null
}
