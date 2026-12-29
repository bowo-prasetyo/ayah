import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { WordData, WordPart } from '../../src/types/words.ts'
import { basmalahLength, DATA_DIR } from './build.ts'
import { parseTanzilText } from './parse.ts'

export const WORDS_DIR = join(import.meta.dirname, '../../public/data/words')

/** The corpus writes Arabic with Latin characters ("extended Buckwalter transliteration"). */
const LETTERS: Record<string, string> = {
  "'": 'ء', '|': 'آ', '>': 'أ', '&': 'ؤ', '<': 'إ', '}': 'ئ', A: 'ا', b: 'ب', p: 'ة', t: 'ت', v: 'ث', j: 'ج', H: 'ح', x: 'خ',
  d: 'د', '*': 'ذ', r: 'ر', z: 'ز', s: 'س', $: 'ش', S: 'ص', D: 'ض', T: 'ط', Z: 'ظ', E: 'ع', g: 'غ', _: '\u0640', f: 'ف', q: 'ق',
  k: 'ك', l: 'ل', m: 'م', n: 'ن', h: 'ه', w: 'و', Y: 'ى', y: 'ي', '{': 'ٱ',
  F: '\u064B', N: '\u064C', K: '\u064D', a: '\u064E', u: '\u064F', i: '\u0650', '~': '\u0651', o: '\u0652', '^': '\u0653',
  '#': '\u0654', '`': '\u0670', ':': '\u06DC', '@': '\u06DF', '"': '\u06E0', '[': '\u06E2', ';': '\u06E3', ',': '\u06E5',
  '.': '\u06E6', '!': '\u06E8', '-': '\u06EA', '+': '\u06EB', '%': '\u06EC', ']': '\u06ED', ' ': ' ',
}

export function toArabic(text: string): string {
  return [...text]
    .map((character) => {
      const letter = LETTERS[character]
      if (!letter) throw new Error(`Unknown character "${character}" in "${text}"`)
      return letter
    })
    .join('')
}

/** In a root, the corpus writes "A" for a hamza. */
const rootToArabic = (root: string) => toArabic(root.replaceAll('A', '>'))
const lemmaToArabic = (lemma: string) => toArabic(lemma.replace(/2$/, '')) + (lemma.endsWith('2') ? '2' : '')

/**
 * Words that the corpus writes with one letter more than Tanzil 1.1. It is built on version 1.0.2.
 * Everything else must agree by the rules in `signsOf`.
 */
const OLDER_SPELLING: Record<string, [string, string]> = {
  '12:39:1': ['SaY`Hiba', 'Sa`Hiba'],
  '12:41:1': ['SaY`Hiba', 'Sa`Hiba'],
}

interface Segment {
  form: string
  tag: string
  features: string[]
  lemma?: string
  root?: string
}

/** Reads the file of the corpus: words[s][a][w] has the segments of a word. */
export function parseCorpus(source: string): { notice: string; words: Segment[][][][] } {
  const [notice, table, ...others] = source.split('LOCATION\tFORM\tTAG\tFEATURES\r\n')
  if (!notice || !table || others.length > 0) throw new Error('The corpus file has another structure')
  const words: Segment[][][][] = []
  for (const line of table.split('\r\n')) {
    if (line === '') continue
    const match = /^\((\d+):(\d+):(\d+):(\d+)\)\t([^\t]*)\t([A-Z]+)\t([^\t]+)$/.exec(line)
    if (!match) throw new Error(`Unexpected line in the corpus: ${line}`)
    const place = match.slice(1, 5).map(Number)
    let list: unknown[] = words
    for (const [depth, number] of place.entries()) {
      const isNew = number === list.length + 1 && place.slice(depth + 1).every((later) => later === 1)
      if (depth === 3 ? !isNew : !isNew && number !== list.length) throw new Error(`Out of order in the corpus: ${line}`)
      if (depth === 3) break
      if (isNew) list.push([])
      list = list[number - 1] as unknown[]
    }
    const segment: Segment = { form: match[5]!, tag: match[6]!, features: [] }
    for (const feature of match[7]!.split('|')) {
      if (feature.startsWith('ROOT:')) segment.root = feature.slice(5)
      else if (feature.startsWith('LEM:')) segment.lemma = feature.slice(4)
      else if (feature !== `POS:${segment.tag}`) segment.features.push(feature)
    }
    const older = OLDER_SPELLING[place.slice(0, 3).join(':')]
    if (older && segment.form === older[0]) segment.form = older[1]
    ;(list as Segment[]).push(segment)
  }
  return { notice: notice.replaceAll('\r\n', '\n').trimEnd(), words }
}

interface Sign {
  /** Without the differences between the two ways of writing. */
  sign: string
  /** Where it is in the text. */
  at: number
}

/**
 * The signs of a word in the form in which both texts agree. The corpus leaves out the connecting line
 * (tatweel) and writes a hamza above it as a letter of its own, and a small yeh above it as an ordinary small yeh.
 */
function signsOf(text: string): Sign[] {
  const signs: Sign[] = []
  for (const [at, character] of [...text].entries()) {
    if (character === '\u0640') continue
    const isAboveLine = character === '\u0654' && text[at - 1] === '\u0640'
    signs.push({ sign: isAboveLine ? 'ء' : character === '\u06E7' ? '\u06E6' : character, at: isAboveLine ? at - 1 : at })
  }
  return signs
}

const isLetter = (character: string) => /[\p{L} ]/u.test(character) && character !== '\u06E5' && character !== '\u06E6'

/** The signs by letter. The order of the marks on one letter has no meaning. */
function lettersOf(signs: Sign[]): Sign[][] {
  const letters: Sign[][] = []
  for (const sign of signs) {
    if (isLetter(sign.sign)) letters.push([sign])
    else if (letters.length > 0) letters.at(-1)!.push(sign)
    else throw new Error('A word begins with a mark')
  }
  return letters
}
const compare = (letters: Sign[][]) => letters.map((signs) => signs.map(({ sign }) => sign).sort().join('')).join('|')

/** How many characters of the word in Tanzil's text belong to each segment. */
export function divide(word: string, segments: string[]): number[] {
  const forms = segments.map(toArabic)
  const letters = lettersOf(signsOf(word))
  if (compare(letters) !== compare(lettersOf(signsOf(forms.join(''))))) {
    throw new Error(`"${word}" is another word in the corpus: "${forms.join('')}"`)
  }
  let before = 0
  const starts = forms.map((form, index) => {
    const signs = signsOf(form)
    const first = signs[0]?.sign
    const start =
      index === 0 ? 0
      : first === undefined ? undefined
      : isLetter(first) ? letters[before]![0]!.at
      : letters[before - 1]!.find(({ sign }) => sign === first)!.at
    before += signs.filter(({ sign }) => isLetter(sign)).length
    return start
  })
  const ends = starts.map((_, index) => starts.slice(index + 1).find((start) => start !== undefined) ?? word.length)
  const lengths = starts.map((start, index) => (start === undefined ? 0 : ends[index]! - start))
  if (lengths.some((length) => length < 0) || lengths.reduce((sum, length) => sum + length, 0) !== word.length) {
    throw new Error(`"${word}" could not be divided`)
  }
  return lengths
}

/** The words of an ayah without pause signs, the sign ۞, and spaces. */
export const wordsOf = (ayah: string) => ayah.replace(/[\u06D6-\u06DB\u06DE\u06E9]/g, '').split(' ').filter((word) => /\p{L}/u.test(word))

/** Gives every different value a number. */
function numbering<T>() {
  const numbers = new Map<string, number>()
  const values: T[] = []
  return {
    values,
    of(value: T): number {
      const key = JSON.stringify(value)
      if (!numbers.has(key)) numbers.set(key, values.push(value) - 1)
      return numbers.get(key)!
    },
  }
}

export function buildWordData(corpus: ReturnType<typeof parseCorpus>, ayahsOf: string[][], notice: string): WordData {
  const roots = numbering<string>()
  const lemmas = numbering<string>()
  const analyses = numbering<WordPart[]>()
  if (corpus.words.length !== ayahsOf.length) throw new Error('The corpus has another number of surahs')
  const surahs = ayahsOf.map((ayahs, s) => {
    if (corpus.words[s]!.length !== ayahs.length) throw new Error(`Surah ${s + 1}: the corpus has another number of ayahs`)
    return ayahs.map((text, a) => {
      const ours = wordsOf(text)
      const numbers = corpus.words[s]![a]!.map((segments, w) => {
        const place = `${s + 1}:${a + 1}:${w + 1}`
        const forms = segments.map(({ form }) => form)
        const letterCount = (word: string) => signsOf(word).filter(({ sign }) => isLetter(sign) && sign !== ' ').length
        // The corpus counts a few pairs of words as one.
        let word = ours.shift() ?? ''
        while (letterCount(word) < letterCount(toArabic(forms.join(''))) && ours.length > 0) word += ` ${ours.shift()}`
        if (word.includes(' ') && !forms.join('').includes(' ')) forms[1] = ` ${forms[1]}`
        try {
          const lengths = divide(word, forms)
          return analyses.of(
            segments.map(({ tag, features, lemma, root }, i) => ({
              length: lengths[i]!,
              tag,
              features,
              ...(lemma !== undefined && { lemma: lemmas.of(lemmaToArabic(lemma)) }),
              ...(root !== undefined && { root: roots.of(rootToArabic(root)) }),
            })),
          )
        } catch (error) {
          throw new Error(`${place}: ${(error as Error).message}`)
        }
      })
      if (ours.length > 0) throw new Error(`${s + 1}:${a + 1}: the corpus has fewer words`)
      return numbers
    })
  })
  return { notice, roots: roots.values, lemmas: lemmas.values, analyses: analyses.values, surahs }
}

const sha256 = (content: string | Uint8Array) => `sha256:${createHash('sha256').update(content).digest('hex')}`

/** Returns the content of every generated file, keyed by its path relative to WORDS_DIR. */
export async function buildWords(): Promise<Map<string, string>> {
  const manifest = JSON.parse(await readFile(join(WORDS_DIR, 'manifest.json'), 'utf8')) as {
    dataset: string
    file: string
    source_checksum: string
    changes_notice: string
  }
  const source = await readFile(join(WORDS_DIR, manifest.file), 'latin1')
  const checksum = sha256(await readFile(join(WORDS_DIR, manifest.file)))
  if (checksum !== manifest.source_checksum) {
    throw new Error(`${manifest.file} does not match its checksum.\n  expected ${manifest.source_checksum}\n  actual   ${checksum}`)
  }
  const corpus = parseCorpus(source)
  const text = parseTanzilText(await readFile(join(DATA_DIR, 'source/tanzil-uthmani.txt'), 'utf8'))
  const ayahs = text.surahs.map((surah, i) => {
    const length = basmalahLength(text, i + 1)
    return length === 0 ? surah : [surah[0]!.slice(length + 1), ...surah.slice(1)]
  })
  const data = buildWordData(corpus, ayahs, `${corpus.notice}\n\n${manifest.changes_notice}`)
  // Not indented: the file has about 80,000 numbers.
  const content = `${JSON.stringify(data)}\n`
  return new Map([
    ['words.json', content],
    ['checksums.json', `${JSON.stringify({ [manifest.dataset]: { sourceChecksum: checksum, files: { 'words.json': sha256(content) } } }, null, 1)}\n`],
  ])
}
