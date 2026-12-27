import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { canonicalKingFahd, canonicalTanzil, digest, pauseMarks } from '../../scripts/verify-reference/canonical.ts'
import {
  readRecord,
  readTanzil,
  resolveDifferences,
  UNRESOLVED,
  unresolvedAyahs,
} from '../../scripts/verify-reference/record.ts'
import type { MushafPages } from '../../src/types/quran.ts'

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

  it('matches the reference, apart from the recorded differences', () => {
    const different = tanzil.surahs.flatMap(({ basmalah, ayahs }, s) => {
      const lines = [
        canonicalTanzil(basmalah ?? ''),
        ...ayahs.map((text, a) =>
          resolveDifferences('tanzil', `${s + 1}:${a + 1}`, canonicalTanzil(text), record.textDifferences),
        ),
      ]
      return digest(lines) === record.surahDigests[s] ? [] : [s + 1]
    })
    expect(different).toEqual([])
  })

  // Add an ayah here only together with its entry in the record and in textual-verification.md.
  it('has no unresolved ayah', () => {
    expect(unresolvedAyahs(record.textDifferences)).toEqual([])
  })

  it('has the same page starts, except for recorded differences', () => {
    const starts = [...tanzil.pageStarts]
    for (const difference of record.pageDifferences) {
      expect(starts[difference.page - 1]).toBe(difference.tanzil)
      starts[difference.page - 1] = difference.reference
    }
    expect(digest(starts)).toBe(record.pageStartsDigest)
  })

  it('is followed by the page numbers that Ayah shows', async () => {
    const { starts }: MushafPages = JSON.parse(await readFile('public/data/quran/pages.json', 'utf8'))
    expect(digest(starts.map(({ surah, ayah }) => `${surah}:${ayah}`))).toBe(record.pageStartsDigest)
    // Read in a printed Mushaf: Al-Hijr begins on page 262, and page 586 begins with the end of 'Abasa.
    expect(starts[262 - 1]).toEqual({ surah: 15, ayah: 1 })
    expect(starts[586 - 1]).toEqual({ surah: 80, ayah: 41 })
  })

  it('has the same pause marks, except for recorded differences', () => {
    const recorded = new Map(record.pauseMarkDifferences.map((difference) => [difference.ayah, difference]))
    expect(recorded.size).toBe(record.pauseMarkDifferences.length)
    const marks = tanzil.surahs.flatMap(({ ayahs }, s) =>
      ayahs.map((text, a) => {
        const ayah = `${s + 1}:${a + 1}`
        const difference = recorded.get(ayah)
        if (!difference) return pauseMarks(text)
        recorded.delete(ayah)
        expect(pauseMarks(text), ayah).toBe(difference.tanzil)
        expect(difference.reference, ayah).not.toBe(difference.tanzil)
        return difference.reference
      }),
    )
    expect([...recorded.keys()]).toEqual([])
    expect(digest(marks)).toBe(record.pauseMarksDigest)
  })

  it('explains every recorded text difference', () => {
    expect(record.textDifferences.map((d) => [d.ayah, d.kind])).toEqual([
      ['2:72', 'code-point'],
      ['11:41', 'code-point'],
      ['12:11', 'code-point'],
      ['15:7', 'word-spacing'],
      ['17:7', 'font-rendering'],
    ])
    for (const { note, reviewedBy } of record.textDifferences) {
      expect(note).toMatch(/\S/)
      if (reviewedBy !== null) expect(reviewedBy).toMatch(/\S/)
    }
  })
})

describe('kinds of differences', () => {
  const codes = (form: string) => form.split(' ')

  it('calls a difference word spacing exactly if only spaces differ', () => {
    for (const { ayah, kind, tanzil, reference } of record.textDifferences) {
      const letters = (form: string) => codes(form).filter((code) => code !== '0020')
      const onlySpaces = letters(tanzil).join() === letters(reference).join()
      expect(onlySpaces, ayah).toBe(kind === 'word-spacing')
      // A difference in spacing may not hide in another kind.
      if (!onlySpaces) expect([...codes(tanzil), ...codes(reference)], ayah).not.toContain('0020')
    }
  })

  it('calls a difference code points only if both sources have the same number of characters', () => {
    for (const { ayah, kind, tanzil, reference } of record.textDifferences) {
      if (kind === 'code-point') expect(codes(tanzil), ayah).toHaveLength(codes(reference).length)
      if (kind === 'font-rendering') expect(codes(tanzil).length, ayah).not.toBe(codes(reference).length)
    }
  })

  it('is stated with the recorded numbers wherever the result is described', async () => {
    const total = tanzil.surahs.flatMap((surah) => surah.ayahs).length
    const matching = (total - new Set(record.textDifferences.map((d) => d.ayah)).size).toLocaleString('en')
    for (const path of ['docs/data-sources/textual-verification.md', 'CHANGELOG.md', 'src/views/AboutAyah.vue']) {
      const text = (await readFile(path, 'utf8')).replace(/\s+/g, ' ')
      expect(text, path).toMatch(new RegExp(`${matching} of (the )?${total.toLocaleString('en')} ayahs`))
      for (const { ayah } of record.textDifferences) expect(text, path).toContain(ayah)
    }
  })
})

describe('recorded differences', () => {
  const difference = { ayah: '1:1', kind: 'code-point' as const, tanzil: '0628', reference: '062A', reviewedBy: null, note: 'test' }

  it('gives both sources the same form when the difference is explained', () => {
    const explained = [{ ...difference, status: 'explained' as const }]
    expect(resolveDifferences('tanzil', '1:1', '\u0627\u0628', explained)).toBe('\u0627\u062A')
    expect(resolveDifferences('reference', '1:1', '\u0627\u062A', explained)).toBe('\u0627\u062A')
  })

  it('never turns an unresolved form into the form of the reference', () => {
    const unresolved = [{ ...difference, status: 'needs-review' as const }]
    expect(resolveDifferences('tanzil', '1:1', '\u0627\u0628', unresolved)).toBe(`\u0627${UNRESOLVED}`)
    expect(resolveDifferences('reference', '1:1', '\u0627\u062A', unresolved)).toBe(`\u0627${UNRESOLVED}`)
  })

  it.each(['explained', 'needs-review'] as const)('fails if the recorded form has changed (%s)', (status) => {
    expect(() => resolveDifferences('tanzil', '1:1', '\u0627\u062B', [{ ...difference, status }])).toThrow()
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
    ['yeh before a final hamza', '\u0634\u064E\u0649\u0652\u0621\u064D', '\u0634\u064E\u064A\u06E1\u0621\u08F2'],
    ['hamza before alif', '\u0644\u0652\u0640\u064E\u0654\u0627\u062E', '\u0644\u06E1\u0623\u0653\u062E'],
    ['hamza below yeh', '\u0649\u0650\u0654', '\u0649\u0655\u0650'],
    ['a pause mark', '\u0628\u064E \u06DA \u062A', '\u0628\u064E\u06D6 \u062A'],
    ['a space before the saktah sign', '\u0645\u064E\u0646\u0652 \u06DC', '\u0645\u064E\u0646\u06E1\u06DC'],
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
    ['a yeh in the middle of a word', '\u0628\u0649\u062A', '\u0628\u064A\u062A'],
    ['a hamza below yeh without kasra', '\u0649\u064E\u0654', '\u0649\u064E\u0655'],
    ['a hamza below another letter', '\u0628\u0650\u0654', '\u0628\u0650\u0655'],
    ['a sajdah line outside a sajdah', '\u0628\u064F', '\u0628\u064F\u06E4'],
    ['a saktah sign', '\u0645\u064E\u0646\u0652', '\u0645\u064E\u0646\u06E1\u06DC'],
    ['the number of repeated marks', '\u0628\u064E\u064E', '\u0628\u064E'],
    ['a word boundary', '\u0645\u0627 \u0644\u0627', '\u0645\u0627\u0644\u0627'],
  ])('keeps a difference in %s', (_, ours, theirs) => {
    expect(canonicalTanzil(ours)).not.toBe(canonicalKingFahd(theirs))
  })

  it('ignores the line above a sajdah only when told to', () => {
    expect(canonicalKingFahd('\u0628\u064F\u06E4', { sajdahLine: true })).toBe('\u0628\u064F')
    expect(canonicalKingFahd('\u0628\u064F\u06E4')).toBe('\u0628\u064F\u06E4')
  })

  describe.each([
    ['Tanzil', canonicalTanzil],
    ['King Fahd Complex', canonicalKingFahd],
  ])('%s', (_, canonical) => {
    it('keeps a mark that has no letter before it', () => {
      expect(canonical('\u064E\u0628')).toBe('\u064E\u0628')
      expect(canonical('\u0628 \u064E\u062A')).toBe('\u0628 \u064E\u062A')
    })

    it('gives every order of the marks on a letter the same form', () => {
      const orders = ['\u0651\u064E\u0670', '\u064E\u0651\u0670', '\u0670\u064E\u0651', '\u0670\u0651\u064E']
      expect(new Set(orders.map((marks) => canonical(`\u0628${marks}`))).size).toBe(1)
    })

    it('does not move a mark to another letter', () => {
      expect(canonical('\u0628\u064E\u062A')).not.toBe(canonical('\u0628\u062A\u064E'))
    })

    it.each(['\u0610', '\u0656', '\u0659', '\u06EA', '\u08F3', '\u0301'])('keeps the unexpected mark %j', (mark) => {
      expect(canonical(`\u0628${mark}`)).toBe(`\u0628${mark}`)
    })

    it('ignores leading, trailing and repeated spaces, but no other whitespace', () => {
      expect(canonical('  \u0628  \u062A\u00A0 ')).toBe('\u0628 \u062A')
      for (const other of ['\t', '\n', '\u200B', '\u200C', '\u200F', '\u2009']) {
        expect(canonical(`\u0628${other}\u062A`)).toContain(other)
      }
    })

    it('ignores tatweel anywhere, but keeps the marks it carries', () => {
      for (const text of ['\u0640\u0628\u062A', '\u0628\u0640\u062A', '\u0628\u062A\u0640', '\u0628\u0640\u0640\u062A']) {
        expect(canonical(text)).toBe('\u0628\u062A')
      }
      expect(canonical('\u0628\u0640\u0670\u062A')).toBe('\u0628\u0670\u062A')
    })

    it('treats a sign between two words as a word boundary', () => {
      for (const sign of ['\u06DA', '\u06DE', '\u06E9']) {
        expect(canonical(`\u0628${sign}\u062A`)).toBe('\u0628 \u062A')
        expect(canonical(`\u0628 ${sign} \u062A`)).toBe('\u0628 \u062A')
      }
    })

    it('equates composed and decomposed characters, but not compatibility forms', () => {
      expect(canonical('\u0623')).toBe(canonical('\u0627\u0654'))
      expect(canonical('\u0622')).toBe(canonical('\u0627\u0653'))
      expect(canonical('\uFEFB')).not.toBe(canonical('\u0644\u0627')) // lam-alif ligature
      expect(canonical('\uFE91')).not.toBe(canonical('\u0628')) // presentation form of beh
    })

    it('does not equate similar letters', () => {
      for (const [a, b] of [
        ['\u0643', '\u06A9'], // kaf, Persian kaf
        ['\u064A', '\u06CC'], // yeh, Persian yeh
        ['\u0647', '\u0629'], // heh, teh marbuta
        ['\u0627', '\u0671'], // alif, alif wasla
      ]) {
        expect(canonical(`${a}\u0628`)).not.toBe(canonical(`${b}\u0628`))
      }
    })
  })

  it('locates pause marks by word', () => {
    expect(pauseMarks('\u0628 \u06DA \u062A')).toBe(pauseMarks('\u0628\u06DA \u062A'))
    expect(pauseMarks('\u0628 \u06DA \u062A')).not.toBe(pauseMarks('\u0628 \u062A \u06DA'))
  })
})
