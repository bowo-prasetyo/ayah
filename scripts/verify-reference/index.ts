/**
 * Compares the committed Tanzil data with the King Fahd Complex's official Hafs text.
 *
 *   npm run data:verify-reference -- <path to hafs-3.0.zip>
 *
 * The archive is not part of this repository. Differences are reported against the record
 * in king-fahd-hafs-3.0.json. With --write, the digests and lists in that record are updated;
 * reviewed text differences are always edited by hand.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { canonicalKingFahd, canonicalTanzil, digest, pauseMarks } from './canonical.ts'
import { KING_FAHD_HAFS, readKingFahdHafs } from './king-fahd.ts'
import { applyKnownDifferences, readRecord, readTanzil, RECORD_PATH, type ReferenceRecord } from './record.ts'

const path = process.argv.slice(2).find((argument) => !argument.startsWith('--'))
if (!path) {
  console.error(`Usage: npm run data:verify-reference -- <hafs-3.0.zip>\nDownload: ${KING_FAHD_HAFS.download}`)
  process.exit(2)
}

const reference = readKingFahdHafs(await readFile(path))
const tanzil = await readTanzil()
const record = await readRecord()
const problems: string[] = []

const pauseMarkDifferences: string[] = []
let ayahsCompared = 0
for (const [s, surah] of reference.surahs.entries()) {
  const ours = tanzil.surahs[s]
  if (ours?.ayahs.length !== surah.ayahs.length) {
    problems.push(`Surah ${s + 1}: ${ours?.ayahs.length} ayahs, reference has ${surah.ayahs.length}`)
    continue
  }
  if ((ours.basmalah && canonicalTanzil(ours.basmalah)) !== (surah.basmalah && canonicalKingFahd(surah.basmalah))) {
    problems.push(`Surah ${s + 1}: the basmalah differs`)
  }
  for (const [a, text] of surah.ayahs.entries()) {
    const ref = `${s + 1}:${a + 1}`
    const expected = canonicalKingFahd(text)
    const actual = applyKnownDifferences(ref, canonicalTanzil(ours.ayahs[a]!), record.textDifferences)
    ayahsCompared++
    if (actual !== expected) problems.push(`${ref} differs\n  Tanzil     ${actual}\n  reference  ${expected}`)
    if (pauseMarks(ours.ayahs[a]!) !== pauseMarks(text)) pauseMarkDifferences.push(ref)
  }
}

const current: ReferenceRecord = {
  source: KING_FAHD_HAFS,
  ayahCounts: reference.surahs.map((surah) => surah.ayahs.length),
  surahDigests: reference.surahs.map((surah) =>
    digest([surah.basmalah ?? '', ...surah.ayahs].map((text) => canonicalKingFahd(text))),
  ),
  pageStartsDigest: digest(reference.pageStarts),
  textDifferences: record.textDifferences,
  pageDifferences: tanzil.pageStarts.flatMap((start, i) =>
    start === reference.pageStarts[i] ? [] : [{ page: i + 1, tanzil: start, reference: reference.pageStarts[i]! }],
  ),
  pauseMarkDifferences,
}

if (process.argv.includes('--write')) {
  // Short arrays of ayah references are easier to review on one line.
  const json = JSON.stringify(current, null, 2).replace(/\[\s+((?:"[\d:]+"|\d+)(?:,\s+(?:"[\d:]+"|\d+))*)\s+\]/g, (_, items: string) =>
    `[${items.replace(/,\s+/g, ', ')}]`,
  )
  await writeFile(RECORD_PATH, `${json}\n`)
} else {
  for (const key of ['source', 'ayahCounts', 'surahDigests', 'pageStartsDigest', 'pageDifferences', 'pauseMarkDifferences'] as const) {
    if (JSON.stringify(current[key]) !== JSON.stringify(record[key])) problems.push(`The recorded ${key} are out of date`)
  }
}

console.log(`Compared ${ayahsCompared} ayahs with ${KING_FAHD_HAFS.title} ${KING_FAHD_HAFS.version}.`)
console.log(`Reviewed text differences: ${record.textDifferences.length}`)
console.log(`Different page starts: ${current.pageDifferences.length} of ${reference.pageStarts.length}`)
console.log(`Ayahs with different pause marks: ${pauseMarkDifferences.length}`)
if (problems.length > 0) {
  console.error(`\n${problems.join('\n')}`)
  process.exitCode = 1
}
