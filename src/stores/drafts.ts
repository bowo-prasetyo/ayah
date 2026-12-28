import { reactive, watch } from 'vue'

/**
 * Texts that are being written. Kept until they are saved or cancelled, also while other pages are
 * open, and after a reload: phones often close a page in the background, and load it again later.
 */
export function keepDrafts<Draft extends object>(storageKey: string, isKey: RegExp, fields: (keyof Draft)[]): Map<string, Draft> {
  function read(): [string, Draft][] {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')
      return (saved as [string, Draft][]).filter(
        ([key, draft]) => isKey.test(key) && fields.every((field) => typeof draft[field] === 'string'),
      )
    } catch {
      return []
    }
  }
  const drafts = reactive(new Map<string, Draft>(read())) as Map<string, Draft>
  watch(drafts, () => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify([...drafts]))
    } catch {
      // Storage can be blocked. The draft is still in memory.
    }
  })
  return drafts
}
