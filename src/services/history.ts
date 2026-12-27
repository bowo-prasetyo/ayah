import type { AyahRef } from '../types/quran.ts'

/** The last place in a surah on one day. */
export interface HistoryEntry extends AyahRef {
  /** "2026-12-27", in the time zone of the device. */
  day: string
}

export interface History {
  /** Tells this history from one that the reader deleted earlier. Empty for a history from the first version. */
  id: string
  /** Newest first. */
  entries: HistoryEntry[]
}

/** How many days with reading are kept. */
export const DAYS_KEPT = 90

export const dayOf = (time: Date) =>
  [
    String(time.getFullYear()).padStart(4, '0'),
    String(time.getMonth() + 1).padStart(2, '0'),
    String(time.getDate()).padStart(2, '0'),
  ].join('-')

const isEntry = (value: unknown): value is HistoryEntry => {
  const { day, surah, ayah } = (value ?? {}) as Partial<HistoryEntry>
  return typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) && Number.isInteger(surah) && Number.isInteger(ayah)
}

/** Reads the stored history. Null if the reader has not started one. */
export function parseHistory(stored: string | null): History | null {
  if (stored === null) return null
  let value: unknown
  try {
    value = JSON.parse(stored)
  } catch {
    // Damaged. The reader did start a history, so it stays on.
  }
  // The first version stored only the entries.
  const { id, entries } = (Array.isArray(value) ? { entries: value } : (value ?? {})) as Partial<History>
  return {
    id: typeof id === 'string' ? id : '',
    entries: Array.isArray(entries) ? entries.filter(isEntry).map(({ day, surah, ayah }) => ({ day, surah, ayah })) : [],
  }
}

/** Puts a place first. It replaces the earlier place in the same surah on the same day. */
export function addPlace(entries: HistoryEntry[], { surah, ayah }: AyahRef, day: string): HistoryEntry[] {
  const others = entries.filter((entry) => entry.day !== day || entry.surah !== surah)
  const days = [...new Set([day, ...others.map((entry) => entry.day)])].slice(0, DAYS_KEPT)
  return [{ day, surah, ayah }, ...others].filter((entry) => days.includes(entry.day))
}

/** The days in the history, newest first, with their entries. */
export function byDay(history: HistoryEntry[]): { day: string; entries: HistoryEntry[] }[] {
  const days = [...new Set(history.map(({ day }) => day))]
  return days.map((day) => ({ day, entries: history.filter((entry) => entry.day === day) }))
}
