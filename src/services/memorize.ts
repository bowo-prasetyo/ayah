import { dayOf } from './history.ts'

/** Some ayahs of one surah that the reader wants to know by heart. */
export interface Passage {
  surah: number
  from: number
  to: number
  /** The day on which the reader last revised it, as "2026-12-28". Null if not yet. */
  revised: string | null
  /** The day from which it can be revised again. Null if the reader wants no date. */
  next: string | null
  /** The number of days that the reader chose last. 0 for no date. */
  pause: number
}
export type Range = Pick<Passage, 'surah' | 'from' | 'to'>

/** In how many days to revise again. The reader chooses every time; Ayah follows no method of its own. */
export const PAUSES = { 1: 'tomorrow', 3: 'in 3 days', 7: 'in a week', 14: 'in 2 weeks', 30: 'in 30 days', 0: 'without a date' } as const
export const FIRST_PAUSE = 1

export const isSame = (a: Range, b: Range) => a.surah === b.surah && a.from === b.from && a.to === b.to

const isDay = (value: unknown) => value === null || (typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value))

/** Reads the stored passages. What cannot be understood is left out. */
export function parsePassages(stored: string | null): Passage[] {
  let value: unknown
  try {
    value = JSON.parse(stored ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(value)) return []
  const found: Passage[] = []
  for (const item of value) {
    const { surah, from, to, revised, next, pause } = (item ?? {}) as Passage
    const passage = { surah, from, to, revised, next, pause: pause in PAUSES ? pause : FIRST_PAUSE }
    const isRange = [surah, from, to].every(Number.isInteger) && surah >= 1 && surah <= 114 && from >= 1 && to >= from
    if (isRange && isDay(revised) && isDay(next) && !found.some((other) => isSame(other, passage))) found.push(passage)
  }
  return found
}

export function dayAfter(today: Date, days: number): string | null {
  return days === 0 ? null : dayOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days))
}

export const isReady = ({ next }: Passage, today: Date) => next !== null && next <= dayOf(today)

/** The next one to revise first. Those without a date are last. In the order of the Qur'an on the same day. */
export const byNext = (a: Passage, b: Passage) =>
  (a.next ?? '9999-99').localeCompare(b.next ?? '9999-99') || a.surah - b.surah || a.from - b.from || a.to - b.to

/** Which words of an ayah are hidden, from 0. */
export const HIDING = {
  none: { name: 'Nothing', hides: () => false },
  third: { name: 'Every third word', hides: (word: number) => word % 3 === 2 },
  second: { name: 'Every second word', hides: (word: number) => word % 2 === 1 },
  rest: { name: 'All but the first word of each ayah', hides: (word: number) => word > 0 },
  all: { name: 'All words', hides: () => true },
} as const
export type Hiding = keyof typeof HIDING

export const hiddenWords = (hiding: Hiding, count: number): ReadonlySet<number> =>
  new Set(Array.from({ length: count }, (_, word) => word).filter(HIDING[hiding].hides))
