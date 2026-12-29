import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseCsv, QURANENC_DIR, readNotes } from '../../scripts/generate-data/quranenc.ts'
import { notesByAyah, splitAtNotes, TRANSLATION_INFO } from '../../src/services/translations.ts'
import type { GeneratedMetadata } from '../../src/types/quran.ts'
import type { TranslationFile } from '../../src/types/translation.ts'

const json = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T
const { notice, surahs } = json<TranslationFile>(join(QURANENC_DIR, 'translation.json'))
const manifest = json<Record<string, string>>(join(QURANENC_DIR, 'manifest.json'))
const source = readFileSync(join(QURANENC_DIR, manifest.file!), 'utf8').replaceAll('\r\n', '\n')
const metadata = json<GeneratedMetadata>('public/data/quran/metadata.json')

describe('Indonesian from QuranEnc', () => {
  it('has every ayah, and names its publisher, source and version', () => {
    expect(surahs.map(({ ayahs }) => ayahs.length)).toEqual(metadata.surahs.map(({ ayahCount }) => ayahCount))
    for (const text of ['Ministry of Religious Affairs', 'QuranEnc.com', `version ${manifest.version}`, "PLEASE DON'T REMOVE"]) {
      expect(notice).toContain(text)
    }
    expect(source).toContain(`(v${manifest.version}-csv.1)`)
    expect(TRANSLATION_INFO['quranenc-indonesian-affairs'].by).toContain(`QuranEnc.com (version ${manifest.version})`)
  })

  // The terms forbid any change. This writes the rows of the source again, without the parser of the generator.
  it('has exactly the text and the footnotes of the source', () => {
    const quote = (text: string) => `"${text.replaceAll('"', '""')}"`
    let id = 0
    const rows = surahs.flatMap(({ ayahs, notes }, index) => {
      const byAyah = notesByAyah({ notes })
      return ayahs.map((ayah, at) => {
        const own = byAyah.get(at + 1) ?? []
        const text = splitAtNotes(ayah, own).map((part) => part.text + (part.note ? `[${part.note}]` : '')).join('')
        const footnotes = own.map((note) => `[${note.number}] ${note.text}`).join('\n')
        return `${++id},${index + 1},${at + 1},${quote(text)},${quote(footnotes)}\n`
      })
    })
    const original = source.slice(source.indexOf('\n1,1,1,') + 1).split(/(?<="\n)(?=\d+,\d+,\d+,")/)
    expect(original).toHaveLength(6236)
    // In these two footnotes, the source has no space after the number.
    const different = rows.flatMap((row, index) => (row === original[index] ? [] : [index]))
    expect(different.map((index) => original[index]!.split(',').slice(1, 3).join(':'))).toEqual(['7:137', '39:53'])
    for (const index of different) expect(rows[index]!.replace(/"\[(\d+)\] /, '"[$1]')).toBe(original[index])
  })

  it('has 930 footnotes, numbered in order', () => {
    expect(surahs.flatMap(({ notes }) => notes.map(({ number }) => number))).toEqual(Array.from({ length: 930 }, (_, i) => i + 1))
  })
})

describe('the converter', () => {
  const head = '"Info\nv1",,,,\nid,sura,aya,translation,footnotes\n'
  const row = { surah: 1, ayah: 1 }

  it('reads quotation marks and several footnotes', () => {
    const { information, rows } = parseCsv(`${head}1,1,1,"""Satu""[1], dua[2].","[1] Kesatu\nlagi\n[2] Kedua"\n`.replaceAll('\n', '\r\n'))
    expect(information).toBe('Info\nv1')
    expect(readNotes(rows[0]!)).toEqual({
      text: '"Satu", dua.',
      notes: [
        { ayah: 1, number: 1, at: 6, text: 'Kesatu\nlagi' },
        { ayah: 1, number: 2, at: 11, text: 'Kedua' },
      ],
    })
  })

  it('refuses what does not fit', () => {
    expect(() => parseCsv('id,sura\n')).toThrow(/beginning/)
    expect(() => parseCsv(`${head}2,1,1,"Satu",""\n`)).toThrow(/Row 1/)
    expect(() => parseCsv(`${head}1,1,1,Satu,""\n`)).toThrow(/Row 1/)
    expect(() => readNotes({ ...row, text: 'Satu[1]', footnotes: '' })).toThrow(/missing/)
    expect(() => readNotes({ ...row, text: 'Satu[1]', footnotes: '[2] Kedua' })).toThrow(/missing/)
    expect(() => readNotes({ ...row, text: 'Satu', footnotes: '[1] Kesatu' })).toThrow(/not used/)
  })
})
