import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildData, DATA_DIR, type GeneratedChecksums } from '../../scripts/generate-data/build.ts'
import { parseTanzilText } from '../../scripts/generate-data/parse.ts'
import { CLASSIFIED, type AyahRef, type GeneratedMetadata, type GeneratedSurah, type MushafDivisions, MushafPages } from '../../src/types/quran.ts'

const read = (path: string) => readFileSync(join(DATA_DIR, path), 'utf8')
const json = <T>(path: string): T => JSON.parse(read(path)) as T

// These tests read the committed files, not the output of the generator.
const metadata = json<GeneratedMetadata>('metadata.json')
const pages = json<MushafPages>('pages.json')
const { quarters } = json<MushafDivisions>('divisions.json')
const search = json<{ notice: string; surahs: GeneratedSurah[] }>('search/simple-clean.json')
const surahs = Array.from({ length: 114 }, (_, i) =>
  json<GeneratedSurah & { notice: string; number: number }>(`surahs/${String(i + 1).padStart(3, '0')}.json`),
)

// Escaped because the order of the marks matters, and editors and keyboards may change it.
const BASMALAH = [
  '\u0628\u0650\u0633\u0652\u0645\u0650',
  '\u0671\u0644\u0644\u0651\u064E\u0647\u0650',
  '\u0671\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E\u0640\u0670\u0646\u0650',
  '\u0671\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650',
].join(' ')
const SIMPLE_BASMALAH = 'بسم الله الرحمن الرحيم'

/** Rebuilds the `surah|ayah|text` lines of the original file. */
const toLines = (all: GeneratedSurah[]) =>
  all.flatMap(({ ayahs }, s) => ayahs.map((text, a) => `${s + 1}|${a + 1}|${text}\n`)).join('')

/** The original file up to its notice, without parsing the ayah lines. */
const originalLines = (path: string) => {
  const source = read(path)
  return source.slice(0, source.indexOf('#')).trimEnd() + '\n'
}

describe('original files', () => {
  const { datasets } = json<{ datasets: Record<string, unknown>[] }>('manifest.json')

  it.each(datasets.map((d) => [d.dataset, d] as const))('%s matches its checksum', (_, d) => {
    const bytes = readFileSync(join(DATA_DIR, String(d.file)))
    expect(`sha256:${createHash('sha256').update(bytes).digest('hex')}`).toBe(d.source_checksum)
  })

  it.each(datasets.map((d) => [d.dataset, d] as const))('%s has complete provenance', (_, d) => {
    for (const field of ['provider', 'source', 'version', 'license', 'attribution', 'obtained']) {
      expect(d[field], field).toEqual(expect.stringMatching(/\S/))
    }
    for (const field of ['verbatim_redistribution_allowed', 'attribution_required']) {
      expect(d[field], field).toBeTypeOf('boolean')
    }
    expect(d.terms).toMatchObject({ source: expect.stringMatching(/^https:/), quotes: expect.any(Array) })
  })
})

describe('terms', () => {
  it('quotes the notice in the original files word for word', () => {
    const plain = (notice: string) => notice.replace(/[#\s]+/g, ' ')
    const { datasets } = json<{ datasets: { dataset: string; terms: { quotes: string[] } }[] }>('manifest.json')
    for (const [dataset, notice] of [
      ['quran-arabic-uthmani', surahs[0]!.notice],
      ['quran-arabic-simple-clean', search.notice],
    ] as const) {
      const { quotes } = datasets.find((d) => d.dataset === dataset)!.terms
      expect(quotes).toHaveLength(3)
      for (const quote of quotes) expect(plain(notice)).toContain(quote)
    }
  })
})

describe('generated checksums', () => {
  it('match every generated file', () => {
    const checksums = json<GeneratedChecksums>('checksums.json')
    const files = Object.values(checksums).flatMap((d) => Object.entries(d.files))
    expect(files).toHaveLength(118)
    for (const [path, checksum] of files) {
      expect(`sha256:${createHash('sha256').update(read(path)).digest('hex')}`, path).toBe(checksum)
    }
  })
})

describe('Arabic text', () => {
  it('has 114 surahs and 6,236 ayahs', () => {
    expect(surahs.map((s) => s.number)).toEqual(Array.from({ length: 114 }, (_, i) => i + 1))
    expect(surahs.flatMap((s) => s.ayahs)).toHaveLength(6236)
    expect(search.surahs.flatMap((s) => s.ayahs)).toHaveLength(6236)
  })

  it('has the ayah count given by the metadata in every surah', () => {
    const expected = metadata.surahs.map((s) => s.ayahCount)
    expect(surahs.map((s) => s.ayahs.length)).toEqual(expected)
    expect(search.surahs.map((s) => s.ayahs.length)).toEqual(expected)
  })

  // Compared with toBe on a boolean so that a failure does not print the whole text.
  it('reproduces the original files exactly', () => {
    expect(toLines(surahs) === originalLines('source/tanzil-uthmani.txt')).toBe(true)
    expect(toLines(search.surahs) === originalLines('source/tanzil-simple-clean.txt')).toBe(true)
  })

  it('carries the complete copyright notice in every file', () => {
    const uthmani = read('source/tanzil-uthmani.txt')
    expect(uthmani.slice(uthmani.indexOf('#')).trimEnd()).toBe(surahs[0]!.notice)
    expect(surahs.every((s) => s.notice === surahs[0]!.notice)).toBe(true)
    const simple = read('source/tanzil-simple-clean.txt')
    expect(simple.slice(simple.indexOf('#')).trimEnd()).toBe(search.notice)
  })

  it('contains no marks in the search text', () => {
    expect(search.surahs.flatMap((s) => s.ayahs).filter((t) => /[^\u0621-\u064A ]/.test(t))).toEqual([])
  })
})

describe('basmalah', () => {
  it('precedes ayah 1 in every surah except 1 and 9', () => {
    const without = (all: GeneratedSurah[]) => all.flatMap((s, i) => (s.basmalahLength === 0 ? [i + 1] : []))
    expect(without(surahs)).toEqual([1, 9])
    expect(without(search.surahs)).toEqual([1, 9])
  })

  it('ends at a word boundary, with text after it', () => {
    for (const { basmalahLength, ayahs } of [...surahs, ...search.surahs].filter((s) => s.basmalahLength > 0)) {
      expect(ayahs[0]!.slice(basmalahLength)).toMatch(/^ \S/)
    }
  })

  it('has the expected wording', () => {
    const wordings = (all: GeneratedSurah[]) =>
      new Set(all.filter((s) => s.basmalahLength > 0).map((s) => s.ayahs[0]!.slice(0, s.basmalahLength)))
    // Surahs 95 and 97 are written with a shadda on the first letter in the source.
    expect(wordings(surahs)).toEqual(new Set([BASMALAH, BASMALAH.replace('\u0628\u0650', '\u0628\u0651\u0650')]))
    expect(wordings(search.surahs)).toEqual(new Set([SIMPLE_BASMALAH]))
  })
})

describe('metadata', () => {
  it('states the reading tradition', () => {
    expect(metadata.readingTradition).toEqual({
      qiraah: 'Asim',
      riwayah: "Hafs 'an Asim",
      orthography: 'Uthmani',
      ayahNumbering: 'Kufan (6,236 ayahs)',
    })
  })

  it('states the origin of every classification', () => {
    for (const name of CLASSIFIED) {
      const classification = metadata.classifications[name]
      for (const field of ['source', 'sourceVersion', 'convention', 'note'] as const) {
        expect(classification[field], `${name}.${field}`).toMatch(/\S/)
      }
    }
  })

  const divisions: [string, AyahRef[], number][] = [
    ['juzs', metadata.juzs, 30],
    ['hizbQuarters', metadata.hizbQuarters, 240],
    ['manzils', metadata.manzils, 7],
    ['rukus', metadata.rukus, 556],
    ['pages', metadata.pages, 604],
    ['pages that are shown', pages.starts, 604],
    ['quarters that are shown', quarters, 240],
  ]
  const position = ({ surah, ayah }: AyahRef) => surah * 1000 + ayah
  const exists = ({ surah, ayah }: AyahRef) => surahs[surah - 1]?.ayahs[ayah - 1] !== undefined

  it.each(divisions)('%s start at 1:1 and advance through existing ayahs', (_, starts, count) => {
    expect(starts).toHaveLength(count)
    expect(starts[0]).toEqual({ surah: 1, ayah: 1 })
    expect(starts.every(exists)).toBe(true)
    expect(starts.every((ref, i) => i === 0 || position(ref) > position(starts[i - 1]!))).toBe(true)
  })

  it('has the sign of a quarter in the text at each quarter that does not begin with a surah', () => {
    const signed = surahs.flatMap((s) =>
      s.ayahs.flatMap((text, a) => (text.includes('\u06DE') ? [{ surah: s.number, ayah: a + 1 }] : [])),
    )
    expect(signed).toHaveLength(199)
    expect(quarters.filter(({ ayah }) => ayah > 1)).toEqual(signed)
  })

  it('shows Tanzil\'s juzs, and its quarters except one', () => {
    expect(quarters.filter((_, i) => i % 8 === 0)).toEqual(metadata.juzs)
    const different = quarters.flatMap((start, i) => (position(start) === position(metadata.hizbQuarters[i]!) ? [] : [i + 1]))
    expect(different).toEqual([106])
    expect(metadata.hizbQuarters[105]).toEqual({ surah: 15, ayah: 50 })
    expect(quarters[105]).toEqual({ surah: 15, ayah: 49 })
  })

  it('has a sajdah sign in the text at each of the 15 sajdahs', () => {
    expect(metadata.sajdahs).toHaveLength(15)
    const signed = surahs.flatMap((s) =>
      s.ayahs.flatMap((text, a) => (text.includes('\u06E9') ? [{ surah: s.number, ayah: a + 1 }] : [])),
    )
    expect(metadata.sajdahs.map(({ surah, ayah }) => ({ surah, ayah }))).toEqual(signed)
  })

  it('has unique revelation orders', () => {
    expect(new Set(metadata.surahs.map((s) => s.revelationOrder)).size).toBe(114)
  })
})

describe('search text', () => {
  it.each([
    ['العالمين', 61],
    ['الصلاة', 61],
    ['الكتاب', 162],
    ['الرحمن', 159],
  ])('finds %s in %i ayahs', (query, count) => {
    expect(search.surahs.flatMap((s) => s.ayahs).filter((text) => text.includes(query))).toHaveLength(count)
  })
})

describe('generator', () => {
  it('produces the committed files', async () => {
    const stale = [...(await buildData())].filter(([path, content]) => read(path) !== content).map(([path]) => path)
    expect(stale).toEqual([])
  })

  it.each([
    ['a missing ayah', '1|1|a\n1|3|b\n# notice'],
    ['a missing surah', '1|1|a\n3|1|b\n# notice'],
    ['an empty ayah', '1|1|\n# notice'],
    ['an unexpected line', '1|1|a\nb\n# notice'],
    ['a missing notice', '1|1|a\n'],
  ])('rejects %s', (_, source) => {
    expect(() => parseTanzilText(source)).toThrow()
  })
})
