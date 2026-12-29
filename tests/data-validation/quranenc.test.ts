import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { INDONESIAN_DIR, JAPANESE_DIR, parseCsv, readNotes } from '../../scripts/generate-data/quranenc.ts'
import { notesByAyah, splitAtNotes, TRANSLATION_INFO } from '../../src/services/translations.ts'
import type { GeneratedMetadata } from '../../src/types/quran.ts'
import type { TranslationFile } from '../../src/types/translation.ts'

const json = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T
const metadata = json<GeneratedMetadata>('public/data/quran/metadata.json')
const perAyah = (notes: { ayah: number }[]) => notes.map(({ ayah }, index) => index - notes.findIndex((note) => note.ayah === ayah) + 1)

describe.each([
  // The footnotes are numbered through the whole Qur'an.
  { id: 'quranenc-indonesian-affairs', directory: INDONESIAN_DIR, by: 'Ministry of Religious Affairs', count: 930, restarts: false },
  // They begin at 1 in each ayah.
  { id: 'quranenc-saeed-sato', directory: JAPANESE_DIR, by: 'Saeed Sato', count: 4891, restarts: true },
] as const)('$id', ({ id, directory, by, count, restarts }) => {
  const { notice, surahs } = json<TranslationFile>(join(directory, 'translation.json'))
  const manifest = json<Record<string, string>>(join(directory, 'manifest.json'))
  const source = readFileSync(join(directory, manifest.file!), 'utf8').replaceAll('\r\n', '\n')

  it('says how much is downloaded to save it', () => {
    const size = gzipSync(readFileSync(join(directory, 'translation.json'))).length
    expect(TRANSLATION_INFO[id].download).toBe(`${(size / 1e6).toFixed(1)} MB`)
  })

  it('has every ayah, and names its publisher, source and version', () => {
    expect(surahs.map(({ ayahs }) => ayahs.length)).toEqual(metadata.surahs.map(({ ayahCount }) => ayahCount))
    for (const text of [by, 'QuranEnc.com', `version ${manifest.version}`, "PLEASE DON'T REMOVE"]) expect(notice).toContain(text)
    expect(source).toContain(`(v${manifest.version}-csv.1)`)
    expect(source).toContain(`Translation ID: ${manifest.provider_key}\n`)
    expect(TRANSLATION_INFO[id].by).toContain(by)
    expect(TRANSLATION_INFO[id].by).toContain(`QuranEnc.com (version ${manifest.version})`)
  })

  // The terms forbid any change. This writes the rows of the source again, without the parser of the generator.
  it('has exactly the text and the footnotes of the source', () => {
    const quote = (text: string) => `"${text.replaceAll('"', '""')}"`
    // Each footnote has its own line in Ayah, so the space around its number can differ.
    const joined = (footnotes: string) => footnotes.replace(/\s*\[(\d+)\]\s*/g, '[$1]')
    let row = 0
    const rows = surahs.flatMap(({ ayahs, notes }, index) => {
      const byAyah = notesByAyah({ notes })
      return ayahs.map((ayah, at) => {
        const own = byAyah.get(at + 1) ?? []
        const text = splitAtNotes(ayah, own).map((part) => part.text + (part.note ? `[${part.note}]` : '')).join('')
        const footnotes = own.map((note) => `[${note.number}]${note.text}`).join('')
        return [`${++row},${index + 1},${at + 1},${quote(text)}`, `${quote(footnotes)}\n`]
      })
    })
    const original = source.slice(source.indexOf('\n1,1,1,') + 1).split(/(?<="\n)(?=\d+,\d+,\d+,")/)
    expect(original).toHaveLength(6236)
    const different = rows.filter(([text, footnotes], index) => {
      const line = original[index]!
      return !line.startsWith(`${text},`) || joined(line.slice(text!.length + 1)) !== joined(footnotes!)
    })
    expect(different).toEqual([])
  })

  it('has all footnotes, numbered in order', () => {
    const notes = surahs.map((surah) => surah.notes)
    expect(notes.flat()).toHaveLength(count)
    const expected = restarts ? notes.flatMap(perAyah) : notes.flat().map((_, index) => index + 1)
    expect(notes.flat().map(({ number }) => number)).toEqual(expected)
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

  it('divides footnotes that share a line', () => {
    expect(readNotes({ ...row, text: '道[1]へ[2]。', footnotes: '[1]\u3000一。 [2]「二」' })).toEqual({
      text: '道へ。',
      notes: [
        { ayah: 1, number: 1, at: 1, text: '一。' },
        { ayah: 1, number: 2, at: 2, text: '「二」' },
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
