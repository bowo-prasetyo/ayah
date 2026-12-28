import { shallowRef } from 'vue'

const HOUR = 3_600_000

/**
 * Whether the application, its font, the whole Qur'an text and its translation are saved on the device. It is "ready"
 * only after the service worker has compared its list of files with what is saved. That it exists is
 * not enough: browsers can delete the files and keep the service worker.
 */
export const offlineStatus = shallowRef<'saving' | 'ready' | 'failed' | 'unsupported'>('saving')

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

/** Asks the service worker how many files are missing. Null if it cannot tell or does not answer. */
function ask(worker: ServiceWorker, type: 'COUNT_MISSING' | 'SAVE_MISSING', timeout: number) {
  return new Promise<number | null>((resolve) => {
    const { port1, port2 } = new MessageChannel()
    const done = (missing: number | null) => {
      clearTimeout(timer)
      port1.close()
      resolve(missing)
    }
    port1.onmessage = ({ data }) => done(data)
    worker.postMessage({ type }, [port2])
    const timer = setTimeout(done, timeout, null)
  })
}

/** Finds out whether everything is still saved, and saves what is missing. */
async function verify() {
  // For example when the connection comes back during an attempt that is about to fail.
  verifyAgain = verifying
  if (verifying) return
  const worker = registration?.active
  if (!worker) return
  verifying = true
  let missing: number | null = null
  try {
    missing = await ask(worker, 'COUNT_MISSING', 10_000)
    if (missing && navigator.onLine) {
      offlineStatus.value = 'saving'
      missing = await ask(worker, 'SAVE_MISSING', 5 * 60_000)
    }
  } catch {
    // Unexpected. Not known to be ready, so the next check tries again.
  } finally {
    // Whatever happens, never block later checks or keep an old "ready".
    verifying = false
    offlineStatus.value = missing === 0 ? 'ready' : 'failed'
  }
  if (verifyAgain && missing !== 0) verify()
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
