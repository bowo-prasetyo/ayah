import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DATA_DIR } from '../../scripts/generate-data/build.ts'
import {
  bookConverter,
  buildThemes,
  correctIndex,
  linkIndex,
  parseEntry,
  parseIndex,
  parseReferences,
  parseRoman,
  THEMES_DIR,
  type IndexCorrection,
} from '../../scripts/generate-data/themes.ts'
import { TRANSLATION_DIR } from '../../scripts/generate-data/translation.ts'
import type { GeneratedMetadata } from '../../src/types/quran.ts'
import type { Theme, ThemeEntry, ThemeIndex } from '../../src/types/themes.ts'
import type { GeneratedTranslationSurah } from '../../src/types/translation.ts'

const read = (path: string) => readFileSync(join(THEMES_DIR, path), 'utf8')
const sha256 = (path: string) => `sha256:${createHash('sha256').update(read(path)).digest('hex')}`

// These tests read the committed files, not the output of the generator.
const manifest = JSON.parse(read('manifest.json')) as Record<string, string>
const source = read('source/index.txt')
const corrections = JSON.parse(read('source/corrections.json')) as IndexCorrection[]
const index = JSON.parse(read('index.json')) as ThemeIndex
const metadata = JSON.parse(readFileSync(join(DATA_DIR, 'metadata.json'), 'utf8')) as GeneratedMetadata
const convert = await bookConverter()

const withBelow = (entries: ThemeEntry[]): ThemeEntry[] => entries.flatMap((entry) => [entry, ...withBelow(entry.entries ?? [])])
const [general, legislation] = index.parts.map(({ themes }) => themes) as [Theme[], Theme[]]
const all = withBelow([...general, ...legislation])
const find = (heading: string, entries = general) => entries.find((entry) => entry.heading === heading)!
const translation = new Map<number, string[]>()
function ayah(surah: number, number: number) {
  if (!translation.has(surah)) {
    const path = join(TRANSLATION_DIR, `surahs/${String(surah).padStart(3, '0')}.json`)
    translation.set(surah, (JSON.parse(readFileSync(path, 'utf8')) as GeneratedTranslationSurah).ayahs)
  }
  return translation.get(surah)![number - 1]!
}

describe('index of Pickthall 1930', () => {
  it('has complete provenance', () => {
    for (const field of ['translator', 'edition', 'provider', 'source', 'version', 'license', 'attribution', 'obtained']) {
      expect(manifest[field], field).toEqual(expect.stringMatching(/\S/))
    }
    expect(sha256('source/index.txt')).toBe(manifest.source_checksum)
    expect(index.notice).toBe(manifest.notice)
  })

  it('claims no rights that depend on who made the index, because the book does not say it', () => {
    const { scopes } = (manifest as unknown as { rights: { scopes: Record<string, unknown>[] } }).rights
    const allowed = scopes.filter((scope) => scope.verbatim_redistribution_allowed === true)
    expect(allowed.map((scope) => scope.applies_to)).toEqual(['United States'])
    for (const field of ['license', 'notice']) expect(manifest[field], field).toContain('does not say who made the index')
  })

  it('has every entry and reference of the transcription', () => {
    expect(index.parts.map(({ title }) => title)).toEqual(['General Index', 'Index of Legislation'])
    const lines = source.trimEnd().split('\n').filter((line) => !/^[@#]/.test(line))
    expect(all).toHaveLength(lines.length)
    expect(all).toHaveLength(457)
    for (const [i, { heading }] of all.entries()) expect(lines[i]!.trim().startsWith(heading), heading).toBe(true)
    // In the source, only a reference has a verse number that is not the end of a range.
    const verses = source.replaceAll(/^@.*$/gm, '').match(/(?<![\d–])\d+/g)!
    expect(all.flatMap(({ references }) => references)).toHaveLength(verses.length)
    expect(verses).toHaveLength(1424)
    expect(source.match(/ ff\b/g)).toHaveLength(all.flatMap(({ references }) => references.filter(({ open }) => open)).length)
  })

  it('contains only the characters of the edition', () => {
    for (const line of source.split('\n')) {
      expect(line).toMatch(/^[A-Za-zâîûḍḥṣḤṢṬ0-9 ,.;:()‘’–@#-]*$/)
      expect(line).toBe(line.normalize('NFC'))
      expect(line.split('(').length, line).toBe(line.split(')').length)
    }
    expect(source.match(/^@ \d+$/gm)).toEqual([685, 686, 687, 688, 689, 690, 691, 692, 693].map((page) => `@ ${page}`))
  })

  it('refers only to ayahs that exist', () => {
    for (const { heading, references } of all) {
      for (const { surah, from, to, open } of references) {
        const { ayahCount } = metadata.surahs[surah - 1]!
        expect(from, `${heading} ${surah}:${from}`).toBeGreaterThan(0)
        expect(to, heading).toBeGreaterThanOrEqual(from)
        expect(to + (open ? 1 : 0), heading).toBeLessThanOrEqual(ayahCount)
      }
    }
  })

  it('links every reference to another heading with one that has ayahs', () => {
    const page = (part: string, id: string) => index.parts.find((other) => other.id === part)?.themes.find((theme) => theme.id === id)
    for (const { heading, see = [] } of all) {
      for (const { text, part, id } of see) {
        const target = page(part, id)
        expect(target, `${heading}: ${text}`).toBeDefined()
        expect(target!.references.length + (target!.entries?.length ?? 0), `${heading}: ${text}`).toBeGreaterThan(0)
      }
    }
    // Where the words of the book do not lead there directly.
    const expected: [string, string][] = [
      ['Al-Lât', 'general/lat-al'],
      ['Daughters', 'legislation/children'],
      ['People of the Scriptures', 'general/scripture-people-of-the'],
      ['Poor-due', 'legislation/zakah-az'],
      ['War', 'legislation/war-and-fighting'],
    ]
    for (const [heading, address] of expected) expect(find(heading).see!.map(({ part, id }) => `${part}/${id}`), heading).toEqual([address])
    expect(find('Israel').entries![0]!.see![0]!.id).toBe('children-the-of-israel')
  })

  it('has a page for every main heading, and one link where the book only refers to another one', () => {
    for (const { themes } of index.parts) {
      expect(new Set(themes.map(({ id }) => id)).size).toBe(themes.length)
      for (const { id, heading, references, entries, see } of themes) {
        expect(id, heading).toMatch(/^[a-z]+(-[a-z]+)*$/)
        if (references.length === 0 && !entries) expect(see, heading).toHaveLength(1)
      }
    }
  })

  it('marks the explanations of Ayah as such', () => {
    expect(all.filter(({ note }) => note).map(({ heading }) => heading)).toEqual(['foretell birth of Jesus'])
    expect(source).not.toContain('about angels in general')
  })

  it('names ayahs that speak of the subject, in the numbering of the Arabic text', () => {
    // Four of these surahs have other numbers in the book.
    const expected: [string, string, RegExp][] = [
      ['Jonah', '10:98', /Jonah/],
      ['Elisha', '6:86', /Elisha/],
      ['Elisha', '38:48', /Elisha/],
      ['Dhû’l-Qarneyn', '18:83', /Dhû’l-Qarneyn/],
      ['Trinity (the)', '4:171', /Three/],
      ['Trumpet (the Last)', '36:51', /trumpet/],
      ['Day (of Judgement)', '1:4', /Day of Judgment/],
      ['Day (of Judgement)', '50:20', /threatened Day/],
      ['Nasr', '71:23', /Nasr/],
      ['Seas (the two)', '25:53', /two seas/],
      ['Iblîs', '15:30', /angels/],
      ['Iblîs', '20:116', /Iblîs/],
    ]
    for (const [heading, place, text] of expected) {
      const [surah, number] = place.split(':').map(Number) as [number, number]
      const reference = find(heading).references.find((r) => r.surah === surah && r.from <= number && r.to >= number)
      expect(reference, `${heading} ${place}`).toBeDefined()
      expect(ayah(surah, number), place).toMatch(text)
    }
    for (const { references: [reference] } of [find('Envy', legislation), find('Covetousness', legislation)]) {
      expect(ayah(reference!.surah, reference!.from)).toMatch(/covet/)
    }
  })

  it('records every correction', () => {
    expect(corrections).toHaveLength(1)
    for (const { printed, corrected, reason } of corrections) {
      expect(source).toContain(printed)
      expect(corrected).not.toBe(printed)
      expect(reason).toMatch(/\S/)
    }
    // Without its correction, the index would refer to a verse that does not exist.
    expect(() => parseIndex(source, convert)).toThrow('no verse 49:20')
  })

  it('is what the generator makes of the source', async () => {
    for (const [path, content] of await buildThemes()) expect(read(path), path).toBe(content)
  })
})

describe('reading an index', () => {
  it('reads Roman numerals', () => {
    expect(['IV', 'IX', 'XIV', 'XLIX', 'LXXXVIII', 'XC', 'CXIV'].map(parseRoman)).toEqual([4, 9, 14, 49, 88, 90, 114])
    for (const wrong of ['IIII', 'VX', 'IC']) expect(() => parseRoman(wrong)).toThrow('not a Roman numeral')
  })

  it('reads references', () => {
    expect(parseReferences('II. 8–20.; XLVIII, 11, 16; IX. 34 f., 97 ff.', convert)).toEqual([
      { surah: 2, from: 8, to: 20 },
      { surah: 48, from: 11, to: 11 },
      { surah: 48, from: 16, to: 16 },
      { surah: 9, from: 34, to: 35 },
      { surah: 9, from: 97, to: 97, open: true },
    ])
    expect(parseReferences('XCVIII. 1 to end; LVII. 29', convert)[0]).toEqual({ surah: 98, from: 1, to: 8 })
    // One verse of the book, two ayahs; and two verses of the book, one ayah.
    expect(parseReferences('XXXVI. 34; XVIII. 18; XVIII. 19 f.', convert)).toEqual([
      { surah: 36, from: 34, to: 35 },
      { surah: 18, from: 18, to: 18 },
      { surah: 18, from: 18, to: 19 },
    ])
  })

  it('stops at references that cannot be right', () => {
    expect(() => parseReferences('CXII. 5', convert)).toThrow('no verse 112:5')
    expect(() => parseReferences('CXII. 4 f.', convert)).toThrow('no verse 112:5')
    expect(() => parseReferences('CXII. 4 ff.', convert)).toThrow('no verse 112:5')
    expect(() => parseReferences('II. 9–8', convert)).toThrow('wrong order')
    expect(() => parseReferences('II. 9 II. 8', convert)).toThrow('cannot be read')
  })

  it('reads references to other headings', () => {
    expect(parseEntry('Egypt, see Pharaoh, Moses.', convert)).toEqual({ heading: 'Egypt', references: [], see: ['Pharaoh', 'Moses'] })
    expect(parseEntry('Children (killing of), VI. 138. See also Legislation.', convert)).toEqual({
      heading: 'Children (killing of)',
      references: [{ surah: 6, from: 137, to: 137 }],
      see: ['Legislation'],
    })
    expect(parseEntry('Muslims, see Surrender, III. 102 ff.', convert).references).toEqual([{ surah: 3, from: 102, to: 102, open: true }])
    expect(parseEntry('Ezekiel, see footnote II. 259', convert).references).toEqual([{ surah: 2, from: 259, to: 259, footnote: true }])
    expect(parseEntry('Zakâh (Az), II. 43, footnote.', convert).references).toEqual([{ surah: 2, from: 43, to: 43, footnote: true }])
    expect(parseEntry('Mary, Mother of Jesus, II. 87', convert).heading).toBe('Mary, Mother of Jesus')
  })

  it('stops at a link that does not lead to one heading', () => {
    const link = (text: string) => linkIndex(parseIndex(`# General Index\n${text}`, convert))
    expect(link('Man, II. 1\nPeople, see Man\n')[0]!.themes[1]!.see).toEqual([{ text: 'Man', part: 'general', id: 'man' }])
    expect(() => link('People, see Man\n')).toThrow('leads to 0 headings')
    expect(() => link('Man (old), II. 1\nMan (new), II. 1\nPeople, see Man\n')).toThrow('leads to 2 headings')
    expect(() => link('Man, II. 1\n(Man), II. 1\n')).toThrow('the same address')
  })

  it('stops at lines that do not fit', () => {
    expect(() => parseIndex('# A\nMan:\n    of clay, II. 1\n', convert)).toThrow('Line 3: The entry is indented too far')
    expect(() => parseIndex('Man, II. 1\n', convert)).toThrow('Line 1')
    expect(() => parseIndex('# A\nMan:\n', convert)).toThrow('"Man" refers to nothing')
    expect(() => correctIndex('Man, II. 1\n', [{ entry: 'Man', printed: 'III', corrected: 'IV', reason: '' }])).toThrow('exactly once')
  })
})
