import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { arabicNumber, filterSurahs, textRuns, splitBasmalah } from '../../src/services/surah-text.ts'
import type { GeneratedMetadata, SurahFile } from '../../src/types/quran.ts'

const metadata = join(import.meta.dirname, '../../public/data/quran/metadata.json')
const { surahs } = JSON.parse(readFileSync(metadata, 'utf8')) as GeneratedMetadata

describe('textRuns', () => {
  const YATTABI = '\u064A\u064E\u062A\u0651\u064E\u0628\u0650\u0639\u064F' // a kasra beside the tail of a final ayn
  const RABBI = '\u0631\u064E\u0628\u0651\u0650' // a kasra with a shadda
  const FUZZIA = '\u0641\u064F\u0632\u0651\u0650\u0639\u064E' // both
  const MANI = '\u0645\u064E\u0627\u0646\u0650\u0639\u0650\u0649' // the ayn is not at the end

  it('finds the words whose kasra stands beside a tail', () => {
    expect(textRuns(`${RABBI} ${YATTABI} ${FUZZIA} ${MANI}`)).toEqual([
      { text: `${RABBI} `, besideTail: false, together: false },
      { text: YATTABI, besideTail: true, together: false },
      { text: ` ${FUZZIA} ${MANI}`, besideTail: false, together: false },
    ])
  })

  it('keeps the signs after a word together with it', () => {
    const PAUSE = '\u06D6'
    const SAJDAH = '\u06E9'
    const QUARTER = '\u06DE' // begins an ayah, so it is not after a word
    expect(textRuns(`${QUARTER} ${RABBI} ${PAUSE} ${MANI} ${YATTABI} ${PAUSE} ${RABBI} ${PAUSE} ${SAJDAH}`)).toEqual([
      { text: `${QUARTER} `, besideTail: false, together: false },
      { text: `${RABBI} ${PAUSE}`, besideTail: false, together: true },
      { text: ` ${MANI} `, besideTail: false, together: false },
      { text: `${YATTABI} ${PAUSE}`, besideTail: true, together: true },
      { text: ' ', besideTail: false, together: false },
      { text: `${RABBI} ${PAUSE} ${SAJDAH}`, besideTail: false, together: true },
    ])
  })

  it('never changes the text, and never splits a word', () => {
    let words = 0
    let signs = 0
    for (let surah = 1; surah <= 114; surah++) {
      const path = join(import.meta.dirname, `../../public/data/quran/surahs/${String(surah).padStart(3, '0')}.json`)
      for (const text of (JSON.parse(readFileSync(path, 'utf8')) as SurahFile).ayahs) {
        const runs = textRuns(text)
        expect(runs.map((run) => run.text).join('')).toBe(text)
        for (const run of runs.filter(({ besideTail, together }) => besideTail || together)) {
          expect(` ${text} `).toContain(` ${run.text} `)
          if (run.besideTail) words++
          if (run.together) signs += run.text.split(' ').length - 1
        }
      }
    }
    expect(words).toBe(245)
    expect(signs).toBe(4379) // all signs of the text that stand after a space
  })
})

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
