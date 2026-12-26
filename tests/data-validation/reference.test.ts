import { describe, expect, it } from 'vitest'
import { canonicalKingFahd, canonicalTanzil, digest, pauseMarks } from '../../scripts/verify-reference/canonical.ts'
import { applyKnownDifferences, readRecord, readTanzil } from '../../scripts/verify-reference/record.ts'

/**
 * Checks the committed text against digests of the King Fahd Complex's official Hafs text,
 * which is itself not in this repository. `npm run data:verify-reference` recomputes them.
 */
const record = await readRecord()
const tanzil = await readTanzil()

describe('comparison with the King Fahd Complex text', () => {
  it('has the same number of ayahs in every surah', () => {
    expect(tanzil.surahs.map((surah) => surah.ayahs.length)).toEqual(record.ayahCounts)
  })

  it('has the same letters, vowels and word boundaries, except for reviewed differences', () => {
    const different = tanzil.surahs.flatMap(({ basmalah, ayahs }, s) => {
      const canonical = [
        canonicalTanzil(basmalah ?? ''),
        ...ayahs.map((text, a) => applyKnownDifferences(`${s + 1}:${a + 1}`, canonicalTanzil(text), record.textDifferences)),
      ]
      return digest(canonical) === record.surahDigests[s] ? [] : [s + 1]
    })
    expect(different).toEqual([])
  })

  it('has the same page starts, except for recorded differences', () => {
    const starts = [...tanzil.pageStarts]
    for (const difference of record.pageDifferences) {
      expect(starts[difference.page - 1]).toBe(difference.tanzil)
      starts[difference.page - 1] = difference.reference
    }
    expect(digest(starts)).toBe(record.pageStartsDigest)
  })

  it('explains every text difference', () => {
    expect(record.textDifferences.map((d) => [d.ayah, d.status])).toEqual([
      ['2:72', 'encoding'],
      ['11:41', 'encoding'],
      ['12:11', 'encoding'],
      ['15:7', 'encoding'],
      ['17:7', 'needs-review'],
    ])
    for (const { note } of record.textDifferences) expect(note).toMatch(/\S/)
  })
})

describe('canonical form', () => {
  // Escaped, because the point of these examples is their code points.
  it.each([
    ['sukun', '\u0645\u0650\u0646\u0652', '\u0645\u0650\u0646\u06E1'],
    ['a silent alif', '\u0648\u0627\u06DF', '\u0648\u0627\u0652'],
    ['open tanwin', '\u0631\u064C', '\u0631\u08F1'],
    ['tanwin before a small meem', '\u0631\u064C\u06E2', '\u0631\u064F\u06E2'],
    ['final yeh', '\u0641\u0650\u0649', '\u0641\u0650\u064A'],
    ['hamza before alif', '\u0644\u0652\u0640\u064E\u0654\u0627\u062E', '\u0644\u06E1\u0623\u0653\u062E'],
    ['hamza below yeh', '\u0649\u0650\u0654', '\u0649\u0655\u0650'],
    ['a pause mark', '\u0628\u064E \u06DA \u062A', '\u0628\u064E\u06D6 \u062A'],
    ['a sajdah line', '\u0628\u064F', '\u0628\u064F\u06E4'],
  ])('treats both encodings of %s as equal', (_, ours, theirs) => {
    expect(canonicalTanzil(ours)).toBe(canonicalKingFahd(theirs))
  })

  it.each([
    ['a letter', '\u0628\u064E', '\u062A\u064E'],
    ['a dot', '\u062D\u064E', '\u062C\u064E'],
    ['a vowel', '\u0628\u064E', '\u0628\u0650'],
    ['a missing vowel', '\u0628\u064E', '\u0628'],
    ['a missing shadda', '\u0628\u0651\u064E', '\u0628\u064E'],
    ['a missing hamza', '\u0623\u064E', '\u0627\u064E'],
    ['a silent letter', '\u0627\u06DF', '\u0627'],
    ['a word boundary', '\u0645\u0627 \u0644\u0627', '\u0645\u0627\u0644\u0627'],
  ])('keeps a difference in %s', (_, ours, theirs) => {
    expect(canonicalTanzil(ours)).not.toBe(canonicalKingFahd(theirs))
  })

  it('locates pause marks by word', () => {
    expect(pauseMarks('\u0628 \u06DA \u062A')).toBe(pauseMarks('\u0628\u06DA \u062A'))
    expect(pauseMarks('\u0628 \u06DA \u062A')).not.toBe(pauseMarks('\u0628 \u062A \u06DA'))
  })
})
