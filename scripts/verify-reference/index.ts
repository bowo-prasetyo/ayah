/**
 * Compares the committed Tanzil data with the King Fahd Complex's official Hafs text.
 *
 *   npm run data:verify-reference -- <path to hafs-3.0.zip>
 *
 * The archive is not part of this repository. Differences are reported against the record
 * in king-fahd-hafs-3.0.json. With --write, the digests and lists in that record are updated.
 * Text differences and their status are always edited by hand.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { canonicalKingFahd, canonicalTanzil, digest, pauseMarks, quarterSigns } from './canonical.ts'
import { KING_FAHD_HAFS, readKingFahdHafs } from './king-fahd.ts'
import { readRecord, readTanzil, RECORD_PATH, resolveDifferences, unresolvedAyahs, type ReferenceRecord } from './record.ts'

const path = process.argv.slice(2).find((argument) => !argument.startsWith('--'))
if (!path) {
  console.error(`Usage: npm run data:verify-reference -- <hafs-3.0.zip>\nDownload: ${KING_FAHD_HAFS.download}`)
  process.exit(2)
}

const reference = readKingFahdHafs(await readFile(path))
const tanzil = await readTanzil()
const record = await readRecord()
const problems: string[] = []

const pauseMarkDifferences: ReferenceRecord['pauseMarkDifferences'] = []
const referencePauseMarks: string[] = []
const referenceLines = reference.surahs.map(({ basmalah, ayahs }, s) => [
  canonicalKingFahd(basmalah ?? ''),
  ...ayahs.map((text, a) => {
    // The line can start up to two ayahs before the sajdah sign, as in 17:107-109.
    const sajdahLine = ayahs.slice(a, a + 3).some((ayah) => ayah.includes('\u06E9'))
    const canonical = canonicalKingFahd(text, { sajdahLine })
    return resolveDifferences('reference', `${s + 1}:${a + 1}`, canonical, record.textDifferences)
  }),
])
let ayahsCompared = 0
for (const [s, surah] of reference.surahs.entries()) {
  const ours = tanzil.surahs[s]
  if (ours?.ayahs.length !== surah.ayahs.length) {
    problems.push(`Surah ${s + 1}: ${ours?.ayahs.length} ayahs, reference has ${surah.ayahs.length}`)
    continue
  }
  if (canonicalTanzil(ours.basmalah ?? '') !== referenceLines[s]![0]) {
    problems.push(`Surah ${s + 1}: the basmalah differs`)
  }
  for (const [a, text] of surah.ayahs.entries()) {
    const ref = `${s + 1}:${a + 1}`
    const expected = referenceLines[s]![a + 1]!
    const actual = resolveDifferences('tanzil', ref, canonicalTanzil(ours.ayahs[a]!), record.textDifferences)
    ayahsCompared++
    if (actual !== expected) problems.push(`${ref} differs\n  Tanzil     ${actual}\n  reference  ${expected}`)
    const marks = { ayah: ref, tanzil: pauseMarks(ours.ayahs[a]!), reference: pauseMarks(text) }
    if (marks.tanzil !== marks.reference) pauseMarkDifferences.push(marks)
    referencePauseMarks.push(marks.reference)
  }
}

// Quarters that begin with a surah have no sign in the text, so only the others can be compared.
const signs = quarterSigns(reference.surahs)
const signed = tanzil.quarterStarts.filter((start) => !start.endsWith(':1'))
if (signs.length !== signed.length) problems.push(`${signs.length} quarter signs, but Tanzil has ${signed.length} such quarters`)

const current: ReferenceRecord = {
  source: KING_FAHD_HAFS,
  ayahCounts: reference.surahs.map((surah) => surah.ayahs.length),
  surahDigests: referenceLines.map(digest),
  pageStartsDigest: digest(reference.pageStarts),
  textDifferences: record.textDifferences,
  pageDifferences: tanzil.pageStarts.flatMap((start, i) =>
    start === reference.pageStarts[i] ? [] : [{ page: i + 1, tanzil: start, reference: reference.pageStarts[i]! }],
  ),
  quarterSignsDigest: digest(signs),
  quarterDifferences: signed.flatMap((start, i) =>
    start === signs[i] ? [] : [{ quarter: tanzil.quarterStarts.indexOf(start) + 1, tanzil: start, reference: signs[i]! }],
  ),
  pauseMarksDigest: digest(referencePauseMarks),
  pauseMarkDifferences,
}

if (process.argv.includes('--write')) {
  // Number lists and page and pause mark entries are easier to review on one line.
  const json = JSON.stringify(current, null, 2)
    .replace(/\[\s+(\d+(?:,\s+\d+)*)\s+\]/g, (_, items: string) => `[${items.replace(/,\s+/g, ', ')}]`)
    .replace(/\{\s+("(?:page|ayah|quarter)": [^{}]*"reference": "[^"]*")\s+\}/g, (_, items: string) => `{ ${items.replace(/,\s+/g, ', ')} }`)
  await writeFile(RECORD_PATH, `${json}\n`)
} else {
  for (const key of ['source', 'ayahCounts', 'surahDigests', 'pageStartsDigest', 'pageDifferences', 'quarterSignsDigest', 'quarterDifferences', 'pauseMarksDigest', 'pauseMarkDifferences'] as const) {
    if (JSON.stringify(current[key]) !== JSON.stringify(record[key])) problems.push(`The recorded ${key} are out of date`)
  }
}

console.log(`Compared ${ayahsCompared} ayahs with ${KING_FAHD_HAFS.title} ${KING_FAHD_HAFS.version}.`)
const unresolved = unresolvedAyahs(record.textDifferences)
console.log(`Unresolved text differences: ${unresolved.length}${unresolved.map((ayah) => ` (${ayah})`).join('')}`)
console.log(`Ayahs that match under the general rules: ${ayahsCompared - new Set(record.textDifferences.map((d) => d.ayah)).size}`)
for (const kind of ['code-point', 'word-spacing', 'font-rendering'] as const) {
  const ayahs = record.textDifferences.filter((d) => d.kind === kind && d.status === 'explained').map((d) => d.ayah)
  console.log(`Explained differences, ${kind}: ${ayahs.length} (${ayahs.join(', ')})`)
}
console.log(`Not yet confirmed by a qualified reader: ${record.textDifferences.filter((d) => !d.reviewedBy).length}`)
console.log(`Different page starts: ${current.pageDifferences.length} of ${reference.pageStarts.length}`)
console.log(`Quarter signs: ${signs.length}. Quarters that begin elsewhere: ${current.quarterDifferences.length}`)
console.log(`Ayahs with different pause marks: ${pauseMarkDifferences.length}`)
if (problems.length > 0) {
  console.error(`\n${problems.join('\n')}`)
  process.exitCode = 1
}
