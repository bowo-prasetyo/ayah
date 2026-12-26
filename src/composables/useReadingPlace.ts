import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { preferences, savePosition } from '../stores/preferences.ts'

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

  /** Records an ayah that was opened, rather than reached by scrolling. */
  function settle(ayah: number) {
    clearTimeout(timer)
    settledAt = window.scrollY
    savePosition({ surah: surah(), ayah })
  }

  function onScroll() {
    if (settledAt !== null && Math.abs(window.scrollY - settledAt) < 2) return
    settledAt = null
    clearTimeout(timer)
    timer = setTimeout(() => {
      const current = currentAyah()
      if (current) savePosition({ surah: surah(), ayah: current.number })
    }, DELAY)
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

  onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
  onBeforeUnmount(() => {
    clearTimeout(timer)
    window.removeEventListener('scroll', onScroll)
  })

  return { settle }
}
