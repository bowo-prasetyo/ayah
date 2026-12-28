import type { AyahRef, SurahInfo } from '../types/quran.ts'
import { dayOf } from './history.ts'
import type { Divisions } from './parts.ts'

/** How many parts of each kind the Qur'an has. */
export const UNITS = { juz: 30, hizb: 60, page: 604, surah: 114 } as const
export type Unit = keyof typeof UNITS

export interface PlanChoice {
  unit: Unit
  /** How many of them are one portion, which is meant for one day. */
  amount: number
  /** The number of the part where the plan begins. */
  first: number
}

export interface Plan extends PlanChoice {
  /** Tells this plan from one that the reader ended earlier. */
  id: string
  /** For every portion that was marked as read, in order, the day on which it was, as "2026-12-27". */
  days: string[]
  /** The last place inside the next portion. Null if the reader has not opened it. */
  place: AyahRef | null
}

const isPart = (value: unknown, unit: Unit): value is number => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= UNITS[unit]
export const isChoice = ({ unit, amount, first }: { unit?: unknown; amount?: unknown; first?: unknown }): boolean =>
  typeof unit === 'string' && Object.hasOwn(UNITS, unit) && isPart(amount, unit as Unit) && isPart(first, unit as Unit)

export const portionCount = ({ unit, amount, first }: PlanChoice) => Math.ceil((UNITS[unit] - first + 1) / amount)

/** Reads the stored plan. Null if there is none, or if it cannot be understood. */
export function parsePlan(stored: string | null): Plan | null {
  try {
    const { id, unit, amount, first, days, place } = JSON.parse(stored ?? 'null') as Plan
    const plan = { id, unit, amount, first, days, place: null }
    if (typeof id !== 'string' || !isChoice(plan) || !Array.isArray(days) || days.length > portionCount(plan)) return null
    if (!days.every((day) => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day))) return null
    const isPlace = Number.isInteger(place?.surah) && Number.isInteger(place?.ayah)
    return { ...plan, place: isPlace ? { surah: place!.surah, ayah: place!.ayah } : null }
  } catch {
    return null
  }
}

/** The numbers of the first and last part of a portion. Portions are counted from 0. */
function partsOfPortion({ unit, amount, first }: PlanChoice, portion: number): [number, number] {
  const from = first + portion * amount
  return [from, Math.min(from + amount - 1, UNITS[unit])]
}

const singular = { juz: 'Juz', hizb: 'Hizb', page: 'Page', surah: 'Surah' }
const plural = { juz: 'Juz', hizb: 'Hizb', page: 'Pages', surah: 'Surahs' }

/** For example "Juz 5" or "Pages 21–40". */
export function portionName(plan: PlanChoice, portion: number): string {
  const [from, to] = partsOfPortion(plan, portion)
  return from === to ? `${singular[plan.unit]} ${from}` : `${plural[plan.unit]} ${from}–${to}`
}

/** Where the parts of a kind start. Null if this could not be loaded. */
export function startsOf(unit: Unit, surahs: SurahInfo[], pages: AyahRef[] | null, divisions: Divisions | null): AyahRef[] | null {
  if (unit === 'surah') return surahs.map(({ number }) => ({ surah: number, ayah: 1 }))
  if (unit === 'page') return pages
  return (unit === 'juz' ? divisions?.juzs : divisions?.hizbs) ?? null
}

/** The first and last ayah of a portion. */
export function portionRange(plan: PlanChoice, portion: number, starts: AyahRef[], surahs: SurahInfo[]): { from: AyahRef; to: AyahRef } {
  const [first, last] = partsOfPortion(plan, portion)
  const next = starts[last]
  const lastOf = (surah: number) => ({ surah, ayah: surahs[surah - 1]!.ayahCount })
  const to = !next ? lastOf(surahs.length) : next.ayah > 1 ? { surah: next.surah, ayah: next.ayah - 1 } : lastOf(next.surah - 1)
  return { from: starts[first - 1]!, to }
}

const order = ({ surah, ayah }: AyahRef) => surah * 1000 + ayah
export const isInside = ({ from, to }: { from: AyahRef; to: AyahRef }, place: AyahRef) =>
  order(place) >= order(from) && order(place) <= order(to)

/** The last day, if one portion is read every day from now on. A missed day only moves it. */
export function lastDay(plan: PlanChoice, days: string[], today: Date): Date {
  const isReadToday = days.at(-1) === dayOf(today)
  const left = portionCount(plan) - days.length
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + left - (isReadToday ? 0 : 1))
}
