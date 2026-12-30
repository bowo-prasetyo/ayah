import { describe, expect, it } from 'vitest'
import { ayahsOf, countReferences, describeReference, filterThemes, findTheme, onlyLink, sectionsOf, shownAyahs } from '../../src/services/themes.ts'
import type { Theme } from '../../src/types/themes.ts'

const ref = (surah: number, from: number, to = from) => ({ surah, from, to })
const theme: Theme = {
  id: 'creation',
  heading: 'Creation',
  references: [ref(7, 54), { ...ref(2, 30), open: true }],
  entries: [
    { heading: 'of man', references: [ref(2, 29, 31)], entries: [{ heading: 'and Jinn', references: [ref(51, 56)] }] },
    { heading: 'of beasts', references: [ref(16, 5)] },
  ],
}
const iblis: Theme = { id: 'iblis', heading: 'Iblîs', references: [ref(2, 34)] }
const zakah: Theme = { id: 'zakah-az', heading: 'Zakâh (Az)', references: [], see: [{ text: 'Legislation', part: 'legislation', id: 'zakah-az' }] }

describe('themes', () => {
  it('finds a theme by its address', () => {
    const index = { notice: '', parts: [{ id: 'general', title: 'General Index', themes: [theme, iblis] }] }
    expect(findTheme(index, 'general', 'iblis')).toBe(iblis)
    expect(findTheme(index, 'legislation', 'iblis')).toBeUndefined()
    expect(findTheme(index, 'general', 'x')).toBeUndefined()
  })

  it('knows headings that only refer to another one', () => {
    expect(onlyLink(zakah)!.id).toBe('zakah-az')
    expect(onlyLink({ ...theme, see: zakah.see })).toBeUndefined()
  })

  it('filters without accents, and in what stands below a heading', () => {
    const names = (query: string) => filterThemes([theme, iblis, zakah], query).map(({ id }) => id)
    expect(names('')).toHaveLength(3)
    expect(names('iblis')).toEqual(['iblis'])
    expect(names(' ZAKAH ')).toEqual(['zakah-az'])
    expect(names('jinn')).toEqual(['creation'])
    expect(names('man creation')).toEqual(['creation'])
    expect(names('patience')).toEqual([])
  })

  it('shows as many references as asked, with the headings they stand below', () => {
    expect(countReferences(theme)).toBe(5)
    const shown = (limit: number) => sectionsOf(theme, limit).map(({ heading, level, references }) => [heading, level, references.length])
    expect(shown(1)).toEqual([['Creation', 0, 1]])
    expect(shown(2)).toEqual([['Creation', 0, 2]])
    expect(shown(3)).toEqual([['Creation', 0, 2], ['of man', 1, 1]])
    expect(shown(9)).toEqual([['Creation', 0, 2], ['of man', 1, 1], ['and Jinn', 2, 1], ['of beasts', 1, 1]])
  })

  it('shows the beginning of long passages', () => {
    expect(shownAyahs(ref(9, 1, 5))).toHaveLength(5)
    expect(shownAyahs(ref(9, 1, 6)).map(({ ayah }) => ayah)).toEqual([1, 2, 3])
  })

  it('lists every ayah once, in the order of the Qur’an', () => {
    expect(ayahsOf(theme).map(({ surah, ayah }) => `${surah}:${ayah}`)).toEqual(['2:29', '2:30', '2:31', '7:54', '16:5', '51:56'])
  })

  it('describes references', () => {
    expect(describeReference(ref(2, 30))).toBe('2:30')
    expect(describeReference({ ...ref(2, 30), open: true })).toBe('2:30 and following')
    expect(describeReference(ref(7, 103, 140))).toBe('7:103–140')
  })
})
