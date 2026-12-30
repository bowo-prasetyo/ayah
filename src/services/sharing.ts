import type { AyahRef, SurahInfo } from '../types/quran.ts'
import { inQuranOrder, isName, keyOf, NotebookFileError, NUMBERING } from './notebook.ts'

/** What a reader gives to others: the name of a collection and its ayahs, and nothing else from the notebook. */
export interface SharedCollection {
  name: string
  ayahs: AyahRef[]
}

const FORMAT = 'ayah-collection'
const VERSION = 1
const FIELDS = ['format', 'version', 'ayahNumbering', 'name', 'ayahs']
/** Some apps cut off or refuse longer links. */
export const MAX_LINK_LENGTH = 2000

/** For example ["2:30-33", "7:11"]. */
export function writeRanges(ayahs: AyahRef[]): string[] {
  const ranges: { surah: number; from: number; to: number }[] = []
  for (const { surah, ayah } of [...ayahs].sort(inQuranOrder)) {
    const last = ranges.at(-1)
    if (last?.surah === surah && last.to === ayah - 1) last.to = ayah
    else ranges.push({ surah, from: ayah, to: ayah })
  }
  return ranges.map(({ surah, from, to }) => `${surah}:${from}${to > from ? `-${to}` : ''}`)
}

/** Null if anything is not understood, does not exist or appears twice. A part of a collection would look complete. */
function readRanges(ranges: unknown[], surahs: SurahInfo[]): AyahRef[] | null {
  const ayahs = new Map<string, AyahRef>()
  for (const range of ranges) {
    const match = typeof range === 'string' && /^([1-9]\d{0,2}):([1-9]\d{0,2})(?:-([1-9]\d{0,2}))?$/.exec(range)
    if (!match) return null
    const [surah, from, to] = [match[1], match[2], match[3] ?? match[2]].map(Number) as [number, number, number]
    if (to < from || to > (surahs[surah - 1]?.ayahCount ?? 0)) return null
    for (let ayah = from; ayah <= to; ayah++) {
      const key = keyOf({ surah, ayah })
      if (ayahs.has(key)) return null
      ayahs.set(key, { surah, ayah })
    }
  }
  return ayahs.size > 0 ? [...ayahs.values()].sort(inQuranOrder) : null
}

/** `base` is the address of Ayah. What stands after "#" is not sent to the web server. */
export function writeLink(base: string, { name, ayahs }: SharedCollection): string {
  // Apps that make links clickable can stop at these signs, which encodeURIComponent keeps.
  const encoded = encodeURIComponent(name).replace(/[!'()*~]/g, (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`)
  return `${base}#/shared?name=${encoded}&ayahs=${writeRanges(ayahs).join(',')}`
}

/** Null if the link is damaged. */
export function readLink(name: string, ayahs: string, surahs: SurahInfo[]): SharedCollection | null {
  const read = readRanges(ayahs.split(','), surahs)
  return read && isName(name) ? { name, ayahs: read } : null
}

export const writeFile = ({ name, ayahs }: SharedCollection) =>
  `${JSON.stringify({ format: FORMAT, version: VERSION, ayahNumbering: NUMBERING, name, ayahs: writeRanges(ayahs) }, null, 2)}\n`

/** For example "ayah-collection-day-of-judgement.json". */
export function fileName(name: string): string {
  const words = [...name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')].slice(0, 40).join('').replace(/^-|-$/g, '')
  return `${['ayah-collection', words].filter(Boolean).join('-')}.json`
}

/** Null if it is another kind of file. Refuses one that is damaged. */
export function readFile(text: string, surahs: SurahInfo[]): SharedCollection | null {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof file !== 'object' || file === null || !('format' in file) || file.format !== FORMAT) return null
  const { version, ayahNumbering, name, ayahs } = file as Record<string, unknown>
  if (typeof version === 'number' && version > VERSION) {
    throw new NotebookFileError('The file comes from a newer version of Ayah. Load the new version, then try again.')
  }
  const read = Array.isArray(ayahs) ? readRanges(ayahs, surahs) : null
  if (version !== VERSION || ayahNumbering !== NUMBERING || !isName(name) || !read || Object.keys(file).some((field) => !FIELDS.includes(field))) {
    throw new NotebookFileError('The shared collection in this file is damaged.')
  }
  return { name, ayahs: read }
}
