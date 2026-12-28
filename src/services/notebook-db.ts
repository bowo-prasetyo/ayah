import type { AyahRef } from '../types/quran.ts'
import { complete, isEmpty, type Entry, type SavedEntry } from './notebook.ts'

/** Every website of the same GitHub account shares this storage, so the name says whose it is. */
const NAME = 'ayah-notebook'
const STORE = 'entries'

let opened: Promise<IDBDatabase> | undefined

function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, 1)
    // The key sorts entries in the order of the Qur'an.
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: ['surah', 'ayah'] })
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
async function transact<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => () => T): Promise<T> {
  const database = await open()
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE, mode, { durability: 'strict' })
    transaction.onabort = () => reject(transaction.error ?? failure)
    let failure: unknown = new Error('The notebook could not be saved')
    let result: () => T
    transaction.oncomplete = () => resolve(result())
    try {
      result = work(transaction.objectStore(STORE))
    } catch (error) {
      failure = error
      transaction.abort()
    }
  })
}

export const readAll = () =>
  transact('readonly', (store) => {
    const request = store.getAll() as IDBRequest<SavedEntry[]>
    return () => request.result.map(complete)
  })

/**
 * Changes entries, all or none. Every change starts from what is saved at that moment, so that two
 * tabs do not overwrite each other. A change that throws an error undoes everything.
 */
export async function changeEntries(changes: { ref: AyahRef; change: (saved: Entry | undefined) => Entry }[]): Promise<Entry[]> {
  let failure: unknown
  const changed: Entry[] = []
  try {
    return await transact('readwrite', (store) => {
      for (const { ref, change } of changes) {
        const key = [ref.surah, ref.ayah]
        const request = store.get(key) as IDBRequest<SavedEntry | undefined>
        request.onsuccess = () => {
          try {
            const entry = change(request.result && complete(request.result))
            changed.push(entry)
            if (isEmpty(entry)) store.delete(key)
            else store.put(entry)
          } catch (error) {
            failure ??= error
            if (failure === error) store.transaction.abort()
          }
        }
      }
      return () => changed
    })
  } catch (error) {
    throw failure ?? error
  }
}

export const deleteAll = () =>
  transact('readwrite', (store) => {
    store.clear()
    return () => undefined
  })
