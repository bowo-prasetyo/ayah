import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { divide, parseCorpus, toArabic } from '../../scripts/generate-data/words.ts'
import { splitBasmalah } from '../../src/services/surah-text.ts'
import { describePart, findRoot, listRoots, wordsIn } from '../../src/services/words.ts'
import type { SurahFile } from '../../src/types/quran.ts'
import type { WordData } from '../../src/types/words.ts'

const folder = 'public/data/words'
const data = JSON.parse(readFileSync(`${folder}/words.json`, 'utf8')) as WordData
const bytes = readFileSync(`${folder}/source/quranic-corpus-morphology-0.4.txt`)
const lines = bytes.toString('latin1').split('\r\n').filter((line) => line.startsWith('('))
const ayahs = Array.from({ length: 114 }, (_, i) =>
  splitBasmalah(JSON.parse(readFileSync(`public/data/quran/surahs/${String(i + 1).padStart(3, '0')}.json`, 'utf8')) as SurahFile).ayahs,
)
const words = ayahs.map((texts, s) => texts.map((text, a) => wordsIn(text, { surah: s + 1, ayah: a + 1 }, data)))

describe('word data', () => {
  it('comes from the original file, and carries its notice', () => {
    expect(createHash('sha256').update(bytes).digest('hex')).toBe('a1d12923815341face765083805d2148ed2d9f5cc3f7d6665219d887675d8c46')
    expect(data.notice).toContain('Copyright (C) 2011 Kais Dukes')
    expect(data.notice).toContain('CHANGING IT IS NOT ALLOWED')
    expect(data.notice).toContain('Arranged for Ayah in another format')
  })

  it('has everything that the original file has, in the same order', () => {
    // Read here without the generator.
    const expected = lines.map((line) => {
      const [, , tag, features] = line.split('\t')
      const codes = features!.split('|').filter((code) => code !== `POS:${tag}`)
      return [tag, codes.filter((code) => !/^(ROOT|LEM):/.test(code)), codes.some((code) => code.startsWith('ROOT:')), codes.some((code) => code.startsWith('LEM:'))]
    })
    const parts = words.flat(3).flatMap((word) => word.parts)
    expect(parts.map(({ tag, features, root, lemma }) => [tag, features, root !== undefined, lemma !== undefined])).toEqual(expected)
  })

  it('covers every letter of the text, and nothing between the words', () => {
    for (const [s, texts] of ayahs.entries()) {
      for (const [a, text] of texts.entries()) {
        let end = 0
        for (const word of words[s]![a]!) {
          expect(text.slice(end, word.start)).not.toMatch(/\p{L}/u)
          expect(word.parts.map((part) => part.text).join('')).toBe(text.slice(word.start, word.end))
          expect(text.slice(word.end, word.end + 1)).toMatch(/^( |[\u06D6-\u06DB])?$/)
          end = word.end
        }
        expect(text.slice(end)).not.toMatch(/\p{L}/u)
      }
    }
    // The four pairs that the corpus counts as one word.
    expect(words.flat(2).filter((word) => word.parts.some(({ text }) => text.includes(' ')))).toHaveLength(4)
  })

  it('has a name for every code', () => {
    for (const parts of data.analyses) for (const part of parts) expect(describePart(part).name).not.toBe('')
  })

  it('counts the words of a root as the website of the corpus does', () => {
    const counts = new Map(listRoots(data).map(({ root, count }) => [root, count]))
    expect(counts.size).toBe(1642)
    const known = { أله: 2851, قول: 1722, علم: 854, شيأ: 519, رحم: 339, كتب: 319, صوم: 14 }
    for (const [root, count] of Object.entries(known)) {
      expect(counts.get(root)).toBe(count)
      expect(findRoot(data.roots.indexOf(root), '', data).flatMap((use) => use.words)).toHaveLength(count)
    }
  })
})

describe('the generator', () => {
  // From Tanzil's text, because typed marks can have another order.
  const [rahman, akhira] = [ayahs[0]![2]!.split(' ')[0]!, ayahs[1]![3]!.split(' ')[9]!]
  const forms = ['wa', 'bi', '{lo', "'aAxirapi"]

  it('divides words that are written in the two known ways', () => {
    expect(divide(rahman, ['{l', 'r~aHoma`ni'])).toEqual([2, 11])
    const lengths = divide(akhira, forms)
    expect(akhira).toContain('\u0640\u0654')
    expect(lengths).toHaveLength(4)
    expect(akhira.slice(-lengths[3]!)).toMatch(/^\u0640\u0654/)
    expect(divide('رَب', ['rab', ''])).toEqual([3, 0])
  })

  it('refuses every other difference', () => {
    expect(() => divide(rahman, ['{l', 'r~aHoma`nu'])).toThrow(/another word/)
    expect(() => divide(akhira, forms.slice(1))).toThrow(/another word/)
    expect(() => divide('رَب', ['raby'])).toThrow(/another word/)
    expect(() => divide('أَحَد', ['AaHad'])).toThrow(/another word/)
    expect(() => toArabic('ab?')).toThrow(/Unknown character/)
  })

  it('refuses a file with missing or unknown lines', () => {
    const head = '# notice\r\nLOCATION\tFORM\tTAG\tFEATURES\r\n'
    const line = (place: string) => `(${place})\tbi\tP\tPREFIX|bi+\r\n`
    expect(parseCorpus(head + line('1:1:1:1') + line('1:1:1:2') + line('1:2:1:1') + line('2:1:1:1')).words).toHaveLength(2)
    for (const lines of [['1:1:2:1'], ['1:1:1:1', '1:1:1:3'], ['1:1:1:1', '1:2:2:1'], ['1:1:1:1', '1:1:1:1']]) {
      expect(() => parseCorpus(head + lines.map(line).join(''))).toThrow(/Out of order/)
    }
    expect(() => parseCorpus(`${head}(1:1:1:1) bi P`)).toThrow(/Unexpected line/)
    expect(() => parseCorpus(line('1:1:1:1'))).toThrow(/another structure/)
  })
})
