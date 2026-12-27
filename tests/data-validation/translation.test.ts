import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DATA_DIR } from '../../scripts/generate-data/build.ts'
import {
  align,
  buildTranslation,
  correct,
  parseTranscription,
  TRANSLATION_DIR,
  type Alignment,
  type Correction,
} from '../../scripts/generate-data/translation.ts'
import type { GeneratedMetadata } from '../../src/types/quran.ts'
import type { GeneratedTranslationSurah } from '../../src/types/translation.ts'

const read = (path: string) => readFileSync(join(TRANSLATION_DIR, path), 'utf8')
const json = <T>(path: string): T => JSON.parse(read(path)) as T
const sha256 = (path: string) => `sha256:${createHash('sha256').update(read(path)).digest('hex')}`

// These tests read the committed files, not the output of the generator.
const manifest = json<Record<string, unknown>>('manifest.json')
const corrections = json<Correction[]>('source/corrections.json')
const alignment = json<Alignment>('source/alignment.json')
const metadata = JSON.parse(readFileSync(join(DATA_DIR, 'metadata.json'), 'utf8')) as GeneratedMetadata
const surahs = metadata.surahs.map(({ number }) =>
  json<GeneratedTranslationSurah>(`surahs/${String(number).padStart(3, '0')}.json`),
)
const ayah = (surah: number, number: number) => surahs[surah - 1]!.ayahs[number - 1]

describe('Pickthall 1930', () => {
  it('has complete provenance', () => {
    for (const field of ['translator', 'edition', 'provider', 'source', 'version', 'license', 'attribution', 'obtained']) {
      expect(manifest[field], field).toEqual(expect.stringMatching(/\S/))
    }
    expect(sha256('source/pickthall-1930.txt')).toBe(manifest.source_checksum)
    expect(manifest.scans).toHaveLength(6)
  })

  it('has one text for every ayah of the Arabic text', () => {
    expect(surahs.map(({ number, ayahs }) => [number, ayahs.length])).toEqual(
      metadata.surahs.map(({ number, ayahCount }) => [number, ayahCount]),
    )
    expect(surahs.flatMap(({ ayahs }) => ayahs)).toHaveLength(6236)
    for (const { notice } of surahs) expect(notice).toBe(manifest.notice)
  })

  it('contains only the characters of the edition, without traces of footnotes or machine reading', () => {
    for (const { number, ayahs } of surahs) {
      for (const [i, text] of ayahs.entries()) {
        const where = `${number}:${i + 1}`
        expect(text, where).toMatch(/^[A-Za-zâîûÂḍḥṣḤṢṬ ,.;:!?()“”‘’—-]+$/)
        expect(text, where).toBe(text.normalize('NFC'))
        expect(text, where).toMatch(/^[(“‘A-ZṢḤṬ]|^that they may eat/)
        expect(text, where).not.toMatch(/^\s|\s$|\s\s|\s[,.;:!?)]|\(\s|[,.;:!?][,;:?!]|\b(\w+) \1\b(?<!\b(her her|in in|had had|erreth erreth))/)
        expect(text.split('(').length, where).toBe(text.split(')').length)
        expect(text.split('“').length, where).toBe(text.split('”').length)
      }
    }
  })

  it('uses every word of the transcription once, changed only by the recorded corrections', () => {
    const verses = parseTranscription(read('source/pickthall-1930.txt'))
    for (const [index, { ayahs }] of surahs.entries()) {
      let text = [...verses.get(index + 1)!.values()].join(' ')
      for (const { surah, printed, corrected } of corrections) {
        if (surah === index + 1) text = text.replace(printed, corrected)
      }
      expect(ayahs.join(' '), `surah ${index + 1}`).toBe(text)
    }
  })

  it('records every correction with the printed form', () => {
    expect(corrections).toHaveLength(12)
    for (const { surah, verse, printed, corrected, reason } of corrections) {
      expect(printed, `${surah}:${verse}`).not.toBe(corrected)
      expect(reason).toMatch(/\S/)
    }
  })

  it('states where the numbering of the book differs', () => {
    expect(Object.keys(alignment)).toEqual(['1', '4', '6', '10', '18', '36', '38', '106'])
    const count = (surah: number) => [...parseTranscription(read('source/pickthall-1930.txt')).get(surah)!.keys()].at(-1)
    expect(Object.keys(alignment).map((surah) => count(Number(surah)))).toEqual([7, 177, 166, 110, 111, 82, 89, 5])
  })

  it('tells readers about it in the same surahs', () => {
    const noted = surahs.filter(({ numberingNote }) => numberingNote).map(({ number }) => String(number))
    expect(noted).toEqual(Object.keys(alignment))
    expect(surahs[35]!.numberingNote).toContain('Ayahs 34 and 35 are one verse there')
  })

  // Checked against the printed pages, on both sides of each place where the numbers shift.
  it.each([
    [1, 1, 'In the name of Allah, the Beneficent, the Merciful.'],
    [1, 2, 'Praise be to Allah, Lord of the Worlds,'],
    [1, 7, 'The path of those whom Thou hast favoured; Not (the path) of those who earn Thine anger nor of those who go astray.'],
    [36, 35, 'that they may eat of the fruit thereof, and their hands made it not. Will they not, then, give thanks?'],
    [38, 1, 'Ṣad. By the renowned Qur’ân,'],
    [106, 4, 'Who hath fed them against hunger And hath made them safe from fear.'],
  ])('has the right text for %i:%i', (surah, number, text) => {
    expect(ayah(surah, number)).toBe(text)
  })

  it.each([
    [4, 173, 'Then, as for those who believed'],
    [4, 174, 'O mankind! Now hath a proof'],
    [4, 176, 'They ask thee for a pronouncement.'],
    [6, 73, 'He it is Who created the heavens'],
    [6, 74, '(Remember) when Abraham said'],
    [6, 165, 'He it is who hath placed you'],
    [10, 1, 'Alif. Lâm. Râ. These are verses'],
    [10, 2, 'Is it a wonder for mankind'],
    [18, 18, 'And thou wouldst have deemed'],
    [18, 19, 'And in like manner We awakened'],
    [18, 110, 'Say: I am only a mortal'],
    [36, 34, 'And We have placed therein gardens'],
    [36, 36, 'Glory be to Him Who created'],
    [36, 83, 'Therefor glory be to Him'],
    [38, 2, 'Nay, but those who disbelieve'],
    [38, 88, 'And ye will come in time'],
  ])('starts %i:%i at the right place', (surah, number, start) => {
    expect(ayah(surah, number)!.slice(0, start.length)).toBe(start)
  })

  it('has checksums and content identical to a new build', async () => {
    const files = await buildTranslation()
    const committed = ['checksums.json', ...readdirSync(join(TRANSLATION_DIR, 'surahs')).map((name) => `surahs/${name}`)]
    expect([...files.keys()].sort()).toEqual(committed.sort())
    for (const [path, content] of files) expect(read(path) === content, path).toBe(true)
    const { files: checksums } = json<Record<string, { files: Record<string, string> }>>('checksums.json')[String(manifest.dataset)]!
    expect(Object.keys(checksums)).toHaveLength(114)
    for (const [path, checksum] of Object.entries(checksums)) expect(sha256(path), path).toBe(checksum)
  })
})

describe('the generator', () => {
  it.each([
    ['a missing line break at the end', '1|1|A b'],
    ['a line without text', '1|1|\n'],
    ['a space at the end', '1|1|A b \n'],
    ['a missing verse', '1|1|A b\n1|3|C d\n'],
    ['a missing surah', '1|0|A b\n3|1|C d\n'],
  ])('refuses %s', (_, source) => {
    expect(() => parseTranscription(source)).toThrow()
  })

  it('refuses a correction that does not fit exactly once', () => {
    const surahs = () => parseTranscription('1|0|the the end\n')
    const correction = { surah: 1, verse: 0, corrected: 'a', reason: 'test' }
    expect(() => correct(surahs(), [{ ...correction, printed: 'the' }])).toThrow()
    expect(() => correct(surahs(), [{ ...correction, printed: 'other' }])).toThrow()
    expect(() => correct(surahs(), [{ ...correction, verse: 1, printed: 'end' }])).toThrow()
  })

  it('joins and divides verses, and refuses gaps, overlaps and unused verses', () => {
    const verses = new Map([[1, 'one'], [2, 'two'], [3, 'three four']])
    expect(align(verses, [
      { verses: [1, 2], ayahs: [1, 1] },
      { verses: [3, 3], ayahs: [2, 3], secondAyahStartsWith: 'four' },
    ])).toEqual(['one two', 'three', 'four'])
    expect(() => align(verses, [{ verses: [1, 2], ayahs: [1, 2] }])).toThrow('not used')
    expect(() => align(verses, [{ verses: [2, 3], ayahs: [1, 2] }])).toThrow('do not follow')
    expect(() => align(verses, [{ verses: [1, 4], ayahs: [1, 4] }])).toThrow('does not exist')
    expect(() => align(verses, [{ verses: [1, 3], ayahs: [1, 2] }])).toThrow('cannot be arranged')
    expect(() => align(verses, [{ verses: [1, 2], ayahs: [1, 2] }, { verses: [3, 3], ayahs: [3, 4], secondAyahStartsWith: 'five' }])).toThrow('exactly once')
  })
})
