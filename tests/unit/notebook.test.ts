import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  cleanName,
  compareNotebooks,
  complete,
  copyOf,
  isCopied,
  isEmpty,
  keyOf,
  listCollections,
  mergeEntry,
  mergeJournal,
  mergePassages,
  mergePlan,
  NO_PROGRESS,
  NotebookFileError,
  readNotebook,
  withCollection,
  withEarlierProgress,
  withRenamed,
  writeNotebook,
  type Entry,
  type JournalEntry,
  type Notebook,
  type Progress,
} from '../../src/services/notebook.ts'
import type { Passage } from '../../src/services/memorize.ts'
import type { Plan } from '../../src/services/plan.ts'
import { splitReferences } from '../../src/services/references.ts'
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
  collections: [],
  collectionsUpdatedAt: null,
})
const inCollections = (item: Entry, ...collections: string[]): Entry => ({ ...item, collections, collectionsUpdatedAt: T1 })
const only = (...entries: Entry[]): Notebook & Progress => ({ entries, journal: [], ...NO_PROGRESS })
const file = (change: object = {}, entries: unknown[] = [entry(2, 255, 'text')]) =>
  JSON.stringify({ ...JSON.parse(writeNotebook(only(), now)), entries, ...change })

describe('export file', () => {
  it('gives the same notebook when it is read again, in the order of the Qur\'an', () => {
    const entries = [entry(114, 6), entry(2, 255, 'آية\n\n<b>"quotes"</b> 🌙', null), entry(2, 3, 'x')]
    expect(readNotebook(writeNotebook(only(...entries), now), surahs)).toEqual({
      exportedAt: now.toISOString(),
      entries: [entries[2], entries[1], entries[0]],
      journal: [],
      ...NO_PROGRESS,
    })
    expect(readNotebook(writeNotebook(only(), now), surahs).entries).toEqual([])
  })

  it.each<[string, string, RegExp]>([
    ['no JSON', '{"format":', /damaged/],
    ['another file', '{"a":1}', /not a notebook/],
    ['a list', '[]', /not a notebook/],
    ['a newer version', file({ version: 5, extra: 1 }), /newer version/],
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
    ['a collection without a name', file({}, [inCollections(entry(1, 1), '')]), /collection whose name is not readable/],
    ['a name with spaces around it', file({}, [inCollections(entry(1, 1), ' a')]), /name is not readable/],
    ['a name that is too long', file({}, [inCollections(entry(1, 1), 'a'.repeat(61))]), /name is not readable/],
    ['collections that are no list', file({}, [{ ...entry(1, 1), collections: 'a' }]), /name is not readable/],
    ['a collection twice', file({}, [inCollections(entry(1, 1), 'a', 'A')]), /same collection twice/],
    ['collections without a date', file({}, [{ ...entry(1, 1), collections: ['a'] }]), /collections without a valid date/],
    ['null as an entry', file({}, [null]), /Entry 1 is not readable/],
  ])('is refused as a whole: %s', (_, text, reason) => {
    expect(() => readNotebook(text, surahs)).toThrow(NotebookFileError)
    expect(() => readNotebook(text, surahs)).toThrow(reason)
  })
})

describe('collections', () => {
  const none = entry(1, 1, '', null)

  it('reads files from before there were collections', () => {
    const { collections: _, collectionsUpdatedAt: __, ...old } = entry(2, 255, 'text')
    expect(readNotebook(file({ version: 1 }, [old]), surahs).entries).toEqual([entry(2, 255, 'text')])
    expect(complete(old)).toEqual(entry(2, 255, 'text'))
  })

  it('are part of an export, also without a bookmark or a note', () => {
    const entries = [inCollections(none, 'Duʿāʾ', 'صبر')]
    expect(readNotebook(writeNotebook(only(...entries), now), surahs).entries).toEqual(entries)
  })

  it('exist as long as an ayah is in them', () => {
    const inside = withCollection(none, 'Patience', true, now)
    expect(inside).toEqual({ ...none, collections: ['Patience'], collectionsUpdatedAt: now.toISOString() })
    expect(isEmpty(inside)).toBe(false)
    expect(withCollection(inside, 'patience', true, new Date())).toBe(inside)
    expect(withCollection(inside, 'PATIENCE', false, now)).toEqual(none)
    expect(withCollection(none, 'Patience', false, now)).toBe(none)
  })

  it('get another name, and become one if the ayah is already in it', () => {
    const both = inCollections(none, 'a', 'b')
    expect(withRenamed(both, 'a', 'c', now).collections).toEqual(['b', 'c'])
    expect(withRenamed(both, 'a', 'b', now).collections).toEqual(['b'])
    expect(withRenamed(both, 'a', 'A', now).collections).toEqual(['A', 'b'])
    expect(withRenamed(both, 'x', 'y', now)).toBe(both)
  })

  it('are counted once for different capital letters', () => {
    expect(listCollections([inCollections(none, 'b'), inCollections(entry(1, 2), 'a', 'B')])).toEqual([
      { name: 'a', count: 1 },
      { name: 'b', count: 2 },
    ])
    expect(cleanName('  two \n words ')).toBe('two words')
  })

  it('are added by an import, and never removed', () => {
    const mine = inCollections(entry(1, 1, 'mine'), 'a')
    for (const choice of ['both', 'mine', 'file'] as const) {
      expect(mergeEntry(mine, entry(1, 1), choice, now)).toEqual(mine)
      expect(mergeEntry(mine, inCollections(entry(1, 1), 'A'), choice, now)).toEqual(mine)
      expect(mergeEntry(mine, inCollections(entry(1, 1), 'b'), choice, now)).toMatchObject({ note: 'mine', collections: ['a', 'b'] })
      expect(mergeEntry(entry(1, 1), inCollections(entry(1, 1), 'b'), choice, now)).toEqual(inCollections(entry(1, 1), 'b'))
    }
    const notebook = new Map([[keyOf(mine), mine]])
    const imported = [inCollections(entry(1, 1), 'A'), inCollections(entry(1, 2), 'a', 'b')]
    expect(compareNotebooks(notebook, new Map(), NO_PROGRESS, only(...imported))).toMatchObject({ collections: 2, newInCollections: 1 })
  })
})

describe('journal', () => {
  const ID = '3272beb7-10ff-4830-94de-98749307900f'
  const text = (change: Partial<JournalEntry> = {}): JournalEntry => ({ id: ID, day: '2026-01-02', text: 'mine', createdAt: T1, updatedAt: T1, ...change })
  const withJournal = (...journal: unknown[]) => file({ journal })

  it('is part of an export, the newest day first', () => {
    const journal = [text(), text({ id: ID.replace('3', '4'), day: '2026-02-01', text: 'آية\n2:255' })]
    expect(readNotebook(writeNotebook({ ...only(), journal }, now), surahs).journal).toEqual([journal[1], journal[0]])
  })

  it('is empty in files from before there was a journal', () => {
    for (const version of [1, 2]) {
      const { journal: _, ...old } = JSON.parse(file({ version }))
      expect(readNotebook(JSON.stringify(old), surahs).journal).toEqual([])
    }
  })

  it.each<[string, string, RegExp]>([
    ['no journal', file({ journal: undefined }), /journal is missing/],
    ['no list', file({ journal: {} }), /journal is missing/],
    ['another ID', withJournal(text({ id: 'x' })), /Journal entry 1 has no valid ID/],
    ['an impossible day', withJournal(text(), text({ day: '2026-02-30' })), /Journal entry 2 has no valid date/],
    ['a bad time', withJournal(text({ updatedAt: 'x' })), /no valid date/],
    ['no text', withJournal(text({ text: ' ' })), /no text/],
    ['an unknown field', withJournal({ ...text(), mood: 1 }), /“mood”/],
    ['an entry twice', withJournal(text(), text({ text: 'x' })), /journal entry twice/],
  ])('is refused as a whole: %s', (_, content, reason) => {
    expect(() => readNotebook(content, surahs)).toThrow(NotebookFileError)
    expect(() => readNotebook(content, surahs)).toThrow(reason)
  })

  it('is added by an import, and nothing is lost', () => {
    const theirs = text({ text: 'theirs', updatedAt: T2 })
    expect(mergeJournal(undefined, theirs, 'mine', now)).toEqual(theirs)
    expect(mergeJournal(text(), theirs, 'mine', now)).toEqual(text())
    expect(mergeJournal(text(), theirs, 'file', now)).toEqual(theirs)
    const both = mergeJournal(text(), theirs, 'both', now)
    expect(both).toEqual(text({ text: 'mine\n\ntheirs', updatedAt: now.toISOString() }))
    expect(mergeJournal(both, theirs, 'both', new Date())).toEqual(both)
    expect(compareNotebooks(new Map(), new Map([[ID, text()]]), NO_PROGRESS, { ...only(), journal: [theirs, text({ id: ID.replace('3', '4') })] })).toMatchObject(
      { journal: 2, newJournal: 1, differentJournal: 1 },
    )
  })

  it('counts as copied only while it is the same as in the file', () => {
    const copy = copyOf({ ...only(), journal: [text()] }, T1)
    expect(isCopied(text(), copy)).toBe(true)
    expect(isCopied(text({ day: '2026-01-03' }), copy)).toBe(false)
    expect(isCopied(text({ text: 'x' }), copy)).toBe(false)
  })

  it('links the ayahs that a text names, and changes nothing in it', () => {
    const written = '2:255, (3:8) 2:287 115:1 05:30 1:2:3 2026-01:02 114:6\n2:1-5'
    const parts = splitReferences(written, surahs)
    expect(parts.map((part) => part.text).join('')).toBe(written)
    expect(parts.filter((part) => part.to).map((part) => part.text)).toEqual(['2:255', '3:8', '114:6', '2:1'])
    expect(splitReferences('', surahs)).toEqual([])
  })
})

describe('reading plan and passages', () => {
  const ID = '3272beb7-10ff-4830-94de-98749307900f'
  const plan = (change: Partial<Plan> = {}): Plan => ({ id: ID, unit: 'juz', amount: 1, first: 1, days: ['2026-03-10'], place: { surah: 2, ayah: 150 }, ...change })
  const passage = (change: Partial<Passage> = {}): Passage => ({ surah: 112, from: 1, to: 4, revised: '2026-03-10', next: '2026-03-13', pause: 3, ...change })
  const progress = { plan: plan(), passages: [passage({ surah: 2, from: 255, to: 255, revised: null, next: null, pause: 0 }), passage()] }

  it('are part of an export', () => {
    expect(readNotebook(writeNotebook({ ...only(), ...progress }, now), surahs)).toMatchObject(progress)
    expect(readNotebook(writeNotebook(only(), now), surahs)).toMatchObject({ plan: null, passages: [] })
  })

  it('are empty in files from before they were exported', () => {
    const { plan: _, passages: __, ...old } = JSON.parse(file({ version: 3 }))
    expect(readNotebook(JSON.stringify(old), surahs)).toMatchObject({ plan: null, passages: [] })
    expect(() => readNotebook(JSON.stringify({ ...old, journal: undefined }), surahs)).toThrow(/journal is missing/)
  })

  it.each<[string, object, RegExp]>([
    ['no plan', { plan: undefined }, /missing/],
    ['no list of passages', { passages: null }, /missing/],
    ['another unit', { plan: { ...plan(), unit: 'ruku' } }, /reading plan is not readable/],
    ['another ID', { plan: plan({ id: 'x' }) }, /reading plan is not readable/],
    ['an impossible day', { plan: plan({ days: ['2026-02-30'] }) }, /reading plan is not readable/],
    ['more days than portions', { plan: plan({ first: 30, days: ['2026-03-10', '2026-03-11'] }) }, /reading plan is not readable/],
    ['a place that does not exist', { plan: plan({ place: { surah: 1, ayah: 8 } }) }, /place that does not exist/],
    ['an unreadable place', { plan: { ...plan(), place: 5 } }, /place that does not exist/],
    ['an unknown field of the plan', { plan: { ...plan(), goal: 1 } }, /“goal”/],
    ['ayahs that do not exist', { passages: [passage(), passage({ to: 5 })] }, /Passage 2 to memorize does not exist/],
    ['an unknown pause', { passages: [passage({ pause: 2 })] }, /Passage 1 to memorize is not readable/],
    ['an impossible day of a passage', { passages: [passage({ next: '2026-13-01' })] }, /not readable/],
    ['an unknown field of a passage', { passages: [{ ...passage(), score: 1 }] }, /“score”/],
    ['a passage twice', { passages: [passage(), passage({ revised: null })] }, /memorize twice/],
  ])('are refused as a whole: %s', (_, change, reason) => {
    expect(() => readNotebook(file(change), surahs)).toThrow(NotebookFileError)
    expect(() => readNotebook(file(change), surahs)).toThrow(reason)
  })

  it('keeps one plan: the only one, the one with more read, or the chosen one', () => {
    const further = plan({ days: ['2026-03-10', '2026-03-11'] })
    const other = plan({ id: ID.replace('3', '4'), days: [] })
    expect(mergePlan(null, further, 'mine')).toBe(further)
    expect(mergePlan(further, null, 'file')).toBe(further)
    const mine = plan()
    expect(mergePlan(mine, further, 'mine')).toBe(further)
    expect(mergePlan(further, mine, 'file')).toBe(further)
    expect(mergePlan(mine, plan(), 'file')).toBe(mine)
    expect(mergePlan(mine, other, 'mine')).toBe(mine)
    expect(mergePlan(mine, other, 'file')).toBe(other)
  })

  it('adds passages, and keeps the one that was revised last', () => {
    const mine = [passage(), passage({ surah: 113 })]
    const later = passage({ revised: '2026-03-12', next: '2026-03-19', pause: 7 })
    const added = passage({ from: 2 })
    expect(mergePassages(mine, [later, added])).toEqual([later, mine[1], added])
    // An older or equal one changes nothing.
    expect(mergePassages(mine, [passage({ revised: null }), passage({ surah: 113, next: null })])).toBe(mine)
    expect(compareNotebooks(new Map(), new Map(), { plan: plan(), passages: mine }, { ...only(), plan: plan({ id: 'x' }), passages: [later, added] })).toMatchObject(
      { isPlanNew: false, isPlanDifferent: true, passages: 2, newPassages: 1, revisedPassages: 1 },
    )
  })

  it('count as copied only while they are the same as in the file', () => {
    const copy = copyOf({ ...only(), ...progress }, T1)
    expect(isCopied(plan(), copy)).toBe(true)
    // The place changes with every page, and is not worth a reminder.
    expect(isCopied(plan({ place: null }), copy)).toBe(true)
    expect(isCopied(plan({ days: [] }), copy)).toBe(false)
    expect(isCopied(passage(), copy)).toBe(true)
    expect(isCopied(passage({ next: null }), copy)).toBe(false)
    expect(isCopied(passage({ from: 2 }), copy)).toBe(false)
    // A file without them does not make an earlier file worthless.
    const without = withEarlierProgress(copyOf(only(entry(1, 1)), T2), { ...copy, entries: { ...copy.entries, '1:2': 5 } })
    expect(isCopied(plan(), without) && isCopied(passage(), without) && isCopied(entry(1, 1), without)).toBe(true)
    expect(without.entries).not.toHaveProperty('1:2')
  })
})

describe('copy', () => {
  it('still counts copies that were made before there were collections', () => {
    const before = { exportedAt: T1, entries: { '1:1': 513752352 } }
    expect(copyOf(only(entry(1, 1, 'text')), T1).entries).toEqual(before.entries)
    expect(isCopied(inCollections(entry(1, 1, 'text'), 'a'), before)).toBe(false)
  })


  it('counts an entry as copied only while it is the same as in the file', () => {
    const saved = entry(1, 1, 'text')
    const copy = copyOf(only(saved), T1)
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
    expect(compareNotebooks(notebook, new Map(), NO_PROGRESS, only(...imported))).toEqual({ bookmarks: 3, notes: 3, newBookmarks: 2, newNotes: 1, collections: 0, newInCollections: 0, journal: 0, newJournal: 0, differentJournal: 0, differentNotes: 1,
      plan: null, isPlanNew: false, isPlanDifferent: false, passages: 0, newPassages: 0, revisedPassages: 0 })
  })
})
