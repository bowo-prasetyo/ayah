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

/** Translations that are saved only for readers who want them. English is always saved, because search can always use it. */
const optional = files.filter(({ url }) => /^data\/translations\/.+\/translation\.json$/.test(url))
/**
 * Those that pages have asked to keep. Only these are saved, so it does no harm that a browser can stop the service worker
 * at any time, which empties this list: one that the reader has removed does not come back when something only reads it.
 */
const wanted = new Set<string>()
const maySave = (file: SavedFile) => !optional.includes(file) || wanted.has(file.url)
const addressOf = ({ url }: SavedFile) => new URL(url, self.location.href).href
const withoutRevision = (address: string) => address.replace(/\?.*/, '')

/** The files that should be saved and are not, by the key under which they belong in the cache, and the optional ones that are saved. */
async function inspect() {
  const cache = await caches.open(cacheNames.precache)
  const saved = new Set((await cache.keys()).map((request) => request.url))
  // In any version, so that a new version of Ayah also saves the new version of a translation.
  const kept = new Set([...saved].map(withoutRevision))
  const isSaved = (file: SavedFile) => saved.has(precache.getCacheKeyForURL(file.url)!)
  for (const file of optional) if (kept.has(addressOf(file)) && !isSaved(file)) wanted.add(file.url)
  const missing = files.filter((file) => maySave(file) && !isSaved(file))
  return {
    missing: new Map(missing.map((file) => [precache.getCacheKeyForURL(file.url)!, file])),
    translations: optional.filter(isSaved).map(({ url }) => url),
  }
}
const findMissing = async () => (await inspect()).missing

async function downloadAndSave(file: SavedFile) {
  const response = await download(file)
  const cache = await caches.open(cacheNames.precache)
  if (maySave(file)) await cache.put(precache.getCacheKeyForURL(file.url)!, response.clone())
  // The reader can remove it at any moment, also while it is being saved.
  if (!maySave(file)) await deleteSaved(file)
  return response
}
const running = new Map<string, Promise<Response>>()
/** Downloads a file, and saves it if it may be saved, only once if a page and the check of what is missing want it at the same time. */
async function save(file: SavedFile) {
  let result = running.get(file.url)
  if (!result) {
    result = downloadAndSave(file).finally(() => running.delete(file.url))
    running.set(file.url, result)
  }
  return (await result).clone()
}

async function deleteSaved(file: SavedFile) {
  const cache = await caches.open(cacheNames.precache)
  for (const request of await cache.keys()) if (withoutRevision(request.url) === addressOf(file)) await cache.delete(request)
}

async function remove(url: string) {
  const file = optional.find((item) => item.url === url)
  if (!file) return
  wanted.delete(url)
  await deleteSaved(file)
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

  const waiting = [...missing.values()]
  const saveNext = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) if (maySave(next)) await save(next).catch(() => {})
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
  if (['COUNT_MISSING', 'SAVE_MISSING', 'REMOVE'].includes(type)) {
    event.waitUntil(answer(event.data).catch(() => null).then((result) => event.ports[0]?.postMessage(result)))
  }
})

/**
 * Browsers can delete saved files and keep the service worker, so a page asks what is missing. It gets null at once if
 * that cannot be found out, for example when the storage cannot be read.
 */
async function answer({ type, translations, remove: unwanted }: { type: string; translations?: string[]; remove?: string }) {
  for (const url of translations ?? []) wanted.add(url)
  if (type === 'REMOVE') await remove(unwanted!)
  if (type === 'SAVE_MISSING') {
    // An attempt that is already running may not know of what this page wants.
    const joined = saving !== undefined
    if ((await saveOnce()) > 0 && joined) await saveOnce()
  }
  const found = await inspect()
  // A page of version 1.11.1 or earlier, which can still be open, expects a number.
  if (!translations) return found.missing.size
  const required = [...found.missing.values()].filter((file) => !optional.includes(file))
  return { missing: required.length, translations: found.translations }
}

// Reading a translation saves it only if a page has asked to keep it. A page does that for those that the reader has chosen.
registerRoute(
  ({ url }) => optional.some((file) => addressOf(file) === url.origin + url.pathname),
  async ({ url, request }) => {
    const file = optional.find((item) => addressOf(item) === url.origin + url.pathname)!
    const cache = await caches.open(cacheNames.precache)
    const saved = await cache.match(precache.getCacheKeyForURL(file.url)!)
    // If it cannot be saved, for example because the device is full, it can still be read.
    return saved ?? save(file).catch(() => fetch(request))
  },
)
registerRoute(new PrecacheRoute(precache, { ignoreURLParametersMatching: [/.*/] }))
