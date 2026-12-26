import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const quran = join(import.meta.dirname, '../../public/data/quran')

/** Tanzil's original file, read without the generator or the app's own code. */
const original = new Map<number, string[]>()
for (const line of readFileSync(join(quran, 'source/tanzil-uthmani.txt'), 'utf8').split('\n')) {
  const [surah, , text] = line.split('|')
  if (!text) continue
  original.set(Number(surah), [...(original.get(Number(surah)) ?? []), text])
}

/** The Qur'an text on screen, with the basmalah line put back in front of ayah 1. */
const textOnScreen = (page: Page) =>
  page.evaluate(() => {
    const ayahs = [...document.querySelectorAll('[data-ayah-text]')].map((element) => element.textContent)
    const basmalah = document.querySelector('[data-basmalah]')?.textContent
    return basmalah ? [`${basmalah} ${ayahs[0]}`, ...ayahs.slice(1)] : ayahs
  })

test('shows every ayah exactly as in the original file', async ({ page }, { project }) => {
  test.skip(project.name !== 'desktop', 'The text does not depend on the screen size')
  test.setTimeout(120_000)
  await page.goto('/#/1')
  let ayahs = 0
  for (let surah = 1; surah <= 114; surah++) {
    await expect(page).toHaveTitle(new RegExp(`^${surah}\\. `))
    const shown = await textOnScreen(page)
    expect(shown, `surah ${surah}`).toEqual(original.get(surah))
    ayahs += shown.length
    if (surah < 114) await page.locator('a[rel=next]').click()
  }
  expect(ayahs).toBe(6236)
  await expect(page.locator('a[rel=next]')).toHaveCount(0)
})

test('uses the bundled font for the Arabic text', async ({ page }) => {
  await page.goto('/#/1')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(7)
  expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('30px "Amiri Quran"', 'ب')))).toBe(true)
  await expect(page.locator('.quran').first()).toHaveCSS('font-family', '"Amiri Quran"')
})

test('finds and opens a surah from the list', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.surahs li')).toHaveCount(114)
  await page.getByLabel('Find a surah by name or number').fill('al kahf')
  await page.getByRole('link', { name: 'Al-Kahf' }).click()
  await expect(page).toHaveURL(/#\/18$/)
  await expect(page.locator('main')).toBeFocused()
  await expect(page.locator('[data-ayah-text]')).toHaveCount(110)
})

test('opens an address with an ayah, and shows and selects that ayah', async ({ page }) => {
  await page.goto('/#/2/255')
  const ayah = page.locator('#ayah-255')
  await expect(ayah).toBeInViewport()
  await expect(ayah).toBeFocused()
  await expect(ayah).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('[aria-current=true]')).toHaveCount(1)
})

test('navigates by surah and ayah with the keyboard', async ({ page }) => {
  await page.goto('/#/2')
  await page.getByLabel('Ayah', { exact: true }).fill('282')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/2\/282$/)
  await expect(page.locator('#ayah-282')).toBeInViewport()

  await page.getByLabel('Surah', { exact: true }).selectOption('36')
  await expect(page).toHaveURL(/#\/36$/)
  await expect(page.locator('[data-ayah-text]')).toHaveCount(83)

  await page.goBack()
  await expect(page.locator('#ayah-282')).toBeInViewport()
})

test('explains addresses that do not exist', async ({ page }) => {
  await page.goto('/#/115')
  await expect(page.getByRole('heading', { name: 'Surah 115 does not exist' })).toBeVisible()
  await page.goto('/#/1/8')
  await expect(page.getByRole('alert')).toContainText('no ayah 8')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(7)
  await page.goto('/#/unknown')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})

test('can retry after a failed download', async ({ page }) => {
  await page.route('**/surahs/112.json', (route) => route.abort())
  await page.goto('/#/112')
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await page.unroute('**/surahs/112.json')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('[data-ayah-text]')).toHaveCount(4)
})

test('credits Tanzil on every page and states the reading tradition', async ({ page }) => {
  for (const path of ['/', '/#/1', '/#/about']) {
    await page.goto(path)
    await expect(page.locator('footer a[href="https://tanzil.net/"]')).toBeVisible()
  }
  await expect(page.getByRole('definition').filter({ hasText: "Hafs 'an Asim" })).toBeVisible()
  await expect(page.getByLabel('Tanzil copyright notice')).toContainText('CHANGING IT IS NOT ALLOWED')
  for (const name of ['SIL Open Font License', 'Licenses of the libraries used']) {
    const href = await page.getByRole('link', { name }).getAttribute('href')
    expect((await page.request.get(new URL(href!, page.url()).href)).headers()['content-type'], name).not.toContain('html')
  }
})

for (const path of ['/', '/#/2/255', '/#/about', '/#/115']) {
  test(`is accessible, fits the screen and stays private: ${path}`, async ({ page, baseURL }) => {
    const problems: string[] = []
    page.on('request', (request) => {
      if (!request.url().startsWith(`${baseURL}/`)) problems.push(`external request: ${request.url()}`)
    })
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text())
    })
    page.on('pageerror', (error) => problems.push(error.message))

    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Loading…')).toHaveCount(0)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    await page.setViewportSize({ width: 320, height: 640 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBe(0)
    expect(problems).toEqual([])
  })
}
