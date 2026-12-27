import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compareNotebooks, copyOf, isCopied, keyOf, mergeEntry, NotebookFileError, readNotebook, writeNotebook, type Entry } from '../../src/services/notebook.ts'
import type { GeneratedMetadata } from '../../src/types/quran.ts'

const metadata = join(import.meta.dirname, '../../public/data/quran/metadata.json')
const { surahs } = JSON.parse(readFileSync(metadata, 'utf8')) as GeneratedMetadata

const T1 = '2026-01-02T03:04:05.678Z'
const T2 = '2026-02-02T03:04:05.678Z'
const now = new Date('2026-12-27T00:00:00.000Z')
const entry = (surah: number, ayah: number, note = '', bookmarkedAt: string | null = T1): Entry => ({
  surah,
  ayah,
  bookmarkedAt,
  note,
  noteUpdatedAt: note ? T1 : null,
})
const file = (change: object = {}, entries: unknown[] = [entry(2, 255, 'text')]) =>
  JSON.stringify({ ...JSON.parse(writeNotebook([], now)), entries, ...change })

describe('export file', () => {
  it('gives the same notebook when it is read again, in the order of the Qur\'an', () => {
    const entries = [entry(114, 6), entry(2, 255, 'آية\n\n<b>"quotes"</b> 🌙', null), entry(2, 3, 'x')]
    expect(readNotebook(writeNotebook(entries, now), surahs)).toEqual({
      exportedAt: now.toISOString(),
      entries: [entries[2], entries[1], entries[0]],
    })
    expect(readNotebook(writeNotebook([], now), surahs).entries).toEqual([])
  })

  it.each<[string, string, RegExp]>([
    ['no JSON', '{"format":', /damaged/],
    ['another file', '{"a":1}', /not a notebook/],
    ['a list', '[]', /not a notebook/],
    ['a newer version', file({ version: 2, extra: 1 }), /newer version/],
    ['an unknown version', file({ version: '1' }), /damaged/],
    ['another numbering', file({ ayahNumbering: 'Basran' }), /damaged/],
    ['no entries', file({ entries: {} }), /damaged/],
    ['an unknown part', file({ tags: [] }), /does not know: “tags”/],
    ['an unknown field', file({}, [{ ...entry(1, 1), tag: 'x' }]), /Entry 1 .*“tag”/],
    ['a dangerous field', file().replace('"surah"', '"__proto__":{},"surah"'), /“__proto__”/],
    ['a surah that does not exist', file({}, [entry(115, 1)]), /Entry 1 belongs to an ayah that does not exist/],
    ['an ayah that does not exist', file({}, [entry(1, 1), entry(2, 287)]), /Entry 2 belongs/],
    ['a number as text', file({}, [{ ...entry(1, 1), ayah: '1' }]), /Entry 1 belongs/],
    ['a part of a number', file({}, [entry(1, 1.5)]), /Entry 1 belongs/],
    ['a bad date', file({}, [entry(1, 1, '', 'yesterday')]), /\(1:1\) has a bookmark without a valid date/],
    ['an impossible date', file({}, [entry(1, 1, '', '2026-02-31T00:00:00.000Z')]), /without a valid date/],
    ['a note without a date', file({}, [{ ...entry(1, 1, 'x'), noteUpdatedAt: null }]), /note without a valid date/],
    ['a date without a note', file({}, [{ ...entry(1, 1), noteUpdatedAt: T1 }]), /note without a valid date/],
    ['a note that is not text', file({}, [{ ...entry(1, 1), note: 5 }]), /note that is not readable/],
    ['an empty entry', file({}, [entry(1, 1, '', null)]), /neither/],
    ['an ayah twice', file({}, [entry(1, 1), entry(1, 1, 'x')]), /1:1 twice/],
    ['null as an entry', file({}, [null]), /Entry 1 is not readable/],
  ])('is refused as a whole: %s', (_, text, reason) => {
    expect(() => readNotebook(text, surahs)).toThrow(NotebookFileError)
    expect(() => readNotebook(text, surahs)).toThrow(reason)
  })
})

describe('copy', () => {
  it('counts an entry as copied only while it is the same as in the file', () => {
    const saved = entry(1, 1, 'text')
    const copy = copyOf([saved], T1)
    expect(isCopied({ ...saved }, copy)).toBe(true)
    // Same dates, or older ones: only the content decides.
    expect(isCopied({ ...saved, note: 'text.' }, copy)).toBe(false)
    expect(isCopied({ ...saved, noteUpdatedAt: '2020-01-01T00:00:00.000Z' }, copy)).toBe(false)
    expect(isCopied({ ...saved, bookmarkedAt: null }, copy)).toBe(false)
    expect(isCopied({ ...saved, ayah: 2 }, copy)).toBe(false)
  })
})

describe('import', () => {
  const mine = entry(1, 1, 'mine', null)
  const theirs = { ...entry(1, 1, 'theirs', T2), noteUpdatedAt: T2 }

  it('adds what is new', () => {
    expect(mergeEntry(undefined, theirs, 'mine', now)).toEqual(theirs)
    expect(mergeEntry(entry(1, 1), theirs, 'mine', now)).toEqual({ ...theirs, bookmarkedAt: T1 })
  })

  it('never removes a bookmark or a note', () => {
    for (const choice of ['both', 'mine', 'file'] as const) {
      expect(mergeEntry(entry(1, 1, 'mine'), entry(1, 1, '', T2), choice, now)).toEqual(entry(1, 1, 'mine'))
      expect(mergeEntry(entry(1, 1), entry(1, 1, 'x', null), choice, now)).toEqual(entry(1, 1, 'x'))
    }
  })

  it('follows the choice where notes differ', () => {
    expect(mergeEntry(mine, theirs, 'mine', now)).toEqual({ ...mine, bookmarkedAt: T2 })
    expect(mergeEntry(mine, theirs, 'file', now)).toEqual(theirs)
    expect(mergeEntry(mine, theirs, 'both', now)).toEqual({ ...theirs, note: 'mine\n\ntheirs', noteUpdatedAt: now.toISOString() })
  })

  it('changes nothing when the same file is imported again', () => {
    const once = mergeEntry(mine, theirs, 'both', now)
    expect(mergeEntry(once, theirs, 'both', new Date())).toEqual(once)
    // But a text that only occurs inside another one is not lost.
    expect(mergeEntry(entry(1, 1, 'Not sure'), entry(1, 1, 'No'), 'both', now).note).toBe('Not sure\n\nNo')
  })

  it('tells before what it will do', () => {
    const notebook = new Map([entry(1, 1, 'a'), entry(1, 2, 'b', null)].map((item) => [keyOf(item), item]))
    const imported = [entry(1, 1, 'a'), entry(1, 2, 'c'), entry(1, 3, 'd', null), entry(1, 4)]
    expect(compareNotebooks(notebook, imported)).toEqual({ bookmarks: 3, notes: 3, newBookmarks: 2, newNotes: 1, differentNotes: 1 })
  })
})
