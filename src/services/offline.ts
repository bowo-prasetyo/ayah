import { shallowRef } from 'vue'

const HOUR = 3_600_000

/**
 * Whether the application, its font and the whole Qur'an text are saved on the device. The service
 * worker saves all files or none, so "ready" is never shown for a part of them.
 */
export const offlineStatus = shallowRef<'saving' | 'ready' | 'failed' | 'unsupported'>('saving')

/** Whether a new version has been saved, and waits until the reader loads it. */
export const updateReady = shallowRef(false)

let registration: ServiceWorkerRegistration | undefined
let lastCheck = 0
let loadingUpdate = false

function follow(worker: ServiceWorker | null) {
  worker?.addEventListener('statechange', () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) updateReady.value = true
    if (worker.state === 'redundant' && offlineStatus.value === 'saving') offlineStatus.value = 'failed'
  })
}

async function register() {
  lastCheck = Date.now()
  try {
    registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  } catch {
    if (offlineStatus.value !== 'ready') offlineStatus.value = 'failed'
    return
  }
  if (registration.active) offlineStatus.value = 'ready'
  if (registration.waiting && navigator.serviceWorker.controller) updateReady.value = true
  follow(registration.installing)
  const current = registration
  current.addEventListener('updatefound', () => follow(current.installing))
}

/** Tries again after a failure. Otherwise looks for a new version, at most every hour. */
function check() {
  if (document.visibilityState === 'hidden') return
  if (offlineStatus.value === 'failed') {
    offlineStatus.value = 'saving'
    register()
  } else if (registration && Date.now() - lastCheck > HOUR) {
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

  let controlled = navigator.serviceWorker.controller !== null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    offlineStatus.value = 'ready'
    if (loadingUpdate) location.reload()
    // The new version was loaded in another tab. This tab keeps its page until the reader decides.
    else if (controlled) updateReady.value = true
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
