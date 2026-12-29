import { reactive, shallowRef, watch } from 'vue'
import { DEFAULTS, parsePosition, parsePreferences } from '../services/preferences.ts'
import type { AyahRef } from '../types/quran.ts'
import { deleteHistory } from './history.ts'

const PREFERENCES_KEY = 'ayah:preferences'
const POSITION_KEY = 'ayah:position'

// Storage can be blocked or full. Reading must still work, so nothing is saved in that case.
const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // See above.
  }
}

export const preferences = reactive(parsePreferences(read(PREFERENCES_KEY)))
/** The preferences as they are stored, as far as this tab knows. */
let known = JSON.stringify(preferences)

/**
 * Takes over what another tab has changed. Otherwise, this tab would write its old preferences back with its next change,
 * and would save a translation again that the reader has removed.
 */
function followOtherTabs() {
  // What is stored now, because the event can be about an older change.
  const stored = parsePreferences(read(PREFERENCES_KEY))
  // The same translations are not loaded again.
  if (stored.translations.join() === preferences.translations.join()) stored.translations = preferences.translations
  known = JSON.stringify(stored)
  Object.assign(preferences, stored)
}

/** Where the reader last was. */
export const position = shallowRef<AyahRef | null>(parsePosition(read(POSITION_KEY)))

// Another tab has read on, or forgotten the place. The key is null when everything is deleted.
window.addEventListener('storage', ({ key, newValue }) => {
  if (key === POSITION_KEY || key === null) position.value = parsePosition(newValue)
  if (key === PREFERENCES_KEY || key === null) followOtherTabs()
})
// A page that comes back with the "Back" button was not told about changes.
window.addEventListener('pageshow', ({ persisted }) => {
  if (persisted) followOtherTabs()
})

const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
let reloadedAddress = navigation?.type === 'reload' ? location.hash : null

/** The saved position, once, if the current address was just reloaded. Otherwise null. */
export function positionBeforeReload(): AyahRef | null {
  if (reloadedAddress !== location.hash) return null
  reloadedAddress = null
  return position.value
}

export function savePosition(value: AyahRef) {
  position.value = value
  write(POSITION_KEY, value)
}

/** Shows the preferences on the page. The stylesheet does the rest. */
function apply() {
  const { dataset, style } = document.documentElement
  dataset.theme = preferences.theme
  dataset.lineSpacing = preferences.lineSpacing
  style.setProperty('--text-size', String(preferences.textSize / 100))
  // The bars of the browser follow the chosen theme too.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('[data-theme-color]')) {
    const theme = meta.dataset.themeColor
    if (preferences.theme === 'device') meta.media = `(prefers-color-scheme: ${theme})`
    else meta.media = preferences.theme === theme ? 'all' : 'not all'
  }
}

apply()

// After component updates ("post"), so that the reader can note its place before the text changes.
watch(
  preferences,
  () => {
    apply()
    // What another tab has stored is not written again: it may have stored something newer since.
    const current = JSON.stringify(preferences)
    if (current === known) return
    known = current
    write(PREFERENCES_KEY, preferences)
  },
  { flush: 'post' },
)

/** Restores the defaults, and forgets where the reader was. Bookmarks and notes stay. */
export function clearSavedData() {
  Object.assign(preferences, DEFAULTS)
  position.value = null
  write(POSITION_KEY, null)
  deleteHistory()
}
