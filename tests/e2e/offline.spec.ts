import { createHash } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, webkit, type Page } from '@playwright/test'
import { original } from './original.ts'
import { listBuild, readBuild, serveSite } from './site.ts'

test.use({ serviceWorkers: 'allow' })

const status = (page: Page) => page.locator('[data-offline-status]')
const READY = 'Ready to read offline.'
const TRANSLATION = 'data/translations/en/pickthall-1930/surahs/'
/** The file with all surahs and their translations. */
let COMBINED: string
test.beforeAll(() => {
  COMBINED = `assets/${listBuild('assets').find((name) => name.startsWith('surahs-'))}`
})
const NOT_READY = 'Not saved for offline reading yet'
const SURAH_50 = 'data/quran/surahs/050.json'

/** Deletes saved files but keeps the service worker, as a browser can. Returns how many were deleted. */
const deleteSaved = (page: Page, name = '') =>
  page.evaluate(async (part) => {
    let deleted = 0
    for (const cacheName of await caches.keys()) {
      const cache = await caches.open(cacheName)
      for (const file of await cache.keys()) if (file.url.includes(part)) deleted += Number(await cache.delete(file))
    }
    return deleted
  }, name)
const returnToTab = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

/** A version of the site with another index.html, and the service worker that belongs to it. */
function newVersion(version: string) {
  const index = readBuild('index.html').replace('<html', `<html data-version="${version}"`)
  const integrity = `sha256-${createHash('sha256').update(index).digest('base64')}`
  const entry = /\{[^{}]*"url":"index\.html"[^{}]*\}/
  const worker = readBuild('sw.js')
  expect(worker).toMatch(entry)
  return { index, worker: worker.replace(entry, JSON.stringify({ url: 'index.html', revision: `version-${version}`, integrity })) }
}

const ID_FILE = 'data/translations/id/quranenc-indonesian-affairs/translation.json'
const JA_FILE = 'data/translations/ja/quranenc-saeed-sato/translation.json'
const INDONESIAN = 'Indonesia: Kemenag, QuranEnc.com'
const JAPANESE = 'Japanese: Saeed Sato, QuranEnc.com'
const chooseTranslations = async (page: Page, ...names: string[]) => {
  await page.getByRole('button', { name: 'Display' }).click()
  for (const name of names) await page.getByLabel(name).check()
  await page.keyboard.press('Escape')
}
/** The translations that are saved and are not always saved. */
const savedOptional = (page: Page) =>
  page.evaluate(async () => {
    const found: string[] = []
    for (const name of await caches.keys())
      for (const { url } of await (await caches.open(name)).keys()) if (url.includes('/translation.json')) found.push(url.replace(/^.*(data\/[^?]*).*$/, '$1'))
    return found.sort()
  })

const notice = (page: Page) => page.getByText('A new version of Ayah is ready.')

for (const base of ['/', '/ayah/']) {
  test.describe(`at ${base}`, () => {
    test.beforeEach(({}, { project }) => {
      test.skip(!['desktop', 'firefox', 'webkit'].includes(project.name), 'These tests use their own server, at both addresses')
    })

    test('reads the whole Qur\'an without a network, after only opening the first page', async ({ page }) => {
      const site = await serveSite(base)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      // English is always saved. The others are saved when they are chosen.
      expect(site.requested.filter((name) => name.endsWith('/translation.json'))).toEqual([])
      await chooseTranslations(page, INDONESIAN, JAPANESE)
      await expect.poll(() => savedOptional(page)).toEqual([ID_FILE, JA_FILE])
      await expect(status(page)).toHaveText(READY)
      await site.stop()
      await expect(page.request.get(site.url)).rejects.toThrow('ECONNREFUSED')

      // At once, in the page that is already open.
      await page.getByRole('link', { name: 'An-Naas' }).click()
      await expect(page.locator('[data-ayah-text]')).toHaveText(original.get(114)!.map((text, index) =>
        index === 0 ? text.split(' ').slice(4).join(' ') : text,
      ))

      // After closing it, from an address of a surah that was never opened.
      const context = page.context()
      await page.close()
      const later = await context.newPage()
      await later.goto(`${site.url}#/2/255`)
      await expect(later.locator('#ayah-255')).toBeFocused()
      await expect(status(later)).toHaveText(READY)
      expect(await later.evaluate(() => [...document.fonts].map((font) => font.status))).toEqual(['loaded'])

      // The translations of a surah that was never opened with them.
      await chooseTranslations(later, 'English: Pickthall, 1930')
      await expect(later.locator('#ayah-255 [data-translation-text]')).toContainText([
        'Allah! There is no God save Him',
        'Allah, tidak ada tuhan selain Dia. Yang Mahahidup',
        'まどろみも眠りも、かれを捉えることはない',
      ])
      await expect(later.locator('.current-place')).toHaveText('Page 42 · Juz 3 · Hizb 5')

      // Search, in Arabic and in English.
      for (const [words, count] of [['العالمين', 61], ['"lord of the worlds"', null]] as const) {
        await later.goto(`${site.url}#/search?q=${encodeURIComponent(words)}`)
        await expect(later.getByRole('status').first()).toHaveText(new RegExp(`^${count ?? '\\d+'} ayahs found`))
        await expect(later.locator('.results li')).toHaveCount(20)
      }

      // Every surah.
      const saved = await later.evaluate(async () => {
        const files = Array.from({ length: 114 }, (_, index) => `data/quran/surahs/${String(index + 1).padStart(3, '0')}.json`)
        return Promise.all(files.map(async (file) => ((await (await fetch(file)).json()) as { ayahs: string[] }).ayahs))
      })
      expect(saved).toEqual([...original.values()])

      // The credits and licenses.
      await later.goto(`${site.url}#/about`)
      await expect(later.getByLabel('Tanzil copyright notice')).toContainText('CHANGING IT IS NOT ALLOWED')
      const links = await later.locator('.prose a').evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href))
      const own = links.filter((link) => link.startsWith(site.url) && !link.includes('#'))
      expect(own).toHaveLength(4)
      for (const link of own) expect(await later.evaluate(async (url) => (await fetch(url)).status, link), link).toBe(200)
    })

    test('does not say that it is ready when one file could not be saved', async ({ browserName, context }) => {
      // Playwright's normal pages are like a private window. There, WebKit forgets files that were saved without a
      // working service worker, so everything is fetched again. This is about a normal window.
      const normal = browserName === 'webkit' ? await webkit.launchPersistentContext('') : context
      const page = await normal.newPage()
      const changed = new Map<string, string | null>([[COMBINED, null], ['data/quran/surahs/050.json', null]])
      const site = await serveSite(base, 0, changed)
      await page.goto(site.url)
      await expect(status(page)).toContainText('Not saved for offline reading yet')

      changed.clear()
      site.requested.length = 0
      await page.evaluate(() => window.dispatchEvent(new Event('online')))
      await expect(status(page)).toHaveText(READY)
      // Only the missing file, not everything again.
      expect(site.requested.filter((name) => name !== 'sw.js')).toEqual(['data/quran/surahs/050.json'])
      await normal.close()
      await site.stop()
    })

    test('saves all surahs and translations with one request, each exactly like its own file', async ({ page }) => {
      const site = await serveSite(base)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      expect(site.requested.filter((name) => /surahs/.test(name))).toEqual([COMBINED])
      await site.stop()
      const names = ['data/quran/surahs/', TRANSLATION].flatMap((folder) => listBuild(folder).map((name) => folder + name))
      expect(names).toHaveLength(228)
      const saved = await page.evaluate(async (files) => {
        const cache = await caches.open((await caches.keys())[0]!)
        const text = await Promise.all(files.map(async (file) => (await fetch(file)).text()))
        return { text, addresses: (await cache.keys()).map(({ url }) => url) }
      }, names)
      for (const [index, text] of saved.text.entries()) {
        expect(text === readBuild(names[index]!), names[index]).toBe(true)
      }
      // The text is not stored a second time.
      expect(saved.addresses.filter((address) => address.includes('surahs'))).toHaveLength(228)
    })

    test('saves the surahs one by one when the file with all of them is not available', async ({ page }) => {
      const site = await serveSite(base, 0, new Map([[COMBINED, null]]))
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      expect(site.requested.filter((name) => name.startsWith('data/quran/surahs/'))).toHaveLength(114)
      expect(site.requested.filter((name) => name.startsWith(TRANSLATION))).toHaveLength(114)
      await site.stop()
    })

    test('notices a deleted surah when Ayah opens, and saves only that one again', async ({ page }) => {
      const site = await serveSite(base)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      expect(await deleteSaved(page, SURAH_50)).toBe(1)
      site.requested.length = 0
      await page.reload()
      await expect(status(page)).toHaveText(READY)
      expect(site.requested.filter((name) => name !== 'sw.js')).toEqual([SURAH_50])
      await site.stop()
      await page.goto(`${site.url}#/50`)
      await expect(page.locator('#ayah-45')).toBeAttached()
    })

    test('saves everything again when everything was deleted while Ayah is open', async ({ page }) => {
      const site = await serveSite(base)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      expect(await deleteSaved(page)).toBeGreaterThan(114)
      site.requested.length = 0
      await returnToTab(page)
      await expect.poll(() => site.requested).toContain(COMBINED)
      await expect(status(page)).toHaveText(READY)
      await site.stop()
      await page.reload()
      await page.getByRole('link', { name: 'The letter Qaaf' }).click()
      await expect(page.locator('#ayah-45')).toBeAttached()
    })

    test('does not say that it is ready without a network when a surah was deleted', async ({ page }) => {
      const changed = new Map<string, string | null>()
      let site = await serveSite(base, 0, changed)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      await deleteSaved(page, SURAH_50)
      // Not with setOffline: in Playwright's WebKit, pages from a service worker then cannot be opened, and in its
      // Firefox, a service worker does not go online again.
      await site.stop()
      await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }))
      await page.reload()
      await expect(status(page)).toContainText(NOT_READY)

      // The browser says that it is online again, but the file cannot be loaded yet.
      changed.set(SURAH_50, null)
      site = await serveSite(base, Number(new URL(site.url).port), changed)
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { value: true })
        window.dispatchEvent(new Event('online'))
      })
      await expect.poll(() => site.requested.filter((name) => name === SURAH_50).length).toBeGreaterThan(0)
      await expect(status(page)).toContainText(NOT_READY)
      changed.clear()
      await returnToTab(page)
      await expect(status(page)).toHaveText(READY)
      await site.stop()
    })

    for (const moment of ['while Ayah opens', 'after it was ready']) {
      test(`checks again after an unexpected error ${moment}`, async ({ page }) => {
        const failOnce = () => {
          const { postMessage } = ServiceWorker.prototype
          ServiceWorker.prototype.postMessage = () => {
            ServiceWorker.prototype.postMessage = postMessage
            throw new Error('Unexpected')
          }
        }
        const site = await serveSite(base)
        await page.goto(site.url)
        await expect(status(page)).toHaveText(READY)
        expect(await deleteSaved(page, SURAH_50)).toBe(1)
        if (moment === 'while Ayah opens') {
          await page.addInitScript(failOnce)
          await page.reload()
        } else {
          await page.evaluate(failOnce)
          await returnToTab(page)
        }
        await expect(status(page)).toContainText(NOT_READY)
        await returnToTab(page)
        await expect(status(page)).toHaveText(READY)
        await site.stop()
        await page.goto(`${site.url}#/50`)
        await expect(page.locator('#ayah-45')).toBeAttached()
      })
    }

    test('does not wait for a service worker that cannot read what is saved', async ({ page }) => {
      // Makes reading fail after a number of successful times, when the test asks for it.
      const broken = `
        let left = Infinity
        const { keys } = Cache.prototype
        Cache.prototype.keys = function () {
          return left-- > 0 ? keys.call(this) : Promise.reject(new Error('Unreadable'))
        }
        self.addEventListener('message', ({ data }) => { if ('left' in data) left = data.left ?? Infinity })
      `
      const breakAfter = (left: number | null) =>
        page.evaluate(async (value) => (await navigator.serviceWorker.ready).active!.postMessage({ left: value }), left)
      const site = await serveSite(base, 0, new Map([['sw.js', `${broken};${readBuild('sw.js')}`]]))
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      // While counting the missing files, and while saving them. Ayah would otherwise wait 10 seconds or more.
      for (const successful of [0, 1]) {
        expect(await deleteSaved(page, SURAH_50)).toBe(1)
        await breakAfter(successful)
        await returnToTab(page)
        await expect(status(page)).toContainText(NOT_READY)
        await breakAfter(null)
        await returnToTab(page)
        await expect(status(page)).toHaveText(READY)
      }
      await site.stop()
    })

    test('never saves files of another version', async ({ page }) => {
      const changed = new Map<string, string | null>()
      const site = await serveSite(base, 0, changed)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)

      // The website has moved on, but this device has not seen the new service worker.
      changed.set('index.html', newVersion('2').index)
      expect(await deleteSaved(page, 'index.html')).toBe(1)
      await returnToTab(page)
      await expect(status(page)).toContainText(NOT_READY)
      expect(await deleteSaved(page, 'index.html')).toBe(0)

      // The new one repairs it, once the reader loads it.
      changed.set('sw.js', newVersion('2').worker)
      await page.reload()
      await page.getByRole('button', { name: 'Load it now' }).click()
      await expect(notice(page)).toHaveCount(0)
      await expect(status(page)).toHaveText(READY)
      await site.stop()
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-version', '2')
      await expect(status(page)).toHaveText(READY)
    })

    test('does not take the first version for an update, also when it controls the page early', async ({ page }) => {
      // WebKit can show the new controller to a busy page before it reports that the worker is installed.
      await page.addInitScript(() => {
        const { get } = Object.getOwnPropertyDescriptor(ServiceWorkerContainer.prototype, 'controller')!
        let early: ServiceWorker | null = null
        Object.defineProperty(ServiceWorkerContainer.prototype, 'controller', {
          get() {
            return get!.call(this) ?? early
          },
        })
        const { register } = ServiceWorkerContainer.prototype
        ServiceWorkerContainer.prototype.register = async function (...args) {
          const registration = await register.apply(this, args)
          early = registration.installing
          return registration
        }
      })
      const site = await serveSite(base)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      await expect(notice(page)).toHaveCount(0)
      await site.stop()
    })

    test('loads a new version only when the reader asks for it, and keeps the place', async ({ page, context }) => {
      const changed = new Map<string, string | null>()
      const site = await serveSite(base, 0, changed)
      const version = (view: Page) => view.locator('html').getAttribute('data-version')
      await page.goto(`${site.url}#/2`)
      await expect(status(page)).toHaveText(READY)
      await expect(notice(page)).toHaveCount(0) // the first version is not an update
      const other = await context.newPage()
      await other.goto(`${site.url}#/36`)
      await expect(other.locator('#ayah-83')).toBeAttached()

      const { index, worker } = newVersion('2')
      changed.set('index.html', index).set('sw.js', worker)

      // The next visit finds it, but still shows the old version.
      await page.reload()
      await expect(notice(page)).toBeVisible()
      expect(await version(page)).toBeNull()
      await page.reload()
      expect(await version(page)).toBeNull()
      await page.locator('#ayah-100').evaluate((ayah) => ayah.scrollIntoView())

      await page.getByRole('button', { name: 'Load it now' }).click()
      await expect.poll(() => version(page).catch(() => null)).toBe('2')
      await expect(page.locator('#ayah-286')).toBeAttached()
      // At the bottom of the header, which is 60 pixels high. Browsers round this differently.
      const away = () => page.locator('#ayah-100').evaluate((ayah) => Math.abs(ayah.getBoundingClientRect().top - 60))
      await expect.poll(away).toBeLessThanOrEqual(1)
      await expect(notice(page)).toHaveCount(0)

      // The other tab is not reloaded, still works, and offers the new version.
      expect(await version(other)).toBeNull()
      await expect(notice(other)).toBeVisible()
      await other.getByRole('link', { name: 'About', exact: true }).click()
      await expect(other.getByRole('heading', { name: 'About Ayah' })).toBeVisible()
      await other.getByRole('button', { name: 'Load it now' }).click()
      await expect.poll(() => version(other).catch(() => null)).toBe('2')
      await site.stop()
    })

    test('saves a translation once when it is chosen, and keeps it until it is removed', async ({ page }) => {
      const site = await serveSite(base)
      await page.goto(`${site.url}#/112`)
      await expect(status(page)).toHaveText(READY)
      await chooseTranslations(page, JAPANESE)
      await expect(page.locator('[data-translation-text]')).toHaveCount(4)
      await expect.poll(() => savedOptional(page)).toEqual([JA_FILE])
      await expect(status(page)).toHaveText(READY)
      // The reader and the check wanted it at the same time.
      expect(site.requested.filter((name) => name.endsWith('/translation.json'))).toEqual([JA_FILE])

      await page.goto(`${site.url}#/offline`)
      const row = (name: string) => page.locator('.saved-translations li', { hasText: name })
      await expect(row('English')).toContainText('Always saved')
      await expect(row('Japanese')).toContainText('Saved, because you show it')
      await expect(page.locator('.saved-translations button')).toHaveText(['Save Indonesian'])

      await page.setViewportSize({ width: 320, height: 640 })
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id)).toEqual([])
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
      await page.setViewportSize({ width: 1280, height: 720 })

      // Hiding it does not remove it.
      await page.getByRole('button', { name: 'Display' }).click()
      await page.getByLabel(JAPANESE).uncheck()
      await page.keyboard.press('Escape')
      await page.reload()
      await expect(status(page)).toHaveText(READY)
      expect(await savedOptional(page)).toEqual([JA_FILE])

      await page.getByRole('button', { name: 'Remove Japanese' }).click()
      await expect(page.getByText('The Japanese translation was removed.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Save Japanese' })).toBeFocused()
      expect(await savedOptional(page)).toEqual([])
      await returnToTab(page)
      await expect(status(page)).toHaveText(READY)
      expect(await savedOptional(page)).toEqual([])

      // Saved without showing it.
      await page.getByRole('button', { name: 'Save Indonesian' }).click()
      await expect(page.getByText('The Indonesian translation is saved.')).toBeVisible()
      expect(await savedOptional(page)).toEqual([ID_FILE])
      await site.stop()
      await page.reload()
      await expect(page.getByRole('button', { name: 'Remove Indonesian' })).toBeVisible()
      await page.getByRole('button', { name: 'Save Japanese' }).click()
      await expect(page.getByText('The Japanese translation could not be saved.')).toBeVisible()
      await page.goto(`${site.url}#/2/255`)
      await chooseTranslations(page, INDONESIAN)
      await expect(page.locator('#ayah-255 [data-translation-text]')).toContainText('Allah, tidak ada tuhan selain Dia')
    })

    test('does not save a removed translation again because of another tab', async ({ page, context }) => {
      const site = await serveSite(base)
      await page.goto(`${site.url}#/112`)
      await expect(status(page)).toHaveText(READY)
      await chooseTranslations(page, JAPANESE)
      await expect.poll(() => savedOptional(page)).toEqual([JA_FILE])
      const other = await context.newPage()
      await other.goto(`${site.url}#/113`)
      await expect(other.locator('[data-translation-text]')).toHaveCount(5)

      await page.goto(`${site.url}#/offline`)
      await page.getByRole('button', { name: 'Display' }).click()
      await page.getByLabel(JAPANESE).uncheck()
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Remove Japanese' }).click()
      await expect(page.getByText('The Japanese translation was removed.')).toBeVisible()
      site.requested.length = 0

      // The other tab follows, whatever it does next.
      await expect(other.locator('[data-translation-text]')).toHaveCount(0)
      await returnToTab(other)
      await expect(status(other)).toHaveText(READY)
      await other.getByRole('link', { name: 'Next' }).click()
      await expect(other.locator('#ayah-6')).toBeAttached()
      await other.getByRole('button', { name: 'Display' }).click()
      await other.getByLabel('Wider').check()
      await other.keyboard.press('Escape')
      await expect(page.locator('html')).toHaveAttribute('data-line-spacing', 'wider')
      expect(await other.evaluate(() => JSON.parse(localStorage.getItem('ayah:preferences')!).translations)).toEqual([])
      await other.waitForTimeout(500)
      expect(site.requested.filter((name) => name.endsWith('/translation.json'))).toEqual([])
      expect(await savedOptional(page)).toEqual([])

      // Chosen again, it is saved again, once.
      await chooseTranslations(other, JAPANESE)
      await expect.poll(() => savedOptional(page)).toEqual([JA_FILE])
      await expect(status(other)).toHaveText(READY)
      await site.stop()
    })

    test('does not save a translation that is removed while it is being downloaded', async ({ page }) => {
      let deliver = () => {}
      const held = new Map([[JA_FILE, new Promise<void>((resolve) => (deliver = resolve))]])
      const site = await serveSite(base, 0, new Map(), held)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      const ask = (message: object) =>
        page.evaluate(async (data) => {
          const { active } = await navigator.serviceWorker.ready
          return new Promise((resolve) => {
            const { port1, port2 } = new MessageChannel()
            port1.onmessage = (event) => resolve(event.data)
            active!.postMessage(data, [port2])
          })
        }, message)
      // For a page that reads it, and for a check that saves it.
      const read = page.evaluate(async (file) => (await (await fetch(file)).text()).length, JA_FILE)
      const saving = ask({ type: 'SAVE_MISSING', translations: [JA_FILE] })
      await expect.poll(() => site.requested.filter((name) => name === JA_FILE)).toHaveLength(1)
      expect(await ask({ type: 'REMOVE', translations: [], remove: JA_FILE })).toEqual({ missing: 0, translations: [] })
      deliver()
      // It can still be read.
      expect(await read).toBe(readBuild(JA_FILE).length)
      expect(await saving).toEqual({ missing: 0, translations: [] })
      expect(await savedOptional(page)).toEqual([])
      // Wanted again.
      expect(await ask({ type: 'SAVE_MISSING', translations: [JA_FILE] })).toEqual({ missing: 0, translations: [JA_FILE] })
      expect(await savedOptional(page)).toEqual([JA_FILE])
      await site.stop()
    })

    test('does not save a translation that is only read, also after the service worker was stopped', async ({ page, browserName }) => {
      const site = await serveSite(base)
      await page.goto(`${site.url}#/offline`)
      await expect(status(page)).toHaveText(READY)
      const read = () => page.evaluate(async (file) => (await (await fetch(file)).text()).length, JA_FILE)
      const length = readBuild(JA_FILE).length
      // Nobody has asked to keep it.
      expect(await read()).toBe(length)
      expect(await savedOptional(page)).toEqual([])

      await page.getByRole('button', { name: 'Save Japanese' }).click()
      await expect(page.getByText('The Japanese translation is saved.')).toBeVisible()
      await page.getByRole('button', { name: 'Remove Japanese' }).click()
      await expect(page.getByText('The Japanese translation was removed.')).toBeVisible()
      // Only Chromium lets a test stop it, as browsers do when it has nothing to do.
      if (browserName === 'chromium') {
        const devtools = await page.context().newCDPSession(page)
        await devtools.send('ServiceWorker.enable')
        await devtools.send('ServiceWorker.stopAllWorkers')
      }
      expect(await read()).toBe(length)
      await returnToTab(page)
      await expect(status(page)).toHaveText(READY)
      expect(await savedOptional(page)).toEqual([])
      await site.stop()
    })

    test('says which chosen translation is not saved, and saves it when that is possible', async ({ page }) => {
      const changed = new Map<string, string | null>([[JA_FILE, null]])
      const site = await serveSite(base, 0, changed)
      await page.goto(`${site.url}#/112`)
      await expect(status(page)).toHaveText(READY)
      await chooseTranslations(page, JAPANESE)
      await expect(page.getByRole('alert')).toContainText('The Japanese translation could not be loaded')
      await expect(status(page)).toHaveText('Ready to read offline, but not the Japanese translation. Ayah will try again later.')
      changed.clear()
      await returnToTab(page)
      await expect(status(page)).toHaveText(READY)
      expect(await savedOptional(page)).toEqual([JA_FILE])
      await site.stop()
    })

    test('keeps the translations that an earlier version saved, also with a new content', async ({ page }) => {
      const changed = new Map<string, string | null>()
      const site = await serveSite(base, 0, changed)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      // Earlier versions saved all translations. Here, one is an older text and nobody has chosen it.
      await page.evaluate(async (file) => {
        const cache = await caches.open((await caches.keys()).find((name) => name.includes('precache'))!)
        await cache.put(`${file}?__WB_REVISION__=old`, new Response('{}'))
      }, JA_FILE)
      const { index, worker } = newVersion('2')
      changed.set('index.html', index).set('sw.js', worker)
      await page.reload()
      await page.getByRole('button', { name: 'Load it now' }).click()
      await expect(page.locator('html')).toHaveAttribute('data-version', '2')
      await expect(status(page)).toHaveText(READY)
      // Only the new one, complete.
      await expect.poll(() => savedOptional(page)).toEqual([JA_FILE])
      await site.stop()
      await page.goto(`${site.url}#/112`)
      await chooseTranslations(page, JAPANESE)
      await expect(page.locator('[data-translation-text]')).toHaveCount(4)
    })

    test('answers a page of an earlier version with a number', async ({ page }) => {
      const site = await serveSite(base)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      const missing = await page.evaluate(async () => {
        const { active } = await navigator.serviceWorker.ready
        return new Promise((resolve) => {
          const { port1, port2 } = new MessageChannel()
          port1.onmessage = ({ data }) => resolve(data)
          active!.postMessage({ type: 'COUNT_MISSING' }, [port2])
        })
      })
      expect(missing).toBe(0)
      await site.stop()
    })

    test('can be installed', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Only Chromium tells whether it can install a website')
      const site = await serveSite(base)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      const devtools = await page.context().newCDPSession(page)
      const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors')
      // Tests run in a private context, where browsers do not install anything.
      expect(installabilityErrors.map(({ errorId }) => errorId).filter((id) => id !== 'in-incognito')).toEqual([])
      const manifest = await devtools.send('Page.getAppManifest')
      expect(manifest.errors).toEqual([])
      const { icons, start_url } = JSON.parse(manifest.data!) as { icons: { src: string; sizes: string }[]; start_url: string }
      expect(new URL(start_url, manifest.url).href).toBe(site.url)
      for (const { src, sizes } of icons) {
        const size = await page.evaluate(async (url) => {
          const image = await createImageBitmap(await (await fetch(url)).blob())
          return `${image.width}x${image.height}`
        }, new URL(src, manifest.url).href)
        expect(size, src).toBe(sizes)
      }
      await site.stop()
    })
  })
}
