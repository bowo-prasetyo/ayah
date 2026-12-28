import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const FONT = '**/*.woff2*'
const text = (page: Page) => page.locator('[data-ayah-text], [data-basmalah]')
const message = (page: Page) => page.getByRole('alert').filter({ hasText: "The Qur'an font could not be loaded" })
const fontLoaded = (page: Page) =>
  page.evaluate(() => [...document.fonts].some((font) => font.family.includes('Scheherazade New') && font.status === 'loaded'))

test('shows no text when the font fails, and can try again', async ({ page }) => {
  await page.route(FONT, (route) => route.abort())
  await page.goto('./#/11/41')
  await expect(message(page)).toBeVisible()
  await expect(text(page)).toHaveCount(0)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(message(page)).toBeVisible()
  await expect(text(page)).toHaveCount(0)

  await page.unroute(FONT)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('#ayah-41')).toBeFocused()
  expect(await fontLoaded(page)).toBe(true)
})

test('shows no text while the font is on its way, and explains it after ten seconds', async ({ page }) => {
  await page.clock.install()
  await page.route(FONT, () => {}) // never answered
  const surah = page.waitForResponse('**/surahs/011.json')
  await page.goto('./#/11/41', { waitUntil: 'commit' }) // without the font, loading never ends
  await surah
  await page.clock.runFor(9_000)
  await expect(page.getByText('Loading…')).toBeVisible()
  await expect(text(page)).toHaveCount(0)
  await page.clock.runFor(2_000)
  await expect(message(page)).toBeVisible()
  await expect(text(page)).toHaveCount(0)
})

test('uses a font of the device only when the reader chooses it, and keeps warning', async ({ page }) => {
  await page.route(FONT, (route) => route.abort())
  await page.goto('./#/112/2')
  await page.getByRole('button', { name: "Show with this device's font" }).click()
  const warning = page.getByText("This device's font may draw some marks incorrectly")
  await expect(page.locator('#ayah-2')).toBeFocused()
  await expect(warning).toBeVisible()

  await page.locator('a[rel=next]').click()
  await expect(page).toHaveTitle(/^113\. /)
  await expect(page.locator('[data-ayah-text]')).toHaveCount(5)
  await expect(warning).toBeVisible()

  await page.unroute(FONT)
  await page.getByRole('button', { name: "Try the Qur'an font again" }).click()
  await expect(page.locator('[data-ayah-text]')).toHaveCount(5)
  await expect(warning).toHaveCount(0)
  expect(await fontLoaded(page)).toBe(true)
})
