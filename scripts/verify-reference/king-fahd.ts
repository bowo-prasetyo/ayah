import { createHash } from 'node:crypto'
import { inflateRawSync } from 'node:zlib'

export const KING_FAHD_HAFS = {
  provider: 'King Fahd Complex for the Printing of the Holy Quran',
  title: "Hafs 'an Asim, Uthmanic script",
  version: '3.0',
  page: 'https://qurancomplex.gov.sa/fonts/hafs',
  download: 'https://qurancomplex.gov.sa/files/fonts/hafs-3.0.zip',
  /** Published by the provider on the page above. */
  sha256: 'db6329e457b912e012160ec1eaa5cf15bd2116f47ea0f466a6c8951ea5f95c29',
}

export interface ReferenceText {
  surahs: { basmalah: string | null; ayahs: string[] }[]
  /** The first ayah on each page, as "surah:ayah". */
  pageStarts: string[]
}

/** Returns the first file whose name ends with the given suffix. */
function unzip(archive: Buffer, suffix: string): Buffer {
  let entry = archive.readUInt32LE(archive.lastIndexOf('PK\x05\x06', undefined, 'latin1') + 16)
  while (archive.readUInt32LE(entry) === 0x02014b50) {
    const nameLength = archive.readUInt16LE(entry + 28)
    const name = archive.toString('utf8', entry + 46, entry + 46 + nameLength)
    if (name.endsWith(suffix)) {
      const local = archive.readUInt32LE(entry + 42)
      const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28)
      const data = archive.subarray(start, start + archive.readUInt32LE(entry + 20))
      return archive.readUInt16LE(entry + 10) === 0 ? data : inflateRawSync(data)
    }
    entry += 46 + nameLength + archive.readUInt16LE(entry + 30) + archive.readUInt16LE(entry + 32)
  }
  throw new Error(`No file ending in "${suffix}" in the archive`)
}

/** Paragraphs as plain text, with explicit page breaks as form feeds. */
function readParagraphs(xml: string): string[] {
  return [...xml.matchAll(/<w:p[ >].*?<\/w:p>/gs)].map((paragraph) =>
    [...paragraph[0].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:br([^>]*)\/>/g)]
      .map(([, text, br]) => {
        if (text?.includes('&')) throw new Error('XML entities are not supported')
        return text ?? (br?.includes('w:type="page"') ? '\f' : ' ')
      })
      .join(''),
  )
}

export function readKingFahdHafs(archive: Buffer): ReferenceText {
  const actual = createHash('sha256').update(archive).digest('hex')
  if (actual !== KING_FAHD_HAFS.sha256) throw new Error(`Unexpected archive checksum ${actual}`)

  const surahs: ReferenceText['surahs'] = []
  const pageStarts: string[] = []
  let newPage = true
  let pending = ''

  for (const paragraph of readParagraphs(unzip(unzip(archive, '.docx'), 'word/document.xml').toString('utf8'))) {
    const text = paragraph.replaceAll('\f', '').trim()
    const hasAyahNumber = /[\u0660-\u0669]/.test(text)
    if (paragraph.startsWith('\f')) newPage = true

    if (!hasAyahNumber && text.startsWith('\u0633\u064F\u0648\u0631\u064E\u0629\u064F ')) {
      if (pending.trim() !== '') throw new Error(`Unnumbered text at the end of surah ${surahs.length}`)
      surahs.push({ basmalah: null, ayahs: [] })
      continue
    }
    const surah = surahs.at(-1)
    if (!surah) {
      if (text === '') continue
      throw new Error('Text before the first surah heading')
    }
    if (!hasAyahNumber && surah.ayahs.length === 0 && pending.trim() === '' && surah.basmalah === null && text !== '') {
      surah.basmalah = text
      continue
    }

    for (const part of paragraph.split(/(\f|\u06DD?[\u0660-\u0669]+)/)) {
      if (part === '\f') {
        newPage = true
      } else if (/[\u0660-\u0669]$/.test(part)) {
        const number = Number([...part].filter((c) => c !== '\u06DD').map((c) => c.charCodeAt(0) - 0x660).join(''))
        surah.ayahs.push(pending.trim())
        pending = ''
        if (number !== surah.ayahs.length) throw new Error(`Surah ${surahs.length}: unexpected ayah number ${number}`)
      } else {
        if (newPage && part.trim() !== '') {
          if (pending.trim() !== '') throw new Error(`Page ${pageStarts.length + 1} starts inside an ayah`)
          pageStarts.push(`${surahs.length}:${surah.ayahs.length + 1}`)
          newPage = false
        }
        pending += part
      }
    }
    pending += ' '
  }
  return { surahs, pageStarts }
}
