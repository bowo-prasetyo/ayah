import { expect, it } from 'vitest'
import { addPlace, byDay, dayOf, DAYS_KEPT, parseHistory, type HistoryEntry } from '../../src/services/history.ts'

const entry = (day: string, surah: number, ayah: number): HistoryEntry => ({ day, surah, ayah })

it('is null until the reader starts a history, and never turns itself off', () => {
  expect(parseHistory(null)).toBe(null)
  for (const damaged of ['', '{', '{}', 'null', '5', '{"id":1,"entries":{}}']) {
    expect(parseHistory(damaged)).toEqual({ id: '', entries: [] })
  }
})

it('leaves out entries that are not readable', () => {
  const good = entry('2026-12-27', 2, 255)
  const stored = [good, null, 5, {}, { ...good, day: 'today' }, { ...good, ayah: '1' }, { ...good, surah: 1.5 }]
  expect(parseHistory(JSON.stringify({ id: 'a', entries: stored }))).toEqual({ id: 'a', entries: [good] })
  // The first version stored only the entries.
  expect(parseHistory(JSON.stringify(stored))).toEqual({ id: '', entries: [good] })
})

it('keeps the last place of every surah on every day, newest first', () => {
  let history: HistoryEntry[] = []
  history = addPlace(history, { surah: 2, ayah: 10 }, '2026-12-26')
  history = addPlace(history, { surah: 2, ayah: 20 }, '2026-12-27')
  history = addPlace(history, { surah: 36, ayah: 1 }, '2026-12-27')
  history = addPlace(history, { surah: 2, ayah: 15 }, '2026-12-27')
  expect(history).toEqual([entry('2026-12-27', 2, 15), entry('2026-12-27', 36, 1), entry('2026-12-26', 2, 10)])
  expect(byDay(history).map(({ day, entries }) => [day, entries.length])).toEqual([
    ['2026-12-27', 2],
    ['2026-12-26', 1],
  ])
})

it('keeps a limited number of days', () => {
  let history: HistoryEntry[] = []
  for (let day = 1; day <= DAYS_KEPT + 5; day++) history = addPlace(history, { surah: 1, ayah: 1 }, dayOf(new Date(2026, 0, day)))
  expect(history).toHaveLength(DAYS_KEPT)
  expect(history.at(-1)!.day).toBe('2026-01-06')
})

it('uses the day of the device', () => {
  expect(dayOf(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05')
  expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
})
