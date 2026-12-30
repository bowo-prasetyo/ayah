import type { AyahRef } from '../types/quran.ts'
import type { Theme, ThemeEntry, ThemeIndex, ThemeLink, ThemeReference } from '../types/themes.ts'

/** Longer passages are not shown in full, but continue in the reader. */
const LONG = 5
const SHOWN_OF_LONG = 3

export const findTheme = ({ parts }: ThemeIndex, part: string, id: string): Theme | undefined =>
  parts.find((other) => other.id === part)?.themes.find((theme) => theme.id === id)

/** The other heading, if the book has nothing else here. Such a heading has no page of its own. */
export const onlyLink = ({ references, entries, see }: ThemeEntry): ThemeLink | undefined =>
  references.length === 0 && !entries ? see?.[0] : undefined

const withBelow = (entry: ThemeEntry): ThemeEntry[] => [entry, ...(entry.entries ?? []).flatMap(withBelow)]
export const countReferences = (theme: ThemeEntry) => withBelow(theme).reduce((sum, { references }) => sum + references.length, 0)

/** For comparing what a reader types: without accents, dots and the signs for hamza and ayn. */
const fold = (text: string) => text.normalize('NFD').replace(/[\p{M}‘’'`]/gu, '').toLowerCase().replace(/[-\s]+/g, ' ').trim()

/** The headings with all words of the query, in the heading or in what stands below it. */
export function filterThemes<T extends ThemeEntry>(themes: T[], query: string): T[] {
  const words = fold(query).split(' ')
  return themes.filter((theme) => {
    const text = fold(withBelow(theme).map(({ heading }) => heading).join(' '))
    return words.every((word) => text.includes(word))
  })
}

export interface ThemeSection extends ThemeEntry {
  /** 0 for the main heading. */
  level: number
}

/** The heading and everything below it, in the order of the book, with at most `limit` references. */
export function sectionsOf(theme: ThemeEntry, limit: number): ThemeSection[] {
  let left = limit
  const read = (entry: ThemeEntry, level: number): ThemeSection[] => {
    // The next heading appears together with its first reference.
    if (left === 0) return []
    const references = entry.references.slice(0, left)
    left -= references.length
    return [{ ...entry, level, references }, ...(entry.entries ?? []).flatMap((below) => read(below, level + 1))]
  }
  return read(theme, 0)
}

const ayahsFrom = ({ surah, from }: ThemeReference, count: number): AyahRef[] =>
  Array.from({ length: count }, (_, index) => ({ surah, ayah: from + index }))

const lengthOf = ({ from, to }: ThemeReference) => to - from + 1
/** The ayahs of a reference that a page shows. */
export const shownAyahs = (reference: ThemeReference) =>
  ayahsFrom(reference, lengthOf(reference) > LONG ? SHOWN_OF_LONG : lengthOf(reference))

/** Every ayah once, in the order of the Qur'an. After "and following" the book names only the first one. */
export function ayahsOf(theme: ThemeEntry): AyahRef[] {
  const all = withBelow(theme).flatMap(({ references }) => references.flatMap((reference) => ayahsFrom(reference, lengthOf(reference))))
  return [...new Map(all.map((ayah) => [`${ayah.surah}:${ayah.ayah}`, ayah])).values()].sort((a, b) => a.surah - b.surah || a.ayah - b.ayah)
}

/** For example "2:30 and following", or "7:103–140". */
export function describeReference({ surah, from, to, open }: ThemeReference): string {
  return `${surah}:${from}${to > from ? `–${to}` : ''}${open ? ' and following' : ''}`
}
