import { readFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type CDPSession, type Page } from '@playwright/test'
import { goToAyah } from './go-to.ts'
import { original } from './original.ts'

/** The Qur'an text on screen, with the basmalah line put back in front of ayah 1. */
const textOnScreen = (page: Page) =>
  page.evaluate(() => {
    const ayahs = [...document.querySelectorAll('[data-ayah-text]')].map((element) => element.textContent)
    const basmalah = document.querySelector('[data-basmalah]')?.textContent
    return basmalah ? [`${basmalah} ${ayahs[0]}`, ...ayahs.slice(1)] : ayahs
  })

/** The names of the fonts that the browser really used for the Qur'an text, not those requested. */
async function fontsOnScreen(page: Page, devtools: CDPSession) {
  await page.evaluate(() => document.fonts.ready)
  const { root } = await devtools.send('DOM.getDocument', { depth: 0 })
  const { nodeIds } = await devtools.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.quran' })
  const used = await Promise.all(nodeIds.map((nodeId) => devtools.send('CSS.getPlatformFontsForNode', { nodeId })))
  return new Set(used.flatMap(({ fonts }) => fonts.map((font) => `${font.familyName}${font.isCustomFont ? '' : ' (system)'}`)))
}

test('shows every ayah exactly as in the original file, in the bundled font', async ({ page }, { project }) => {
  test.skip(!['desktop', 'firefox', 'webkit'].includes(project.name), 'The text does not depend on the screen size or the address')
  test.setTimeout(120_000)
  // Only Chromium tells which fonts it used. In other browsers, this checks the text and that the font has loaded.
  const devtools = project.name === 'desktop' ? await page.context().newCDPSession(page) : null
  await devtools?.send('DOM.enable')
  await devtools?.send('CSS.enable')
  await page.goto('./#/1')
  let ayahs = 0
  for (let surah = 1; surah <= 114; surah++) {
    await expect(page).toHaveTitle(new RegExp(`^${surah}\\. `))
    const shown = await textOnScreen(page)
    expect(shown, `surah ${surah}`).toEqual(original.get(surah))
    if (devtools) expect(await fontsOnScreen(page, devtools), `fonts of surah ${surah}`).toEqual(new Set(['Scheherazade New']))
    ayahs += shown.length
    // Safari refuses more than 100 changes of the history in 10 seconds. No reader opens surahs that fast.
    if (project.name === 'webkit') await page.waitForTimeout(350)
    if (surah < 114) await page.locator('a[rel=next]').click()
  }
  expect(ayahs).toBe(6236)
  expect(await page.evaluate(() => [...document.fonts].map((font) => font.status))).toEqual(['loaded'])
  await expect(page.locator('a[rel=next]')).toHaveCount(0)
})

test('finds and opens a surah from the list', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.surahs li')).toHaveCount(114)
  await page.getByLabel('Find a surah by name or number').fill('al kahf')
  await page.getByRole('link', { name: 'Al-Kahf' }).click()
  await expect(page).toHaveURL(/#\/18$/)
  await expect(page.locator('main')).toBeFocused()
  await expect(page.locator('[data-ayah-text]')).toHaveCount(110)
})

test('opens an address with an ayah, and shows and selects that ayah', async ({ page }) => {
  await page.goto('./#/2/255')
  const ayah = page.locator('#ayah-255')
  await expect(ayah).toBeInViewport()
  await expect(ayah).toBeFocused()
  await expect(ayah).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('[aria-current=true]')).toHaveCount(1)
})

test('navigates by surah and ayah with the keyboard', async ({ page }) => {
  await page.goto('./#/2')
  await goToAyah(page, 282)
  await expect(page).toHaveURL(/#\/2\/282$/)
  await expect(page.locator('#ayah-282')).toBeInViewport()

  await page.getByLabel('Surah', { exact: true }).selectOption('36')
  await expect(page).toHaveURL(/#\/36$/)
  await expect(page.locator('[data-ayah-text]')).toHaveCount(83)

  await page.goBack()
  await expect(page.locator('#ayah-282')).toBeInViewport()
})

test('explains addresses that do not exist', async ({ page }) => {
  await page.goto('./#/115')
  await expect(page.getByRole('heading', { name: 'Surah 115 does not exist' })).toBeVisible()
  await page.goto('./#/1/8')
  await expect(page.getByRole('alert')).toContainText('no ayah 8')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(7)
  await page.goto('./#/unknown')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})

test('can retry after a failed download', async ({ page }) => {
  await page.route('**/surahs/112.json', (route) => route.abort())
  await page.goto('./#/112')
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await page.unroute('**/surahs/112.json')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('[data-ayah-text]')).toHaveCount(4)
})

test('credits Tanzil on every page and states the reading tradition', async ({ page }) => {
  for (const path of ['./', './#/1', './#/about']) {
    await page.goto(path)
    await expect(page.locator('footer a[href="https://tanzil.net/"]')).toBeVisible()
  }
  await expect(page.getByRole('definition').filter({ hasText: "Hafs 'an Asim" })).toBeVisible()
  await expect(page.getByLabel('Tanzil copyright notice')).toContainText('CHANGING IT IS NOT ALLOWED')
  for (const name of ['SIL Open Font License', 'Licenses of the libraries used']) {
    const href = await page.getByRole('link', { name }).getAttribute('href')
    expect((await page.request.get(new URL(href!, page.url()).href)).status(), name).toBe(200)
  }
})

test('states its version, which has an entry in the changelog', async ({ page }) => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
  await page.goto('./#/about')
  await expect(page.getByText(`Version ${version}.`)).toBeVisible()
  expect(readFileSync('CHANGELOG.md', 'utf8')).toContain(`\n## ${version} `)
  // Others cite this version. Its date must be changed too.
  const citation = readFileSync('CITATION.cff', 'utf8')
  expect(citation).toContain(`\nversion: ${version}\n`)
  // The identifier of an archive belongs to one version.
  const doi = /^doi: (.+)$/m.exec(citation)?.[1]
  if (doi) expect(citation).toContain(`value: ${doi}\n    description: Archive of version ${version}\n`)
})

test('introduces Ayah and its privacy, even when the text data cannot be loaded', async ({ page }) => {
  await page.route('**/metadata.json', (route) => route.abort())
  await page.goto('./#/about')
  await expect(page.getByRole('heading', { level: 1, name: 'About Ayah' })).toBeVisible()
  await expect(page.getByText('no accounts, ads or tracking')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
})

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' })

  for (const path of ['./', './#/2/255', './#/about', './#/115']) {
    test(`is accessible, fits the screen and stays private: ${path}`, async ({ page, context, baseURL }) => {
      const problems: string[] = []
      // The context also reports requests of the service worker, which saves the application.
      context.on('request', (request) => {
        if (!request.url().startsWith(baseURL!)) problems.push(`request outside the site: ${request.url()}`)
      })
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text())
      })
      page.on('pageerror', (error) => problems.push(error.message))

      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByText('Loading…')).toHaveCount(0)
      await expect(page.getByText('Ready to read offline.')).toBeVisible()
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

      await page.setViewportSize({ width: 320, height: 640 })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBe(0)
      // Browsers do not report a missing icon to the page.
      const icons = await page
        .locator('link[rel=icon], link[rel=apple-touch-icon]')
        .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href))
      expect(icons).toHaveLength(3)
      for (const icon of icons) {
        expect(icon.startsWith(baseURL!)).toBe(true)
        expect((await page.request.get(icon)).status(), icon).toBe(200)
      }
      expect(problems).toEqual([])
    })
  }
})

test('the menu fits every width, also with a wide system font', async ({ page }) => {
  await page.goto('./#/112')
  await expect(page.locator('.ayahs > li')).toHaveCount(4)
  // Spaces the letters until the text is as wide as in DejaVu Sans, the widest common system font.
  // Machines have different fonts, so a fixed spacing would test something else on each of them.
  const WIDE = 16.5 // em
  const sample = await page.evaluate((wide) => {
    const text = 'SurahsSearchNotesAboutDisplay'
    const element = document.body.appendChild(document.createElement('span'))
    element.textContent = text
    element.style.position = 'absolute'
    const size = parseFloat(getComputedStyle(element).fontSize)
    const measure = () => element.getBoundingClientRect().width / size
    document.documentElement.style.letterSpacing = `${(wide - measure()) / text.length}em`
    const result = measure()
    element.remove()
    return result
  }, WIDE)
  expect(sample).toBeCloseTo(WIDE, 1)
  for (let width = 320; width <= 640; width += 4) {
    await page.setViewportSize({ width, height: 640 })
    const right = await page.locator('.bar > button').evaluate((button) => button.getBoundingClientRect().right)
    expect(right, `${width}`).toBeLessThanOrEqual(width - 12)
    await expect(page.locator('.bar').getByRole('link', { name: 'Surahs' })).toBeVisible()
  }
})
