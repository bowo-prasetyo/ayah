import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { positionBeforeReload, preferences, savePosition } from '../stores/preferences.ts'

const DELAY = 200

/** Remembers which ayah is being read, and keeps it in place when the text changes size. */
export function useReadingPlace(surah: () => number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Where the application itself scrolled to. Only scrolling by the reader changes the position. */
  let settledAt: number | null = null

  /** The bottom of the sticky header, where the visible text starts. */
  const textTop = () => document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0

  /** The first ayah that is at least partly visible. */
  function currentAyah() {
    const top = textTop()
    const ayahs = [...document.querySelectorAll<HTMLElement>('.ayahs li')]
    const index = ayahs.findIndex((element) => element.getBoundingClientRect().bottom > top + 1)
    return index < 0 ? null : { number: index + 1, element: ayahs[index]! }
  }

  /** Also notes the ayah in the browser's history, so that reloading or going back returns to it. */
  function save(ayah: number) {
    savePosition({ surah: surah(), ayah })
    history.replaceState({ ...history.state, ayah }, '')
  }

  /** The ayah that was being read when this address was last open in this tab, or null. */
  function previousPlace(): number | null {
    // Browsers ignore a change of the history while the page unloads, but do save the position.
    const beforeReload = positionBeforeReload()
    if (beforeReload?.surah === surah()) return beforeReload.ayah
    const ayah: unknown = history.state?.ayah
    return typeof ayah === 'number' ? ayah : null
  }

  /** Records an ayah that was opened, rather than reached by scrolling. */
  function settle(ayah: number) {
    clearTimeout(timer)
    timer = undefined
    settledAt = window.scrollY
    save(ayah)
  }

  function onScroll() {
    if (settledAt !== null && Math.abs(window.scrollY - settledAt) < 2) return
    settledAt = null
    clearTimeout(timer)
    timer = setTimeout(() => savePending(), DELAY)
  }

  /** Saves a position that is still waiting for the delay, if there is one. */
  function savePending(savePlace = save) {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    const current = currentAyah()
    if (current) savePlace(current.number)
  }

  // Closing or reloading the page does not unmount the component. Phones often report only that the
  // page is hidden, and may close it later without another event.
  const onHidden = () => {
    if (document.visibilityState === 'hidden') savePending()
  }

  watch(
    () => [preferences.textSize, preferences.lineSpacing],
    async () => {
      const current = window.scrollY > 0 && currentAyah()
      if (!current) return
      const before = current.element.getBoundingClientRect()
      const partRead = (textTop() - before.top) / before.height
      await nextTick()
      const after = current.element.getBoundingClientRect()
      window.scrollBy(0, after.top + partRead * after.height - textTop())
      settledAt = window.scrollY
    },
  )

  const onPageHide = () => savePending()

  onMounted(() => {
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', onPageHide)
    document.addEventListener('visibilitychange', onHidden)
  })
  onBeforeUnmount(() => {
    // The text is still on the page, but the history already belongs to the next address.
    savePending((ayah) => savePosition({ surah: surah(), ayah }))
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pagehide', onPageHide)
    document.removeEventListener('visibilitychange', onHidden)
  })

  return { settle, previousPlace }
}
