import { reactive, watch } from 'vue'

/** Different for every page that is open, and after every reload. */
const PAGE = Math.random().toString(36).slice(2)

/**
 * Texts that are being written. They are kept until they are saved or cancelled:
 * - for this tab, in the session storage, so that they are there at once after a reload;
 * - on the device, because phones often close the browser in the background, and a new start has a new
 *   session. A page holds a lock as long as it has drafts, so that no other page takes them over.
 */
export function keepDrafts<Draft extends object>(storageKey: string, isKey: RegExp, fields: (keyof Draft)[]) {
  function parse(stored: string | null): [string, Draft][] {
    try {
      return (JSON.parse(stored ?? '[]') as [string, Draft][]).filter(
        ([key, draft]) => isKey.test(key) && fields.every((field) => typeof draft[field] === 'string'),
      )
    } catch {
      return []
    }
  }
  function fromSession() {
    try {
      return parse(sessionStorage.getItem(storageKey))
    } catch {
      return []
    }
  }
  const drafts = reactive(new Map<string, Draft>(fromSession())) as Map<string, Draft>

  const prefix = `${storageKey}:`
  const ownKey = `${prefix}${PAGE}`
  let release: (() => void) | null = null
  let holding = false

  /** Saves the drafts on the device, once this page holds its lock. */
  function saveOnDevice() {
    if (!navigator.locks) return
    if (holding) {
      try {
        if (drafts.size > 0) return localStorage.setItem(ownKey, JSON.stringify([...drafts]))
        localStorage.removeItem(ownKey)
      } catch {
        // Storage can be blocked or full. The draft is still in memory.
      }
      holding = false
      release?.()
      release = null
    } else if (drafts.size > 0 && !release) {
      release = () => {}
      navigator.locks
        .request(ownKey, () => {
          holding = true
          const held = new Promise<void>((resolve) => (release = resolve))
          saveOnDevice()
          return held
        })
        .catch(() => (release = null))
    }
  }

  function save() {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify([...drafts]))
    } catch {
      // See above.
    }
    saveOnDevice()
  }
  watch(drafts, save)
  if (drafts.size > 0) saveOnDevice()

  /**
   * Takes over the drafts of pages that no longer exist, except those that have nothing unsaved.
   * Calls "before" just before the first one appears.
   */
  async function recover(isUnsaved: (key: string, draft: Draft) => boolean, before: () => void) {
    if (!navigator.locks) return
    // One page at a time.
    await navigator.locks.request(`${prefix}recovery`, async () => {
      const { held = [] } = await navigator.locks.query()
      const open = new Set(held.map(({ name }) => name))
      for (const key of Object.keys(localStorage).filter((name) => name.startsWith(prefix) && !open.has(name))) {
        const all = parse(localStorage.getItem(key))
        // A text that this page also has, but different, stays where it is until this one is finished.
        const conflicts = all.filter(([id, draft]) => drafts.has(id) && JSON.stringify(drafts.get(id)) !== JSON.stringify(draft))
        const lost = all.filter(([id, draft]) => !drafts.has(id) && isUnsaved(id, draft))
        if (lost.length > 0) before()
        for (const [id, draft] of lost) drafts.set(id, draft)
        // Now, and not when the watcher runs: they must never be in neither place.
        if (lost.length > 0) localStorage.setItem(ownKey, JSON.stringify([...drafts]))
        if (conflicts.length > 0) localStorage.setItem(key, JSON.stringify(conflicts))
        else localStorage.removeItem(key)
      }
    })
  }

  /** Deletes all drafts, also those of pages that no longer exist. */
  function clear() {
    drafts.clear()
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) localStorage.removeItem(key)
    } catch {
      // Blocked storage has no drafts.
    }
  }

  return { drafts, recover, clear }
}
