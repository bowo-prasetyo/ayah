import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('opens a juz, a hizb and a quarter from the list', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('navigation', { name: 'Browse by' }).getByRole('link', { name: 'Juz' }).click()
  await expect(page).toHaveURL(/#\/juz$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Juz and hizb' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(30)
  await expect(page.locator('.juzs ul a')).toHaveCount(240)
  await expect(page.locator('.juzs > li').nth(13)).toContainText('From Al-Hijr 15:1 · Page 262')

  await page.getByRole('link', { name: 'Juz 3', exact: true }).click()
  await expect(page).toHaveURL(/#\/2\/253$/)
  await expect(page.locator('#ayah-253')).toBeFocused()
  await expect(page.locator('#ayah-253')).toBeInViewport()

  await page.goBack()
  await page.getByRole('link', { name: 'Hizb 28', exact: true }).click()
  await expect(page).toHaveURL(/#\/16\/51$/)
  await expect(page.locator('#ayah-51')).toBeFocused()

  // The text has the sign of this quarter at 15:49, although Tanzil's table names 15:50.
  await page.goBack()
  await page.getByRole('link', { name: '¼ of hizb 27, 15:49' }).click()
  await expect(page).toHaveURL(/#\/15\/49$/)
  await expect(page.locator('#ayah-49 [data-ayah-text]')).toContainText('\u06DE')

  // A juz that begins with a surah opens at its title.
  await page.goBack()
  await page.getByRole('link', { name: 'Juz 30', exact: true }).click()
  await expect(page).toHaveURL(/#\/78$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
})

test('shows the juz and hizb while reading, and where one begins', async ({ page }) => {
  await page.goto('./#/2')
  const place = page.locator('.current-place')
  await expect(page.locator('.surah-header')).toContainText('286 ayahs · Page 2 · Juz 1 · Hizb 1')
  await expect(place).toHaveText('Page 2 · Juz 1 · Hizb 1')
  await expect(page.locator('#ayah-142 .part-mark')).toHaveText('Page 22 · Juz 2 · Hizb 3')
  await expect(page.locator('#ayah-75 .part-mark')).toHaveText('Hizb 2')
  await expect(page.locator('.part-mark', { hasText: 'Hizb' })).toHaveText([
    'Hizb 2',
    'Page 22 · Juz 2 · Hizb 3',
    'Page 32 · Hizb 4',
    'Page 42 · Juz 3 · Hizb 5',
  ])
  await page.locator('#ayah-142').evaluate((ayah) => ayah.scrollIntoView())
  await expect(place).toHaveText('Page 22 · Juz 2 · Hizb 3')
})

test('shows the text and the pages when the juz cannot be loaded', async ({ page }) => {
  await page.route('**/divisions.json', (route) => route.abort())
  await page.goto('./#/2/142')
  await expect(page.locator('.current-place')).toHaveText('Page 22')
  await page.goto('./#/juz')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.unroute('**/divisions.json')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(30)
})

for (const theme of ['light', 'dark'] as const) {
  test(`the list of juz is accessible and fits narrow screens: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: 320, height: 640 })
    for (const path of ['./#/juz', './#/2/142']) {
      await page.goto(path)
      await expect(page.locator('.juzs, #ayah-142').first()).toBeVisible()
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
    }
  })
}
