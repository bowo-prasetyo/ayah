import { describe, expect, it } from 'vitest'
import { describePart, filterRoots, findRoot, formsOf, lemmaName, listRoots, spacedRoot, wordsIn } from '../../src/services/words.ts'
import type { WordData } from '../../src/types/words.ts'

const part = (length: number, root?: number, lemma?: number) => ({ length, tag: 'N', features: ['STEM'], ...(root !== undefined && { root }), ...(lemma !== undefined && { lemma }) })
const data: WordData = {
  notice: '',
  roots: ['رحم', 'أمن'],
  lemmas: ['رَّحْمَة', 'رَحْمَة', 'رَحِم', 'أَمْن'],
  analyses: [[part(1), part(2, 0, 0)], [part(3, 0, 1)], [part(3, 0, 2)], [part(5, 1, 3)]],
  surahs: [[[0, 1], [3]], [[2, 2]]],
}

describe('words', () => {
  it('are found between spaces and signs', () => {
    const words = wordsIn('۞ ابج ۖ دهو', { surah: 1, ayah: 1 }, data)
    expect(words.map(({ start, end, parts }) => [start, end, parts.map(({ text }) => text)])).toEqual([
      [2, 5, ['ا', 'بج']],
      [8, 11, ['دهو']],
    ])
  })

  it.each([
    ['too few words', 'ابج'],
    ['a word that is too short', '۞ ابج ۖ ده'],
    ['no text', ''],
    ['too many words', '۞ ابج ۖ دهو ز'],
  ])('refuses data that does not fit the text: %s', (_, text) => {
    expect(() => wordsIn(text, { surah: 1, ayah: 1 }, data)).toThrow('does not fit the text of 1:1')
  })

  it('are described with the names of the corpus', () => {
    const describe = (tag: string, ...features: string[]) => describePart({ tag, features })
    expect(describe('V', 'STEM', 'IMPF', '1P')).toEqual({ name: 'Verb', details: ['imperfect', 'first person', 'plural', 'form I', 'indicative'] })
    expect(describe('V', 'STEM', 'IMPF', '(IV)', 'MOOD:JUS', '3MS').details).toEqual(['imperfect', 'form IV', 'jussive', 'third person', 'masculine', 'singular'])
    expect(describe('N', 'STEM', 'ACT', 'PCPL', 'MP', 'GEN').details).toEqual(['active participle', 'masculine', 'plural', 'genitive'])
    expect(describe('PRON', 'SUFFIX', 'PRON:2D').details).toEqual(['second person', 'dual'])
    expect(describe('CONJ', 'PREFIX', 'w:CONJ+').details).toEqual([])
    expect(() => describe('N', 'NEW')).toThrow('NEW')
    expect(() => describe('NEW')).toThrow('NEW')
  })
})

describe('roots', () => {
  it('are listed with the number of their words', () => {
    expect(listRoots(data).map(({ root, count }) => [root, count])).toEqual([['أمن', 1], ['رحم', 4]])
    expect(spacedRoot('رحم')).toBe('ر ح م')
  })

  it('are found with or without spaces, hamza and marks', () => {
    const roots = [{ root: 'أمن' }, { root: 'رحم' }, { root: 'شيأ' }]
    const find = (query: string) => filterRoots(roots, query).map(({ root }) => root)
    expect(find('ر ح م')).toEqual(['رحم'])
    expect(find('رَحِم')).toEqual(['رحم'])
    expect(find('امن')).toEqual(['أمن'])
    expect(find('شیء')).toEqual(['شيأ'])
    expect(find('ح')).toEqual([])
    expect(find(' ')).toHaveLength(3)
  })

  it('have dictionary forms, which can limit the ayahs', () => {
    // The first letter is doubled only after the article.
    expect(formsOf(0, data)).toEqual([{ name: 'رَحْمَة', count: 2 }, { name: 'رَحِم', count: 2 }])
    expect(lemmaName('عَاد2')).toBe('عَاد (2)')
    expect(findRoot(0, '', data)).toEqual([{ surah: 1, ayah: 1, words: [0, 1] }, { surah: 2, ayah: 1, words: [0, 1] }])
    expect(findRoot(0, 'رَحِم', data)).toEqual([{ surah: 2, ayah: 1, words: [0, 1] }])
    expect(findRoot(0, 'x', data)).toEqual([])
  })
})
