import { nextTick, onBeforeUnmount, onMounted, readonly, ref, watch } from 'vue'
import { endVisit, visitPlace } from '../stores/history.ts'
import { outsideChanges } from '../stores/notebook.ts'
import { positionBeforeReload, preferences, savePosition } from '../stores/preferences.ts'

const DELAY = 200

/**
 * The last ayah of every history entry of the reader, by the ID in the entry's state. When the
 * reader leaves, the browser may already be at another entry, so the old one can no longer be
 * changed. This is only in memory: after a reload, the ayah in the entry's state is used.
 */
const places = new Map<string, number>()
let entries = 0

/**
 * Changes the state of the history entry on screen. Safari allows only 100 changes in 10 seconds. Then the
 * entry keeps its old state, but the reader's place must still be saved.
 */
function changeState(change: { place?: string; ayah?: number }) {
  try {
    history.replaceState({ ...history.state, ...change }, '')
  } catch {
    // The place is also in memory and in the storage.
  }
}

/** Remembers which ayah is being read, and keeps it in place when the text changes size. */
export function useReadingPlace(surah: () => number, ayah: () => number | null) {
  let timer: ReturnType<typeof setTimeout> | undefined
  /**
   * The ayah that the reader scrolled to, until it is saved. It is noted while scrolling, because Firefox can no
   * longer tell which ayah is visible while it closes the page.
   */
  let unsaved: number | null = null
  /** The ayah whose page is shown: the one at the top of the screen, or the last one when the end is visible. */
  const current = ref(1)
  /** Where the application itself scrolled to. Only scrolling by the reader changes the position. */
  let settledAt: number | null = null
  /** The history entry on screen. None while another one is being opened. */
  let entry: { id: string; surah: number } | null = null

  /** The bottom of the sticky header, where the visible text starts. */
  const textTop = () => document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0

  /** The first ayah that is at least partly visible. */
  function currentAyah() {
    const top = textTop()
    const ayahs = [...document.querySelectorAll<HTMLElement>('.ayahs li')]
    const index = ayahs.findIndex((element) => element.getBoundingClientRect().bottom > top + 1)
    return index < 0 ? null : { number: index + 1, element: ayahs[index]! }
  }

  function save(number: number) {
    if (!entry) return
    places.set(entry.id, number)
    savePosition({ surah: entry.surah, ayah: number })
    visitPlace({ surah: entry.surah, ayah: number })
    // While the reader leaves, the browser can already be at another entry. That one stays as it is.
    if (history.state?.place === entry.id && history.state.ayah !== number) changeState({ ayah: number })
  }

  /** The ayah that was being read when this history entry was last open, or null. */
  function previousPlace(): number | null {
    // Browsers ignore a change of the history while the page unloads, but do save the position.
    const beforeReload = positionBeforeReload()
    if (beforeReload?.surah === surah()) return beforeReload.ayah
    const state = history.state as { place?: unknown; ayah?: unknown } | null
    const inMemory = typeof state?.place === 'string' ? places.get(state.place) : undefined
    return inMemory ?? (typeof state?.ayah === 'number' ? state.ayah : null)
  }

  /** Records an ayah that was opened, rather than reached by scrolling. */
  function settle(number: number) {
    clearTimeout(timer)
    unsaved = null
    current.value = number
    settledAt = window.scrollY
    const known: unknown = history.state?.place
    const id = typeof known === 'string' ? known : `${performance.timeOrigin}-${++entries}`
    if (known !== id) changeState({ place: id, ayah: number })
    entry = { id, surah: surah() }
    save(number)
  }

  function onScroll() {
    if (!entry) return
    if (settledAt !== null && Math.abs(window.scrollY - settledAt) < 2) return
    settledAt = null
    unsaved = currentAyah()?.number ?? null
    const last = document.querySelector('.ayahs > li:last-child')
    const atEnd = last && last.getBoundingClientRect().bottom <= window.innerHeight
    current.value = (atEnd ? last.parentElement!.childElementCount : unsaved) ?? current.value
    clearTimeout(timer)
    timer = setTimeout(savePending, DELAY)
  }

  /** Saves a position that is still waiting for the delay, if there is one. */
  function savePending() {
    if (unsaved === null) return
    clearTimeout(timer)
    save(unsaved)
    unsaved = null
  }

  function leave() {
    savePending()
    entry = null
  }

  // Another address in the reader does not unmount the component. This runs before the new text is shown.
  watch([surah, ayah], leave)

  // Closing or reloading the page does not unmount the component. Phones often report only that the
  // page is hidden, and may close it later without another event.
  const onHidden = () => {
    if (document.visibilityState === 'hidden') savePending()
  }

  /** The part of an ayah that was last scrolled back to, and the scroll position that this gave. */
  let held: { element: HTMLElement; partRead: number; scrollY: number } | null = null

  /** Notes which part of which ayah is at the top. The returned function scrolls back to it. */
  function holdPlace(): () => void {
    // The browser may not have reported the reader's last scrolling yet. Later, it would look like our own.
    onScroll()
    let place = held
    // Scroll positions are rounded. Measured again after every change, the text would slowly move away.
    if (!place?.element.isConnected || Math.abs(window.scrollY - place.scrollY) >= 2) {
      const visible = window.scrollY > 0 && currentAyah()
      if (!visible) return () => {}
      const { top, height } = visible.element.getBoundingClientRect()
      // Not negative: a part of a pixel above the ayah would grow with the text.
      place = { element: visible.element, partRead: Math.max(0, (textTop() - top) / height), scrollY: 0 }
    }
    const { element, partRead } = place
    return () => {
      const { top, height } = element.getBoundingClientRect()
      // Safari cuts off fractions. Rounded up, the end of the ayah above never comes into view. The small
      // number is for errors of the calculation, which must not move a text that has not changed.
      window.scrollBy(0, Math.ceil(top + partRead * height - textTop() - 0.01))
      settledAt = window.scrollY
      held = { element, partRead, scrollY: window.scrollY }
    }
  }

  /** Changes what is shown with the ayahs, and keeps the text that is being read in place. */
  async function changeText(change: () => void) {
    // The page may still be about to show, or to scroll to, an ayah.
    await nextTick()
    const restore = holdPlace()
    change()
    await nextTick()
    restore()
  }

  watch(
    () => [preferences.textSize, preferences.lineSpacing, outsideChanges.value],
    async () => {
      const restore = holdPlace()
      await nextTick()
      restore()
    },
  )

  onMounted(() => {
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', savePending)
    document.addEventListener('visibilitychange', onHidden)
  })
  onBeforeUnmount(() => {
    leave()
    endVisit()
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pagehide', savePending)
    document.removeEventListener('visibilitychange', onHidden)
  })

  return { current: readonly(current), settle, previousPlace, changeText }
}
