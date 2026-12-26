export interface QuranText {
  /** The provider's copyright notice, exactly as distributed. */
  notice: string
  /** surahs[s][a] is the text of ayah a + 1 of surah s + 1, exactly as distributed. */
  surahs: string[][]
}

export interface AyahRef {
  surah: number
  ayah: number
}

export interface SurahInfo {
  number: number
  name: string
  transliteration: string
  englishName: string
  revelationType: 'Meccan' | 'Medinan'
  revelationOrder: number
  ayahCount: number
  rukuCount: number
}

/** Where a classification comes from. None of them is universally agreed. */
export interface Classification {
  source: string
  sourceVersion: string
  convention: string
  note: string
}

export const CLASSIFIED = ['revelation', 'juzs', 'hizbQuarters', 'manzils', 'rukus', 'pages', 'sajdahs'] as const

export interface QuranMetadata {
  notice: string
  surahs: SurahInfo[]
  /** Each entry is the first ayah of that division; the index is its number minus one. */
  juzs: AyahRef[]
  hizbQuarters: AyahRef[]
  manzils: AyahRef[]
  rukus: AyahRef[]
  pages: AyahRef[]
  /**
   * The provider's label is not a ruling: schools of law differ on the number of sajdahs and
   * on whether they are obligatory.
   */
  sajdahs: (AyahRef & { tanzilClassification: 'recommended' | 'obligatory' })[]
}

/** Parses Tanzil's "Text (with aya numbers)" format: `surah|ayah|text` lines, then a `#` notice. */
export function parseTanzilText(source: string): QuranText {
  const surahs: string[][] = []
  const notice: string[] = []

  for (const [index, line] of source.split('\n').entries()) {
    if (line === '') continue
    if (line.startsWith('#')) {
      notice.push(line)
      continue
    }
    const match = /^(\d+)\|(\d+)\|(.+)$/.exec(line)
    if (!match) throw new Error(`Line ${index + 1}: unexpected content`)
    const surah = Number(match[1])
    const ayah = Number(match[2])

    if (surah === surahs.length + 1 && ayah === 1) surahs.push([])
    const current = surahs.at(-1)
    if (!current || surah !== surahs.length || ayah !== current.length + 1) {
      throw new Error(`Line ${index + 1}: ayah ${surah}:${ayah} is out of order`)
    }
    current.push(match[3]!)
  }

  if (notice.length === 0) throw new Error('The copyright notice is missing')
  return { notice: notice.join('\n'), surahs }
}

type Attributes = Record<string, string>

/** The complete structure of Tanzil's metadata file. Anything else is rejected. */
const SECTIONS = {
  suras: { item: 'sura', count: 114, attributes: ['index', 'ayas', 'start', 'name', 'tname', 'ename', 'type', 'order', 'rukus'] },
  juzs: { item: 'juz', count: 30, attributes: ['index', 'sura', 'aya'] },
  hizbs: { item: 'quarter', count: 240, attributes: ['index', 'sura', 'aya'] },
  manzils: { item: 'manzil', count: 7, attributes: ['index', 'sura', 'aya'] },
  rukus: { item: 'ruku', count: 556, attributes: ['index', 'sura', 'aya'] },
  pages: { item: 'page', count: 604, attributes: ['index', 'sura', 'aya'] },
  sajdas: { item: 'sajda', count: 15, attributes: ['index', 'sura', 'aya', 'type'] },
} as const

type Section = keyof typeof SECTIONS

function readAttributes(source: string, tag: string, allowed: readonly string[]): Attributes {
  const attributes: Attributes = {}
  for (const [, name, value] of source.matchAll(/([\w-]+)="([^"]*)"/g)) {
    if (Object.hasOwn(attributes, name!)) throw new Error(`<${tag}>: duplicate attribute "${name}"`)
    if (!allowed.includes(name!)) throw new Error(`<${tag}>: unexpected attribute "${name}"`)
    attributes[name!] = value!
  }
  return attributes
}

/**
 * Reads Tanzil's metadata file and nothing else. It is deliberately not a general XML parser:
 * comments, entities, single quotes, text content and unknown elements are errors.
 */
function readMetadataFile(xml: string): { root: Attributes; sections: Record<Section, Attributes[]> } {
  const token = /\s*(?:<\?xml version="1\.0" encoding="utf-8" \?>|<(\/?)([a-z]+)((?:\s+[\w-]+="[^"<>&]*")*)\s*(\/?)>)/y
  let root: Attributes | undefined
  const sections: Partial<Record<Section, Attributes[]>> = {}
  let open: Section | undefined
  let finished = false

  const end = xml.trimEnd().length
  while (token.lastIndex < end) {
    const position = token.lastIndex
    const match = token.exec(xml)
    if (!match) throw new Error(`Metadata: unexpected content at character ${position}`)
    const [, closing, tag, attributes = '', selfClosing] = match
    if (!tag) {
      if (position !== 0) throw new Error('Metadata: misplaced XML declaration')
      continue
    }
    const misplaced = new Error(`Metadata: misplaced <${closing}${tag}>`)
    if (finished) throw misplaced

    if (closing) {
      if (attributes || selfClosing) throw misplaced
      if (open === tag) open = undefined
      else if (tag === 'quran' && root && !open) finished = true
      else throw misplaced
    } else if (tag === 'quran') {
      if (root || selfClosing) throw misplaced
      root = readAttributes(attributes, tag, ['type', 'version', 'copyright', 'license'])
    } else if (open) {
      if (tag !== SECTIONS[open].item || !selfClosing) throw misplaced
      sections[open]!.push(readAttributes(attributes, tag, SECTIONS[open].attributes))
    } else {
      if (!root || !Object.hasOwn(SECTIONS, tag) || selfClosing || sections[tag as Section]) throw misplaced
      readAttributes(attributes, tag, ['alias'])
      open = tag as Section
      sections[open] = []
    }
  }

  if (!root || !finished) throw new Error('Metadata: the file is incomplete')
  for (const [section, { item, count }] of Object.entries(SECTIONS)) {
    const found = sections[section as Section]?.length ?? 0
    if (found !== count) throw new Error(`Metadata: expected ${count} <${item}> elements, found ${found}`)
  }
  return { root, sections: sections as Record<Section, Attributes[]> }
}

function text(attributes: Attributes, name: string): string {
  const value = attributes[name]
  if (!value) throw new Error(`Metadata attribute "${name}" is missing`)
  return value
}

function integer(attributes: Attributes, name: string): number {
  const value = text(attributes, name)
  if (!/^\d+$/.test(value)) throw new Error(`Metadata attribute "${name}" is not an integer`)
  return Number(value)
}

function oneOf<T extends string>(attributes: Attributes, name: string, allowed: readonly T[]): T {
  const value = text(attributes, name)
  const found = allowed.find((option) => option === value)
  if (!found) throw new Error(`Metadata attribute "${name}" has unexpected value "${value}"`)
  return found
}

export function parseTanzilMetadata(xml: string): QuranMetadata {
  const { root, sections } = readMetadataFile(xml)

  const indexed = (section: Section): Attributes[] => {
    sections[section].forEach((element, i) => {
      if (integer(element, 'index') !== i + 1) {
        throw new Error(`<${SECTIONS[section].item}> ${i + 1} is out of order`)
      }
    })
    return sections[section]
  }

  // `start` is the number of ayahs before the surah, so it confirms the ayah counts.
  let ayahsBefore = 0
  for (const surah of indexed('suras')) {
    if (integer(surah, 'start') !== ayahsBefore) {
      throw new Error(`Surah ${text(surah, 'index')}: "start" does not match the preceding ayah counts`)
    }
    ayahsBefore += integer(surah, 'ayas')
  }

  const ref = (a: Attributes): AyahRef => ({ surah: integer(a, 'sura'), ayah: integer(a, 'aya') })

  return {
    notice: `Quran metadata ${text(root, 'version')}, copyright ${text(root, 'copyright')}, license: ${text(root, 'license')}. Source: https://tanzil.net/`,
    surahs: indexed('suras').map((a) => ({
      number: integer(a, 'index'),
      name: text(a, 'name'),
      transliteration: text(a, 'tname'),
      englishName: text(a, 'ename'),
      revelationType: oneOf(a, 'type', ['Meccan', 'Medinan']),
      revelationOrder: integer(a, 'order'),
      ayahCount: integer(a, 'ayas'),
      rukuCount: integer(a, 'rukus'),
    })),
    juzs: indexed('juzs').map(ref),
    hizbQuarters: indexed('hizbs').map(ref),
    manzils: indexed('manzils').map(ref),
    rukus: indexed('rukus').map(ref),
    pages: indexed('pages').map(ref),
    sajdahs: indexed('sajdas').map((a) => ({
      ...ref(a),
      tanzilClassification: oneOf(a, 'type', ['recommended', 'obligatory']),
    })),
  }
}
