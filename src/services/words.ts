import type { AyahRef } from '../types/quran.ts'
import type { WordData, WordPart } from '../types/words.ts'

/** A word of an ayah, as the corpus counts words. A few contain a space. */
export interface Word {
  /** Where it is in the text of the ayah, without the basmalah above a surah. */
  start: number
  end: number
  parts: (WordPart & { text: string })[]
}

/** Divides the text of an ayah into its words. The text itself is not changed. */
export function wordsIn(text: string, { surah, ayah }: AyahRef, { surahs, analyses }: WordData): Word[] {
  const isLetter = /\p{L}/u
  // Showing a wrong analysis would be worse than showing none.
  const mismatch = () => new Error(`The word data does not fit the text of ${surah}:${ayah}`)
  let at = 0
  const words = surahs[surah - 1]![ayah - 1]!.map((number) => {
    // Between two words, there are spaces and signs, but no letters.
    while (at < text.length && !isLetter.test(text[at]!)) at++
    const start = at
    const parts = analyses[number]!.map((part) => ({ ...part, text: text.slice(at, (at += part.length)) }))
    if (at > text.length) throw mismatch()
    return { start, end: at, parts }
  })
  if (isLetter.test(text.slice(at))) throw mismatch()
  return words
}

/** The names that the corpus gives to its codes: https://corpus.quran.com/documentation/tagset.jsp */
const TAGS: Record<string, string> = {
  N: 'Noun',
  PN: 'Proper noun',
  ADJ: 'Adjective',
  IMPN: 'Imperative verbal noun',
  PRON: 'Personal pronoun',
  DEM: 'Demonstrative pronoun',
  REL: 'Relative pronoun',
  T: 'Time adverb',
  LOC: 'Location adverb',
  V: 'Verb',
  DET: 'Article “the”',
  P: 'Preposition',
  EMPH: 'Emphatic particle',
  IMPV: 'Imperative particle',
  PRP: 'Particle of purpose',
  CONJ: 'Coordinating conjunction',
  SUB: 'Subordinating conjunction',
  ACC: 'Accusative particle',
  AMD: 'Amendment particle',
  ANS: 'Answer particle',
  AVR: 'Aversion particle',
  CAUS: 'Particle of cause',
  CERT: 'Particle of certainty',
  CIRC: 'Circumstantial particle',
  COM: 'Comitative particle',
  COND: 'Conditional particle',
  EQ: 'Equalization particle',
  EXH: 'Exhortation particle',
  EXL: 'Explanation particle',
  EXP: 'Exceptive particle',
  FUT: 'Future particle',
  INC: 'Inceptive particle',
  INT: 'Particle of interpretation',
  INTG: 'Interrogative particle',
  NEG: 'Negative particle',
  PREV: 'Preventive particle',
  PRO: 'Prohibition particle',
  REM: 'Resumption particle',
  RES: 'Restriction particle',
  RET: 'Retraction particle',
  RSLT: 'Result particle',
  SUP: 'Supplemental particle',
  SUR: 'Surprise particle',
  VOC: 'Vocative particle',
  INL: 'Quranic initials',
}

/** https://corpus.quran.com/documentation/morphologicalfeatures.jsp */
const FEATURES: Record<string, string> = {
  PERF: 'perfect',
  IMPF: 'imperfect',
  IMPV: 'imperative',
  'MOOD:SUBJ': 'subjunctive',
  'MOOD:JUS': 'jussive',
  PASS: 'passive',
  'ACT PCPL': 'active participle',
  'PASS PCPL': 'passive participle',
  VN: 'verbal noun',
  INDEF: 'indefinite',
  NOM: 'nominative',
  ACC: 'accusative',
  GEN: 'genitive',
  'SP:kaAn': 'of the group of كَانَ',
  'SP:kaAd': 'of the group of كَادَ',
  'SP:<in~': 'of the group of إِنَّ',
}
const PERSONS: Record<string, string> = { 1: 'first person', 2: 'second person', 3: 'third person' }
const GENDERS: Record<string, string> = { M: 'masculine', F: 'feminine' }
const NUMBERS: Record<string, string> = { S: 'singular', D: 'dual', P: 'plural' }
/** What the name of the part of speech already says, or the text of the part shows. */
const SHOWN = /^(STEM|PREFIX|SUFFIX|\+VOC|\+n:EMPH|(Al|bi|ka|ta|sa|ya|ha)\+|[wflA]:[A-Z]+\+)$/

function nameOf(feature: string): string[] {
  const name = FEATURES[feature]
  if (name) return [name]
  if (SHOWN.test(feature)) return []
  const form = /^\(([IVX]+)\)$/.exec(feature)
  if (form) return [`form ${form[1]}`]
  const [match, person, gender, number] = /^(?:PRON:)?([123])?([MF])?([SDP])?$/.exec(feature) ?? []
  if (!match) throw new Error(`Unknown feature "${feature}"`)
  return [PERSONS[person!], GENDERS[gender!], NUMBERS[number!]].filter((name) => name !== undefined)
}

export function describePart({ tag, features }: Pick<WordPart, 'tag' | 'features'>): { name: string; details: string[] } {
  const name = TAGS[tag]
  if (!name) throw new Error(`Unknown part of speech "${tag}"`)
  // A participle has two codes.
  const joined = features.includes('PCPL')
    ? features.flatMap((feature) => (feature === 'PCPL' ? [] : feature === 'ACT' || feature === 'PASS' ? [`${feature} PCPL`] : [feature]))
    : features
  // The corpus leaves out what is usual.
  const unmarked = [
    ...(tag === 'V' && !features.some((feature) => feature.startsWith('(')) ? ['form I'] : []),
    ...(features.includes('IMPF') && !features.some((feature) => feature.startsWith('MOOD:')) ? ['indicative'] : []),
  ]
  return { name, details: [...joined.flatMap(nameOf), ...unmarked] }
}

/** The letters of a root with spaces between them, as roots are usually written. */
export const spacedRoot = (root: string) => [...root].join(' ')

/**
 * A dictionary form for display. The corpus writes some with the doubled first letter that they have after the
 * article, and marks the second of two equal ones with "2".
 */
export const lemmaName = (lemma: string) => lemma.replace(/^(.[\u064E-\u0650]?)\u0651/u, '$1').replace(/2$/, ' (2)')

export interface RootInfo {
  /** Its number in the data. */
  number: number
  /** How many words have it. */
  count: number
}

/** All roots in the order of the alphabet. */
export function listRoots({ roots, surahs, analyses }: WordData): (RootInfo & { root: string })[] {
  const counts = new Array<number>(roots.length).fill(0)
  const rootsOf = analyses.map((parts) => [...new Set(parts.flatMap(({ root }) => (root === undefined ? [] : [root])))])
  for (const number of surahs.flat(2)) for (const root of rootsOf[number]!) counts[root]!++
  return roots
    .map((root, number) => ({ root, number, count: counts[number]! }))
    .sort((a, b) => a.root.localeCompare(b.root, 'ar'))
}

/** Makes what was typed, or a root, comparable: without marks and spaces, and with one form for alif and hamza. */
const plain = (text: string) =>
  text
    .normalize('NFC')
    .replace(/[أإآٱءؤئ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/[^\p{L}]/gu, '')

export function filterRoots<T extends { root: string }>(roots: T[], query: string): T[] {
  const wanted = plain(query)
  return wanted ? roots.filter(({ root }) => plain(root).startsWith(wanted)) : roots
}

export interface RootUse extends AyahRef {
  /** The numbers of the words in the ayah that have the root, from 0. */
  words: number[]
}

/** The dictionary forms of a root with the number of their words, the most frequent first. */
export function formsOf(root: number, { surahs, analyses, lemmas }: WordData): { name: string; count: number }[] {
  const counts = new Map<string, number>()
  const names = analyses.map((parts) => parts.flatMap((part) => (part.root === root && part.lemma !== undefined ? [lemmaName(lemmas[part.lemma]!)] : [])))
  for (const number of surahs.flat(2)) for (const name of names[number]!) counts.set(name, (counts.get(name) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
}

/** The ayahs with a root, or with one of its dictionary forms, in the order of the Qur'an. */
export function findRoot(root: number, form: string, { surahs, analyses, lemmas }: WordData): RootUse[] {
  const wanted = analyses.map((parts) =>
    parts.some((part) => part.root === root && (!form || (part.lemma !== undefined && lemmaName(lemmas[part.lemma]!) === form))),
  )
  return surahs.flatMap((ayahs, s) =>
    ayahs.flatMap((numbers, a) => {
      const words = numbers.flatMap((number, word) => (wanted[number] ? [word] : []))
      return words.length > 0 ? [{ surah: s + 1, ayah: a + 1, words }] : []
    }),
  )
}
