import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { arabicNumber, filterSurahs, splitBasmalah } from '../../src/services/surah-text.ts'
import type { GeneratedMetadata } from '../../src/types/quran.ts'

const metadata = join(import.meta.dirname, '../../public/data/quran/metadata.json')
const { surahs } = JSON.parse(readFileSync(metadata, 'utf8')) as GeneratedMetadata

describe('splitBasmalah', () => {
  it('divides ayah 1 without changing the text', () => {
    const result = splitBasmalah({ basmalahLength: 3, ayahs: ['abc def', 'ghi'] })
    expect(result).toEqual({ basmalah: 'abc', ayahs: ['def', 'ghi'] })
  })

  it('leaves a surah without a separate basmalah as it is', () => {
    expect(splitBasmalah({ basmalahLength: 0, ayahs: ['abc def'] })).toEqual({ basmalah: null, ayahs: ['abc def'] })
  })
})

it('writes ayah numbers in Arabic-Indic digits', () => {
  expect(arabicNumber(1234567890)).toBe('\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669\u0660')
})

describe('filterSurahs', () => {
  const find = (query: string) => filterSurahs(surahs, query).map((surah) => surah.number)

  it('returns every surah for an empty query', () => {
    expect(find('  ')).toHaveLength(114)
  })

  it.each([
    ['2', [2]],
    ['115', []],
    ['al baqara', [2]],
    ['THE COW', [2]],
    ['البقرة', [2]],
    ['no such surah', []],
  ])('finds %j', (query, expected) => {
    expect(find(query)).toEqual(expected)
  })
})
