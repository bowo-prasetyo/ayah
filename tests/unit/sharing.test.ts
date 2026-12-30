import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fileName, readFile, readLink, writeFile, writeLink, writeRanges } from '../../src/services/sharing.ts'
import type { GeneratedMetadata } from '../../src/types/quran.ts'

const { surahs } = JSON.parse(readFileSync('public/data/quran/metadata.json', 'utf8')) as GeneratedMetadata
const at = (surah: number, ...ayahs: number[]) => ayahs.map((ayah) => ({ surah, ayah }))
const BASE = 'https://example.org/ayah/'
/** Reads a link as the router does. */
const open = (link: string) => {
  const query = new URLSearchParams(link.split('?')[1])
  return readLink(query.get('name')!, query.get('ayahs')!, surahs)
}

describe('sharing a collection', () => {
  it('writes ayahs as ranges, in the order of the Qur’an', () => {
    expect(writeRanges([...at(7, 11), ...at(2, 33, 30, 32, 31, 40), ...at(1, 7), ...at(2, 1)])).toEqual(['1:7', '2:1', '2:30-33', '2:40', '7:11'])
  })

  it('writes a link that gives the same collection', () => {
    expect(writeLink(BASE, { name: 'Prayer', ayahs: at(2, 43, 44) })).toBe(`${BASE}#/shared?name=Prayer&ayahs=2:43-44`)
    for (const name of ['Day (the Last)!', 'الصبر و الصلاة', 'a&b=c#d+e%20/?', "It's *~", '祈り']) {
      const link = writeLink(BASE, { name, ayahs: at(112, 1, 3) })
      expect(link).toMatch(/^[\w:/.#?=&%,-]+$/)
      expect(open(link)).toEqual({ name, ayahs: at(112, 1, 3) })
    }
  })

  it('refuses a link as a whole if a part of it is wrong', () => {
    expect(readLink('A', '112:1-4', surahs)!.ayahs).toHaveLength(4)
    for (const wrong of ['', '112', '112:0', '112:5', '112:1-5', '112:3-2', '115:1', '0:1', '112:1,', '112:1,x', '112:1,112:1', '112:1-3,112:2', '01:1', '112:1 ', '1:1-2-3', '112:1;2']) {
      expect(readLink('A', wrong, surahs), wrong).toBeNull()
    }
    for (const wrong of ['', ' ', ' A', 'A  B', 'x'.repeat(61)]) expect(readLink(wrong, '112:1', surahs), wrong).toBeNull()
  })

  it('writes a file with the name and the ayahs, and nothing else', () => {
    const shared = { name: 'Prayer', ayahs: at(2, 43, 44, 153) }
    const text = writeFile(shared)
    expect(JSON.parse(text)).toEqual({
      format: 'ayah-collection',
      version: 1,
      ayahNumbering: 'Kufan (6,236 ayahs)',
      name: 'Prayer',
      ayahs: ['2:43-44', '2:153'],
    })
    expect(readFile(text, surahs)).toEqual(shared)
  })

  it('leaves other files to the import of notebooks, and refuses damaged ones', () => {
    for (const other of ['', 'null', '[]', '{}', '{"format":"ayah-notebook"}']) expect(readFile(other, surahs), other).toBeNull()
    const file = JSON.parse(writeFile({ name: 'A', ayahs: at(1, 1) })) as Record<string, unknown>
    const changed = (change: Record<string, unknown>) => () => readFile(JSON.stringify({ ...file, ...change }), surahs)
    expect(changed({ version: 2 })).toThrow('newer version')
    for (const change of [{ version: '1' }, { ayahNumbering: 'x' }, { name: '' }, { name: 1 }, { ayahs: '1:1' }, { ayahs: [] }, { ayahs: [1] }, { ayahs: ['1:8'] }, { note: 'x' }]) {
      expect(changed(change), JSON.stringify(change)).toThrow('damaged')
    }
  })

  it('names the file after the collection', () => {
    expect(fileName('Day (of Judgement)')).toBe('ayah-collection-day-of-judgement.json')
    expect(fileName('../الصبر')).toBe('ayah-collection-الصبر.json')
    expect(fileName('???')).toBe('ayah-collection.json')
  })
})
