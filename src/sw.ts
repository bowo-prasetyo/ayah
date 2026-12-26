/// <reference lib="webworker" />
import { cacheNames, setCacheNameDetails } from 'workbox-core'
import { cleanupOutdatedCaches, PrecacheController, PrecacheRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'

interface SavedFile {
  url: string
  revision: string | null
}
declare const self: ServiceWorkerGlobalScope

/** Chromium allows a service worker three requests at a time. Other browsers may allow more. */
const FILES_AT_ONCE = 6
/** With fewer missing surahs, for example after a correction, they are fetched on their own. */
const COMBINED_FROM = 20

setCacheNameDetails({ prefix: 'ayah' })
const listed = self.__WB_MANIFEST as SavedFile[]
const isCombined = ({ url }: SavedFile) => /^assets\/surahs-.+\.json$/.test(url)
const combined = listed.find(isCombined)
const files = listed.filter((file) => !isCombined(file))
const precache = new PrecacheController()
precache.addToCacheList(files)

async function download(url: string) {
  const response = await fetch(url, { cache: 'reload', credentials: 'same-origin' })
  if (!response.ok || response.redirected) throw new Error(`Could not download ${url}`)
  return response
}

/** Downloads all surahs in one file (see vite.config.ts), and saves each as if it came on its own. */
async function saveCombined(cache: Cache, missing: Map<string, string>) {
  if (!combined) return
  const contents = (await (await download(combined.url)).json()) as Record<string, string>
  for (const [url, content] of Object.entries(contents)) {
    const key = missing.get(url)
    if (!key) continue
    await cache.put(key, new Response(content, { headers: { 'content-type': 'application/json' } }))
    missing.delete(url)
  }
}

/**
 * Saves the files that are not saved yet. Workbox alone downloads them one by one, which takes long
 * on slow connections. It runs afterwards, skips what is already there, and decides whether the
 * installation is complete. So whatever fails here gets a second chance.
 */
async function downloadAhead() {
  const cache = await caches.open(cacheNames.precache)
  const saved = new Set((await cache.keys()).map((request) => request.url))
  const missing = new Map<string, string>()
  for (const { url } of files) {
    const key = precache.getCacheKeyForURL(url)
    if (key && !saved.has(key)) missing.set(url, key)
  }

  const surahs = [...missing.keys()].filter((url) => url.startsWith('data/quran/surahs/'))
  if (surahs.length >= COMBINED_FROM) await saveCombined(cache, missing).catch(() => {})

  const waiting = [...missing]
  const saveNext = async () => {
    for (let file = waiting.shift(); file; file = waiting.shift()) {
      const [url, key] = file
      await download(url).then((response) => cache.put(key, response)).catch(() => {})
    }
  }
  await Promise.all(Array.from({ length: FILES_AT_ONCE }, saveNext))
}

self.addEventListener('install', (event) => {
  event.waitUntil(downloadAhead().then(() => precache.install(event)))
})

self.addEventListener('activate', (event) => {
  // The first visit can go offline at once, without a reload.
  event.waitUntil(precache.activate(event).then(() => self.clients.claim()))
})
cleanupOutdatedCaches()

// Sent when the reader chooses to load a new version. Until then, it waits.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

registerRoute(new PrecacheRoute(precache, { ignoreURLParametersMatching: [/.*/] }))
