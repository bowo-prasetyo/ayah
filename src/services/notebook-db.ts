import type { AyahRef } from '../types/quran.ts'
import { complete, isEmpty, type Entry, type JournalEntry, type Notebook, type SavedEntry } from './notebook.ts'

/** Every website of the same GitHub account shares this storage, so the name says whose it is. */
const NAME = 'ayah-notebook'
/** Version 2 added the journal. */
const VERSION = 2
const ENTRIES = 'entries'
const JOURNAL = 'journal'

let opened: Promise<IDBDatabase> | undefined

function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION)
    request.onupgradeneeded = ({ oldVersion }) => {
      // The key sorts entries in the order of the Qur'an.
      if (oldVersion < 1) request.result.createObjectStore(ENTRIES, { keyPath: ['surah', 'ayah'] })
      if (oldVersion < 2) request.result.createObjectStore(JOURNAL, { keyPath: 'id' })
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      // Another tab has a newer version of Ayah, or the browser deleted the data. The next use opens it again.
      database.onversionchange = () => {
        database.close()
        opened = undefined
      }
      database.onclose = () => (opened = undefined)
      resolve(database)
    }
  })
  opened.catch(() => (opened = undefined))
  return opened
}

/** Runs one transaction. It is complete only when the browser has saved all of it, otherwise nothing changes. */
async function transact<T>(
  mode: IDBTransactionMode,
  work: (entries: IDBObjectStore, journal: IDBObjectStore) => () => T,
): Promise<T> {
  const database = await open()
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction([ENTRIES, JOURNAL], mode, { durability: 'strict' })
    transaction.onabort = () => reject(transaction.error ?? failure)
    let failure: unknown = new Error('The notebook could not be saved')
    let result: () => T
    transaction.oncomplete = () => resolve(result())
    try {
      result = work(transaction.objectStore(ENTRIES), transaction.objectStore(JOURNAL))
    } catch (error) {
      failure = error
      transaction.abort()
    }
  })
}

export const readAll = () =>
  transact('readonly', (entries, journal): (() => Notebook) => {
    const saved = entries.getAll() as IDBRequest<SavedEntry[]>
    const texts = journal.getAll() as IDBRequest<JournalEntry[]>
    return () => ({ entries: saved.result.map(complete), journal: texts.result })
  })

export interface Changes {
  entries?: { ref: AyahRef; change: (saved: Entry | undefined) => Entry }[]
  journal?: { id: string; change: (saved: JournalEntry | undefined) => JournalEntry }[]
}

/**
 * Changes entries, all or none. Every change starts from what is saved at that moment, so that two
 * tabs do not overwrite each other. A change that throws an error undoes everything. An entry that
 * has become empty is deleted.
 */
export async function changeNotebook(changes: Changes): Promise<Notebook> {
  let failure: unknown
  const changed: Notebook = { entries: [], journal: [] }

  function apply<Saved, Item>(store: IDBObjectStore, key: IDBValidKey, change: (saved: Saved | undefined) => Item, isGone: (item: Item) => boolean, list: Item[]) {
    const request = store.get(key) as IDBRequest<Saved | undefined>
    request.onsuccess = () => {
      try {
        const item = change(request.result)
        list.push(item)
        if (isGone(item)) store.delete(key)
        else store.put(item)
      } catch (error) {
        failure ??= error
        if (failure === error) store.transaction.abort()
      }
    }
  }

  try {
    return await transact('readwrite', (entries, journal) => {
      for (const { ref, change } of changes.entries ?? []) {
        const fromSaved = (saved: SavedEntry | undefined) => change(saved && complete(saved))
        apply(entries, [ref.surah, ref.ayah], fromSaved, isEmpty, changed.entries)
      }
      for (const { id, change } of changes.journal ?? []) {
        apply(journal, id, change, (entry) => entry.text === '', changed.journal)
      }
      return () => changed
    })
  } catch (error) {
    throw failure ?? error
  }
}

export const deleteAll = () =>
  transact('readwrite', (entries, journal) => {
    entries.clear()
    journal.clear()
    return () => undefined
  })
