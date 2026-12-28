import { shallowRef } from 'vue'

const FAMILY = 'Scheherazade New'
const TIMEOUT = 10_000

/** Whether the reader chose to see the Qur'an text in a font of the device. Asked again on every visit. */
export const deviceFontChosen = shallowRef(false)

let loaded = false
let attempts = 0

/**
 * Loads the font of the Qur'an text, and tells whether that succeeded within the time limit.
 *
 * This is not left to @font-face in the stylesheet, because browsers then draw the text in other
 * fonts when the font fails or takes long. Those can place Qur'anic marks wrongly.
 */
export async function loadQuranFont(): Promise<boolean> {
  if (loaded) return true
  // A new object for every attempt, because a failed one cannot be loaded again. A new address too, because
  // Safari does not ask again for one that failed. The first address is the one that index.html preloads.
  const again = attempts++ > 0 ? `?attempt=${attempts}` : ''
  const font = new FontFace(FAMILY, `url("${import.meta.env.BASE_URL}fonts/scheherazade-new/scheherazade-new-regular.woff2${again}")`)
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('The font took too long to load')), TIMEOUT)
  })
  try {
    await Promise.race([font.load(), timeout])
    document.fonts.add(font)
    loaded = true
  } catch {
    // The caller explains it to the reader.
  } finally {
    clearTimeout(timer)
  }
  return loaded
}
