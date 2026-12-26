import { expect, test, type Page } from '@playwright/test'
import { original } from './original.ts'
import { listBuild, readBuild, serveSite } from './site.ts'

test.use({ serviceWorkers: 'allow' })

const status = (page: Page) => page.locator('[data-offline-status]')
const READY = 'Ready to read offline.'
/** The file with all surahs. */
let COMBINED: string
test.beforeAll(() => {
  COMBINED = `assets/${listBuild('assets').find((name) => name.startsWith('surahs-'))}`
})
const notice = (page: Page) => page.getByText('A new version of Ayah is ready.')

for (const base of ['/', '/ayah/']) {
  test.describe(`at ${base}`, () => {
    test.beforeEach(({}, { project }) => {
      test.skip(project.name !== 'desktop', 'These tests use their own server, at both addresses')
    })

    test('reads the whole Qur\'an without a network, after only opening the first page', async ({ page }) => {
      const site = await serveSite(base)
      await page.goto(site.url)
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
      const own = links.filter((link) => link.startsWith(site.url))
      expect(own).toHaveLength(3)
      for (const link of own) expect(await later.evaluate(async (url) => (await fetch(url)).status, link), link).toBe(200)
    })

    test('does not say that it is ready when one file could not be saved', async ({ page }) => {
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
      await site.stop()
    })

    test('saves all surahs with one request, each exactly like its own file', async ({ page }) => {
      const site = await serveSite(base)
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      expect(site.requested.filter((name) => /surahs/.test(name))).toEqual([COMBINED])
      await site.stop()
      const saved = await page.evaluate(async () => {
        const read = async (number: number) => (await fetch(`data/quran/surahs/${String(number).padStart(3, '0')}.json`)).text()
        const cache = await caches.open((await caches.keys())[0]!)
        const text = await Promise.all(Array.from({ length: 114 }, (_, index) => read(index + 1)))
        return { text, addresses: (await cache.keys()).map(({ url }) => url) }
      })
      for (const [index, text] of saved.text.entries()) {
        expect(text === readBuild(`data/quran/surahs/${String(index + 1).padStart(3, '0')}.json`), `surah ${index + 1}`).toBe(true)
      }
      // The text is not stored a second time.
      expect(saved.addresses.filter((address) => address.includes('surahs'))).toHaveLength(114)
    })

    test('saves the surahs one by one when the file with all of them is not available', async ({ page }) => {
      const site = await serveSite(base, 0, new Map([[COMBINED, null]]))
      await page.goto(site.url)
      await expect(status(page)).toHaveText(READY)
      expect(site.requested.filter((name) => name.startsWith('data/quran/surahs/'))).toHaveLength(114)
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

      changed.set('index.html', readBuild('index.html').replace('<html', '<html data-version="2"'))
      const worker = readBuild('sw.js')
      const newWorker = worker.replace(/"revision":"[^"]+"(?=,"url":"index\.html")/, '"revision":"new-version"')
      expect(newWorker).not.toBe(worker)
      changed.set('sw.js', newWorker)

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
      await expect.poll(() => page.locator('#ayah-100').evaluate((ayah) => Math.round(ayah.getBoundingClientRect().top))).toBe(60)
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

    test('can be installed', async ({ page }) => {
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
