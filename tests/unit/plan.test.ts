import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { divisionsFrom } from '../../src/services/parts.ts'
import { isInside, lastDay, parsePlan, portionCount, portionName, portionRange, startsOf, UNITS, type Plan, type PlanChoice, type Unit } from '../../src/services/plan.ts'
import type { GeneratedMetadata, MushafDivisions, MushafPages } from '../../src/types/quran.ts'

const read = <T>(name: string) => JSON.parse(readFileSync(`public/data/quran/${name}`, 'utf8')) as T
const { surahs } = read<GeneratedMetadata>('metadata.json')
const pages = read<MushafPages>('pages.json').starts
const divisions = divisionsFrom(read<MushafDivisions>('divisions.json').quarters)
const starts = (unit: Unit) => startsOf(unit, surahs, pages, divisions)!
const plan = (unit: Unit, amount = 1, first = 1): PlanChoice => ({ unit, amount, first })
const range = (choice: PlanChoice, portion: number) => portionRange(choice, portion, starts(choice.unit), surahs)
const saved: Plan = { id: 'a', unit: 'juz', amount: 1, first: 1, days: ['2026-12-27'], place: { surah: 2, ayah: 150 } }

describe('portions', () => {
  it.each([plan('juz'), plan('hizb', 2), plan('page', 20), plan('page', 7), plan('surah'), plan('surah', 5)])(
    'contain every ayah exactly once: %o',
    (choice) => {
      const all = surahs.flatMap(({ number, ayahCount }) => Array.from({ length: ayahCount }, (_, i) => `${number}:${i + 1}`))
      const found: string[] = []
      for (let portion = 0; portion < portionCount(choice); portion++) {
        const { from, to } = range(choice, portion)
        expect(isInside({ from, to }, from) && isInside({ from, to }, to)).toBe(true)
        found.push(...all.slice(all.indexOf(`${from.surah}:${from.ayah}`), all.indexOf(`${to.surah}:${to.ayah}`) + 1))
      }
      expect(found).toEqual(all)
    },
  )

  it('have the number of parts that the data has', () => {
    for (const unit of Object.keys(UNITS) as Unit[]) expect(starts(unit)).toHaveLength(UNITS[unit])
  })

  it('have a name, and end where the next one begins', () => {
    expect(range(plan('juz'), 0)).toEqual({ from: { surah: 1, ayah: 1 }, to: { surah: 2, ayah: 141 } })
    expect(range(plan('juz', 1, 30), 0)).toEqual({ from: { surah: 78, ayah: 1 }, to: { surah: 114, ayah: 6 } })
    expect(portionName(plan('juz', 1, 5), 0)).toBe('Juz 5')
    expect(portionName(plan('page', 20), 1)).toBe('Pages 21–40')
    expect(portionName(plan('page', 20), 30)).toBe('Pages 601–604')
    expect(portionCount(plan('page', 20))).toBe(31)
    expect(portionCount(plan('surah', 114, 114))).toBe(1)
  })
})

describe('last day', () => {
  const day = (days: string[], today: Date) => lastDay(plan('juz'), days, today).toDateString()
  it('moves with every missed day, and never says that the reader is late', () => {
    expect(day([], new Date(2026, 11, 28, 23))).toBe('Tue Jan 26 2027')
    expect(day(['2026-12-28'], new Date(2026, 11, 28))).toBe('Tue Jan 26 2027')
    expect(day(['2026-12-28'], new Date(2026, 11, 29))).toBe('Tue Jan 26 2027')
    expect(day(['2026-12-28'], new Date(2026, 11, 31))).toBe('Thu Jan 28 2027')
  })
})

describe('stored plan', () => {
  it('is read again', () => {
    expect(parsePlan(JSON.stringify(saved))).toEqual(saved)
    expect(parsePlan(JSON.stringify({ ...saved, place: 'x' }))).toEqual({ ...saved, place: null })
  })
  it.each([
    null,
    '{',
    '5',
    ...[{ unit: 'toString' }, { unit: 'ruku' }, { amount: 0 }, { amount: 1.5 }, { first: 31 }, { id: 1 }, { days: 'x' }, { days: ['today'] }, { days: Array(31).fill('2026-12-27') }].map(
      (change) => JSON.stringify({ ...saved, ...change }),
    ),
  ])('is ignored if it cannot be understood: %s', (stored) => {
    expect(parsePlan(stored)).toBeNull()
  })
})
