import type { AyahRef } from '../types/quran.ts'

const isAfter = (a: AyahRef, b: AyahRef) => (a.surah === b.surah ? a.ayah > b.ayah : a.surah > b.surah)

/** The number of the page that an ayah is on. */
export function pageOf(starts: AyahRef[], place: AyahRef): number {
  const next = starts.findIndex((start) => isAfter(start, place))
  return next < 0 ? starts.length : next
}

/** The pages that begin in a surah, by the number of their first ayah. */
export const pagesIn = (starts: AyahRef[], surah: number): Map<number, number> =>
  new Map(starts.flatMap((start, index) => (start.surah === surah ? [[start.ayah, index + 1] as const] : [])))
