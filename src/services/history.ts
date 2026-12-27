import type { AyahRef } from '../types/quran.ts'

/** The last place in a surah on one day. */
export interface HistoryEntry extends AyahRef {
  /** "2026-12-27", in the time zone of the device. */
  day: string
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

/** Reads the stored history, newest first. Null if the reader has not started one. */
export function parseHistory(stored: string | null): HistoryEntry[] | null {
  if (stored === null) return null
  try {
    const value: unknown = JSON.parse(stored)
    return Array.isArray(value) ? value.filter(isEntry).map(({ day, surah, ayah }) => ({ day, surah, ayah })) : []
  } catch {
    return []
  }
}

/** Puts a place first. It replaces the earlier place in the same surah on the same day. */
export function addPlace(history: HistoryEntry[], { surah, ayah }: AyahRef, day: string): HistoryEntry[] {
  const others = history.filter((entry) => entry.day !== day || entry.surah !== surah)
  const days = [...new Set([day, ...others.map((entry) => entry.day)])].slice(0, DAYS_KEPT)
  return [{ day, surah, ayah }, ...others].filter((entry) => days.includes(entry.day))
}

/** The days in the history, newest first, with their entries. */
export function byDay(history: HistoryEntry[]): { day: string; entries: HistoryEntry[] }[] {
  const days = [...new Set(history.map(({ day }) => day))]
  return days.map((day) => ({ day, entries: history.filter((entry) => entry.day === day) }))
}
