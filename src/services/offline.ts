import { computed, shallowRef, watch } from 'vue'
import { preferences } from '../stores/preferences.ts'
import { translationFile } from './quran-data.ts'
import { OPTIONAL_TRANSLATIONS, type TranslationId } from './translations.ts'

const HOUR = 3_600_000

/**
 * Whether the application, its font, the whole Qur'an text and the English translation are saved on the device. It is "ready"
 * only after the service worker has compared its list of files with what is saved. That it exists is
 * not enough: browsers can delete the files and keep the service worker.
 */
export const offlineStatus = shallowRef<'saving' | 'ready' | 'failed' | 'unsupported'>('saving')

/** The optional translations that are saved. Null until the service worker has told. */
export const savedTranslations = shallowRef<TranslationId[] | null>(null)

/** The chosen translations that are not saved. */
export const unsavedChoices = computed(() =>
  OPTIONAL_TRANSLATIONS.filter((id) => preferences.translations.includes(id) && !savedTranslations.value?.includes(id)),
)

/** Whether a new version has been saved, and waits until the reader loads it. */
export const updateReady = shallowRef(false)

/**
 * Whether a saved version of Ayah was already in use, so that another one is an update. It changes only
 * with the event: on a busy first visit, WebKit can set `navigator.serviceWorker.controller` to the first
 * version before it reports that this version is installed.
 */
let controlled = false

let registration: ServiceWorkerRegistration | undefined
let lastCheck = 0
let loadingUpdate = false
let verifying = false
let verifyAgain = false

interface Answer {
  /** How many files are missing, without the optional translations. */
  missing: number
  translations: string[]
}
const addressOf = (id: TranslationId) => `data/${translationFile(id)}`

/**
 * Asks the service worker what is missing, after saving it or removing a translation if that is asked. Null if it cannot
 * tell or does not answer. The chosen translations are always wanted.
 */
async function ask(worker: ServiceWorker, type: 'COUNT_MISSING' | 'SAVE_MISSING' | 'REMOVE', timeout: number, id?: TranslationId) {
  const wanted = OPTIONAL_TRANSLATIONS.filter((item) => preferences.translations.includes(item) || (type === 'SAVE_MISSING' && item === id))
  const request = { type, translations: wanted.map(addressOf), remove: type === 'REMOVE' && id ? addressOf(id) : undefined }
  const answer = await new Promise<Answer | null>((resolve) => {
    const { port1, port2 } = new MessageChannel()
    const done = (result: Answer | null) => {
      clearTimeout(timer)
      port1.close()
      resolve(result)
    }
    // The worker of version 1.11.1 or earlier sends only the number. It saves all translations.
    port1.onmessage = ({ data }) =>
      done(typeof data === 'number' ? { missing: data, translations: OPTIONAL_TRANSLATIONS.map(addressOf) } : data)
    worker.postMessage(request, [port2])
    const timer = setTimeout(done, timeout, null)
  })
  if (answer) savedTranslations.value = OPTIONAL_TRANSLATIONS.filter((item) => answer.translations.includes(addressOf(item)))
  return answer
}

/** Finds out whether everything is still saved, and saves what is missing. */
async function verify() {
  // For example when the connection comes back during an attempt that is about to fail.
  verifyAgain = verifying
  if (verifying) return
  const worker = registration?.active
  if (!worker) return
  verifying = true
  let answer: Answer | null = null
  try {
    answer = await ask(worker, 'COUNT_MISSING', 10_000)
    if (answer && (answer.missing > 0 || unsavedChoices.value.length > 0) && navigator.onLine) {
      offlineStatus.value = 'saving'
      answer = await ask(worker, 'SAVE_MISSING', 5 * 60_000)
    }
  } catch {
    // Unexpected. Not known to be ready, so the next check tries again.
  } finally {
    // Whatever happens, never block later checks or keep an old "ready".
    verifying = false
    offlineStatus.value = answer?.missing === 0 ? 'ready' : 'failed'
  }
  if (verifyAgain && (answer?.missing !== 0 || unsavedChoices.value.length > 0)) verify()
}

/** Saves a translation without showing it. Returns whether that worked. */
export async function saveTranslation(id: TranslationId) {
  const worker = registration?.active
  if (worker) await ask(worker, 'SAVE_MISSING', 5 * 60_000, id).catch(() => null)
  return savedTranslations.value?.includes(id) ?? false
}

/** Removes a saved translation. One that is shown would be saved again. */
export async function removeTranslation(id: TranslationId) {
  const worker = registration?.active
  if (worker) await ask(worker, 'REMOVE', 10_000, id).catch(() => null)
  return !savedTranslations.value?.includes(id)
}

function follow(worker: ServiceWorker | null) {
  worker?.addEventListener('statechange', () => {
    if (worker.state === 'installed' && controlled) updateReady.value = true
    if (worker.state === 'redundant' && offlineStatus.value === 'saving') offlineStatus.value = 'failed'
  })
}

async function register() {
  lastCheck = Date.now()
  try {
    registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  } catch {
    offlineStatus.value = 'failed'
    return
  }
  verify()
  if (registration.waiting && controlled) updateReady.value = true
  follow(registration.installing)
  const current = registration
  current.addEventListener('updatefound', () => follow(current.installing))
}

/** Checks what is saved, or tries again after a failure. Looks for a new version at most every hour. */
function check() {
  if (document.visibilityState === 'hidden') return
  if (!registration?.active) {
    if (offlineStatus.value !== 'failed') return // still saving for the first time
    offlineStatus.value = 'saving'
    register()
    return
  }
  verify()
  if (Date.now() - lastCheck > HOUR) {
    lastCheck = Date.now()
    registration.update().catch(() => {}) // offline
  }
}

/** Saves the application for offline reading. */
export function startOffline() {
  // The development server has no service worker.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    offlineStatus.value = 'unsupported'
    return
  }

  controlled = navigator.serviceWorker.controller !== null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (loadingUpdate) return location.reload()
    verify()
    // The new version was loaded in another tab. This tab keeps its page until the reader decides.
    if (controlled) updateReady.value = true
    controlled = true
  })
  watch(
    () => preferences.translations,
    () => {
      if (unsavedChoices.value.length > 0) verify()
    },
  )
  document.addEventListener('visibilitychange', check)
  window.addEventListener('online', check)

  // Saving must not slow down the first page.
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

export function loadUpdate() {
  loadingUpdate = true
  if (registration?.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
  else location.reload()
}
