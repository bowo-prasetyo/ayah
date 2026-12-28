import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { byNext, dayAfter, hiddenWords, isReady, parsePassages, type Passage } from '../../src/services/memorize.ts'
import { isWord, splitBasmalah, textParts } from '../../src/services/surah-text.ts'
import type { SurahFile } from '../../src/types/quran.ts'

const passage: Passage = { surah: 67, from: 1, to: 5, revised: '2026-12-27', next: '2026-12-30', pause: 3 }

describe('words', () => {
  it('divide every ayah without changing it, and every ayah has a word', () => {
    let count = 0
    for (let surah = 1; surah <= 114; surah++) {
      const file = JSON.parse(readFileSync(`public/data/quran/surahs/${String(surah).padStart(3, '0')}.json`, 'utf8')) as SurahFile
      for (const text of splitBasmalah(file).ayahs) {
        const parts = textParts(text)
        expect(parts.map((part) => part.text).join('')).toBe(text)
        const words = parts.filter(isWord)
        expect(words.length).toBeGreaterThan(0)
        // What is never hidden: spaces, and the signs of a quarter.
        expect(parts.filter((part) => !isWord(part) && part.text !== ' ').every((part) => part.text === '\u06DE')).toBe(true)
        count += words.length
      }
    }
    expect(count).toBe(77_433)
  })

  it('are hidden as chosen', () => {
    const hidden = (hiding: Parameters<typeof hiddenWords>[0]) => [...hiddenWords(hiding, 6)]
    expect(hidden('none')).toEqual([])
    expect(hidden('third')).toEqual([2, 5])
    expect(hidden('second')).toEqual([1, 3, 5])
    expect(hidden('rest')).toEqual([1, 2, 3, 4, 5])
    expect(hidden('all')).toEqual([0, 1, 2, 3, 4, 5])
  })
})

describe('revision', () => {
  it('counts days on the calendar', () => {
    expect(dayAfter(new Date(2026, 11, 31, 23), 1)).toBe('2027-01-01')
    expect(dayAfter(new Date(2026, 11, 28), 0)).toBeNull()
    expect(isReady(passage, new Date(2026, 11, 29, 23, 59))).toBe(false)
    expect(isReady(passage, new Date(2026, 11, 30))).toBe(true)
    expect(isReady({ ...passage, next: null }, new Date(2030, 0, 1))).toBe(false)
  })

  it('sorts by date, then by place', () => {
    const list = [{ ...passage, next: null }, passage, { ...passage, surah: 2 }, { ...passage, next: '2026-01-01' }]
    expect([...list].sort(byNext).map(({ surah, next }) => [surah, next])).toEqual([[67, '2026-01-01'], [2, '2026-12-30'], [67, '2026-12-30'], [67, null]])
  })
})

describe('stored passages', () => {
  it('are read again, and damaged ones are left out', () => {
    const wrong = [{ surah: 0 }, { surah: 115 }, { from: 0 }, { to: 0 }, { to: 1.5 }, { revised: 'today' }, { next: 5 }].map((change) => ({ ...passage, ...change }))
    expect(parsePassages(JSON.stringify([passage, passage, null, 5, ...wrong]))).toEqual([passage])
    expect(parsePassages(JSON.stringify([{ ...passage, pause: 99 }]))[0]!.pause).toBe(1)
    for (const stored of [null, '{', '{}', '5', 'null']) expect(parsePassages(stored)).toEqual([])
  })
})
