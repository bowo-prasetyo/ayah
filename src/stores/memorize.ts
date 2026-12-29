import { shallowRef } from 'vue'
import { dayOf } from '../services/history.ts'
import { dayAfter, isSame, parsePassages, type Passage, type Range } from '../services/memorize.ts'

const KEY = 'ayah:memorize'

// Read again before every change, so that two tabs do not overwrite each other.
export function readPassages(): Passage[] {
  try {
    return parsePassages(localStorage.getItem(KEY))
  } catch {
    return []
  }
}

/** The passages that the reader keeps for revision. */
export const passages = shallowRef(readPassages())

window.addEventListener('storage', ({ key }) => {
  // The key is null when everything is deleted.
  if (key === KEY || key === null) passages.value = readPassages()
})

/** Returns whether it was saved. Storage can be blocked or full. */
export function savePassages(value: Passage[]): boolean {
  try {
    if (value.length > 0) localStorage.setItem(KEY, JSON.stringify(value))
    else localStorage.removeItem(KEY)
  } catch {
    return false
  }
  passages.value = value
  return true
}

/** Keeps a passage, or changes when to revise it again. */
export function keepPassage({ surah, from, to }: Range, pause: number, isRevised: boolean): boolean {
  const today = new Date()
  const saved = readPassages()
  const before = saved.find((other) => isSame(other, { surah, from, to }))
  const revised = isRevised ? dayOf(today) : (before?.revised ?? null)
  const passage = { surah, from, to, revised, next: dayAfter(today, pause), pause }
  return savePassages(before ? saved.map((other) => (other === before ? passage : other)) : [...saved, passage])
}

export const removePassage = (passage: Range) => savePassages(readPassages().filter((other) => !isSame(other, passage)))
