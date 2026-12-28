import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { goToAyah, goToPage } from './go-to.ts'

const current = (page: Page) => page.locator('.current-place')
/** How far the element is below the header of the site. */
const belowHeader = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => {
    const header = document.querySelector('.site-header')!.getBoundingClientRect().bottom
    return Math.abs(element.getBoundingClientRect().top - header)
  })

test('opens the page that is typed, from the list and in the reader', async ({ page }) => {
  await page.goto('./')
  // Page 586 begins with the end of 'Abasa, as in the Mushaf that Ayah follows, not with At-Takwir.
  await goToPage(page, 586)
  await expect(page).toHaveURL(/#\/80\/41$/)
  await expect(page.locator('#ayah-41')).toBeFocused()
  await expect(page.locator('#ayah-41')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#ayah-41 .part-mark')).toHaveText('Page 586')
  await expect(current(page)).toHaveText(/^Page 586 · /)

  // A page that begins with a surah opens at its title.
  await goToPage(page, 262)
  await expect(page).toHaveURL(/#\/15$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Al-Hijr' })).toBeInViewport()
  await expect(page.locator('.surah-header')).toContainText('99 ayahs · Page 262')
  await expect(current(page)).toHaveText(/^Page 262 · /)
  await expect(page.locator('.part-mark')).toHaveText(['Page 263', 'Page 264', 'Page 265', 'Page 266', 'Page 267'])
})

test('shows the current page while reading, and where to continue', async ({ page }) => {
  await page.goto('./#/2')
  await expect(current(page)).toHaveText(/^Page 2 · /)
  await expect(current(page)).toBeInViewport()
  await page.locator('#ayah-255').evaluate((ayah) => ayah.scrollIntoView())
  await expect(current(page)).toHaveText(/^Page 42 · /)
  await expect(current(page)).toBeInViewport()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ayah:position'))).toBe('{"surah":2,"ayah":255}')
  await page.goto('./#/')
  await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveText(/Al-Baqara, ayah 255, page 42$/)
})

test('shows the page of the last ayah at the end of a surah, although an earlier page is at the top', async ({ page }) => {
  await page.goto('./#/80')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(42)
  await expect(current(page)).toHaveText(/^Page 585 · /)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(current(page)).toHaveText(/^Page 586 · /)
})

test('returns to a place that is already the address', async ({ page }) => {
  await page.goto('./#/2/20')
  await expect(page.locator('#ayah-20')).toBeFocused()
  await goToPage(page, 121)
  await expect(page.locator('#ayah-78')).toBeFocused()
  for (const again of [() => goToPage(page, 121), () => goToAyah(page, 78)]) {
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(current(page)).toHaveText(/^Page 106 · /)
    await again()
    await expect.poll(() => belowHeader(page, '#ayah-78')).toBeLessThanOrEqual(1)
    await expect(current(page)).toHaveText(/^Page 121 · /)
  }
})

test('refuses a page that does not exist', async ({ page }) => {
  await page.goto('./#/2/20')
  await goToPage(page, 605)
  await expect(page.locator('#page-input:invalid')).toHaveCount(1)
  await expect(page).toHaveURL(/#\/2\/20$/)
})

test('shows the text without page numbers when they cannot be loaded', async ({ page }) => {
  await page.route('**/pages.json', (route) => route.abort())
  await page.goto('./#/112')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(4)
  await expect(page.getByText(/^Page/)).toHaveCount(0)
  await page.goto('./#/')
  await expect(page.locator('.surahs li')).toHaveCount(114)
})

test('names the Mushaf that the page numbers follow', async ({ page }) => {
  await page.goto('./#/about')
  await expect(page.getByText('Medina Mushaf, 604 pages, as in the King Fahd Complex')).toBeVisible()
})

for (const theme of ['light', 'dark'] as const) {
  test(`page numbers are accessible and fit narrow screens: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: 320, height: 640 })
    for (const path of ['./#/80/41', './#/']) {
      await page.goto(path)
      await expect(page.getByLabel('Page', { exact: true })).toBeVisible()
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
    }
  })
}
