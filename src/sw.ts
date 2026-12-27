/// <reference lib="webworker" />
import { cacheNames, setCacheNameDetails } from 'workbox-core'
import { cleanupOutdatedCaches, PrecacheController, PrecacheRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'

interface SavedFile {
  url: string
  revision: string | null
  /** Missing only for the web app manifest, which the plugin adds last. */
  integrity?: string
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
// Without the integrity: Workbox would also apply it to files that it only passes on from the network.
precache.addToCacheList(files.map(({ url, revision }) => ({ url, revision })))

/** The integrity makes the browser refuse a file that belongs to another version of Ayah. */
async function download({ url, integrity }: SavedFile) {
  const response = await fetch(url, { cache: 'reload', credentials: 'same-origin', integrity })
  if (!response.ok || response.redirected) throw new Error(`Could not download ${url}`)
  return response
}

/** The files that are not saved, by the key under which they belong in the cache. */
async function findMissing() {
  const cache = await caches.open(cacheNames.precache)
  const saved = new Set((await cache.keys()).map((request) => request.url))
  return new Map(files.map((file) => [precache.getCacheKeyForURL(file.url)!, file] as const).filter(([key]) => !saved.has(key)))
}

/** Downloads all surahs and their translations in one file (see vite.config.ts), and saves each as if it came on its own. */
async function saveCombined(missing: Map<string, SavedFile>) {
  if (!combined) return
  const cache = await caches.open(cacheNames.precache)
  const contents = (await (await download(combined)).json()) as Record<string, string>
  for (const [key, { url }] of missing) {
    const content = contents[url]
    if (content === undefined) continue
    await cache.put(key, new Response(content, { headers: { 'content-type': 'application/json' } }))
  }
}

/** Saves the files that are missing, and returns how many still are. */
async function saveMissing() {
  let missing = await findMissing()
  const surahs = [...missing.values()].filter(({ url }) => url.includes('/surahs/'))
  if (surahs.length >= COMBINED_FROM) {
    await saveCombined(missing).catch(() => {})
    missing = await findMissing()
  }

  const cache = await caches.open(cacheNames.precache)
  const waiting = [...missing]
  const saveNext = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const [key, file] = next
      await download(file).then((response) => cache.put(key, response)).catch(() => {})
    }
  }
  await Promise.all(Array.from({ length: FILES_AT_ONCE }, saveNext))
  return (await findMissing()).size
}

/** Several tabs can ask for this at the same time. */
let saving: Promise<number> | undefined
const saveOnce = () => (saving ??= saveMissing().finally(() => (saving = undefined)))

async function install() {
  // A second attempt, for a file that failed by chance.
  if ((await saveOnce()) > 0 && (await saveOnce()) > 0) throw new Error('Not all files could be saved')
}

self.addEventListener('install', (event) => {
  event.waitUntil(install())
})

self.addEventListener('activate', (event) => {
  // The first visit can go offline at once, without a reload.
  event.waitUntil(precache.activate(event).then(() => self.clients.claim()))
})
cleanupOutdatedCaches()

self.addEventListener('message', (event) => {
  const type = event.data?.type
  // Sent when the reader chooses to load a new version. Until then, it waits.
  if (type === 'SKIP_WAITING') self.skipWaiting()
  // Browsers can delete saved files and keep the service worker. The answer is the number of missing files,
  // or null at once if that cannot be found out, for example when the storage cannot be read.
  const count = type === 'COUNT_MISSING' ? findMissing().then(({ size }) => size) : type === 'SAVE_MISSING' ? saveOnce() : null
  if (count) event.waitUntil(count.catch(() => null).then((missing) => event.ports[0]?.postMessage(missing)))
})

registerRoute(new PrecacheRoute(precache, { ignoreURLParametersMatching: [/.*/] }))
