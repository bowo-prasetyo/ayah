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

/** Reads the flat, attribute-only elements of Tanzil's metadata file. It is not a general XML parser. */
function readElements(xml: string, tag: string): Attributes[] {
  return [...xml.matchAll(new RegExp(`<${tag}\\s([^>]*?)/?>`, 'g'))].map((element) =>
    Object.fromEntries(
      [...element[1]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => {
        if (a[2]!.includes('&')) throw new Error(`<${tag}>: XML entities are not supported`)
        return [a[1]!, a[2]!]
      }),
    ),
  )
}

function text(attributes: Attributes, name: string): string {
  const value = attributes[name]
  if (!value) throw new Error(`Metadata attribute "${name}" is missing`)
  return value
}

function integer(attributes: Attributes, name: string): number {
  const value = Number(text(attributes, name))
  if (!Number.isInteger(value)) throw new Error(`Metadata attribute "${name}" is not an integer`)
  return value
}

function oneOf<T extends string>(attributes: Attributes, name: string, allowed: readonly T[]): T {
  const value = text(attributes, name)
  const found = allowed.find((option) => option === value)
  if (!found) throw new Error(`Metadata attribute "${name}" has unexpected value "${value}"`)
  return found
}

export function parseTanzilMetadata(xml: string): QuranMetadata {
  const root = readElements(xml, 'quran')[0]
  if (!root) throw new Error('The <quran> element is missing')

  const indexed = (tag: string): Attributes[] => {
    const elements = readElements(xml, tag)
    elements.forEach((element, i) => {
      if (integer(element, 'index') !== i + 1) throw new Error(`<${tag}> ${i + 1} is out of order`)
    })
    return elements
  }
  const ref = (a: Attributes): AyahRef => ({ surah: integer(a, 'sura'), ayah: integer(a, 'aya') })

  return {
    notice: `Quran metadata ${text(root, 'version')}, copyright ${text(root, 'copyright')}, license: ${text(root, 'license')}. Source: https://tanzil.net/`,
    surahs: indexed('sura').map((a) => ({
      number: integer(a, 'index'),
      name: text(a, 'name'),
      transliteration: text(a, 'tname'),
      englishName: text(a, 'ename'),
      revelationType: oneOf(a, 'type', ['Meccan', 'Medinan']),
      revelationOrder: integer(a, 'order'),
      ayahCount: integer(a, 'ayas'),
      rukuCount: integer(a, 'rukus'),
    })),
    juzs: indexed('juz').map(ref),
    hizbQuarters: indexed('quarter').map(ref),
    manzils: indexed('manzil').map(ref),
    rukus: indexed('ruku').map(ref),
    pages: indexed('page').map(ref),
    sajdahs: indexed('sajda').map((a) => ({
      ...ref(a),
      tanzilClassification: oneOf(a, 'type', ['recommended', 'obligatory']),
    })),
  }
}
