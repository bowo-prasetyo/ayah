import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { divisionsFrom, partOf, partsIn } from '../../src/services/parts.ts'
import type { GeneratedMetadata, MushafDivisions, MushafPages } from '../../src/types/quran.ts'

const read = <T>(name: string) => JSON.parse(readFileSync(`public/data/quran/${name}`, 'utf8')) as T
const { starts } = read<MushafPages>('pages.json')
const { surahs } = read<GeneratedMetadata>('metadata.json')

describe('pages', () => {
  it('gives every ayah its page, and changes the page only where one starts', () => {
    let page = 0
    for (const { number: surah, ayahCount } of surahs) {
      const marks = partsIn(starts, surah)
      for (let ayah = 1; ayah <= ayahCount; ayah++) {
        const start = starts[page]
        if (start?.surah === surah && start.ayah === ayah) {
          page++
          expect(marks.get(ayah)).toBe(page)
        } else {
          expect(marks.has(ayah)).toBe(false)
        }
        expect(partOf(starts, { surah, ayah }), `${surah}:${ayah}`).toBe(page)
      }
    }
    expect(page).toBe(604)
  })
})

describe('juz and hizb', () => {
  const { quarters } = read<MushafDivisions>('divisions.json')
  const { juzs, hizbs } = divisionsFrom(quarters)
  const at = (surah: number, ayah: number) => [juzs, hizbs, quarters].map((starts) => partOf(starts, { surah, ayah }))

  it('has 30 juz of 2 hizb of 4 quarters', () => {
    expect([juzs.length, hizbs.length, quarters.length]).toEqual([30, 60, 240])
  })

  it.each([
    [1, 1, [1, 1, 1]],
    [2, 141, [1, 2, 8]],
    [2, 142, [2, 3, 9]],
    [15, 48, [14, 27, 105]],
    [15, 49, [14, 27, 106]], // Tanzil's table begins this quarter at 15:50
    [78, 1, [30, 59, 233]],
    [114, 6, [30, 60, 240]],
  ])('finds the juz, hizb and quarter of %i:%i', (surah, ayah, expected) => {
    expect(at(surah, ayah)).toEqual(expected)
  })
})
