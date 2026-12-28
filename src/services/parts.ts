import type { AyahRef } from '../types/quran.ts'

/*
 * Pages, juz, hizb and their quarters are all lists of places where a part of the Qur'an starts.
 * The number of a part is its position in the list, plus one.
 */

const isAfter = (a: AyahRef, b: AyahRef) => (a.surah === b.surah ? a.ayah > b.ayah : a.surah > b.surah)

/** The number of the part that an ayah is in. */
export function partOf(starts: AyahRef[], place: AyahRef): number {
  const next = starts.findIndex((start) => isAfter(start, place))
  return next < 0 ? starts.length : next
}

/** The parts that begin in a surah, by the number of their first ayah. */
export const partsIn = (starts: AyahRef[], surah: number): Map<number, number> =>
  new Map(starts.flatMap((start, index) => (start.surah === surah ? [[start.ayah, index + 1] as const] : [])))

/** The address of the first ayah of a part. A part that begins with a new surah opens at its title, not below it. */
export const startOf = ({ surah, ayah }: AyahRef) => ({
  name: 'reader',
  params: { surah, ayah: ayah === 1 ? undefined : ayah },
})

export interface Divisions {
  juzs: AyahRef[]
  hizbs: AyahRef[]
  quarters: AyahRef[]
}

/** A hizb has 4 quarters, and a juz has 2 hizb. */
export const divisionsFrom = (quarters: AyahRef[]): Divisions => ({
  juzs: quarters.filter((_, index) => index % 8 === 0),
  hizbs: quarters.filter((_, index) => index % 4 === 0),
  quarters,
})
