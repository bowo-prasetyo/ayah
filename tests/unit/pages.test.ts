import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { pageOf, pagesIn } from '../../src/services/pages.ts'
import type { GeneratedMetadata, MushafPages } from '../../src/types/quran.ts'

const read = <T>(name: string) => JSON.parse(readFileSync(`public/data/quran/${name}`, 'utf8')) as T
const { starts } = read<MushafPages>('pages.json')
const { surahs } = read<GeneratedMetadata>('metadata.json')

describe('pages', () => {
  it('gives every ayah its page, and changes the page only where one starts', () => {
    let page = 0
    for (const { number: surah, ayahCount } of surahs) {
      const marks = pagesIn(starts, surah)
      for (let ayah = 1; ayah <= ayahCount; ayah++) {
        const start = starts[page]
        if (start?.surah === surah && start.ayah === ayah) {
          page++
          expect(marks.get(ayah)).toBe(page)
        } else {
          expect(marks.has(ayah)).toBe(false)
        }
        expect(pageOf(starts, { surah, ayah }), `${surah}:${ayah}`).toBe(page)
      }
    }
    expect(page).toBe(604)
  })
})
