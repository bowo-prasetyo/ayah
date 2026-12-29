import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { serveSite } from './site.ts'

const rows = (page: Page) => page.locator('.statistics').first().locator('tbody tr')

test('shows the sizes of surahs and juz', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Statistics' }).click()
  await expect(page.locator('.totals')).toContainText('77,429')
  await expect(page.locator('.totals')).toContainText('325,386')
  await expect(rows(page)).toHaveCount(20)
  await expect(rows(page).first()).toContainText('1. Al-Faatiha')
  await page.getByRole('combobox', { name: 'Show' }).selectOption('Ayahs')
  await page.getByRole('combobox', { name: 'Order' }).selectOption('Longest first')
  await expect(rows(page).first()).toContainText('2. Al-Baqara')
  await expect(rows(page).first().getByRole('cell')).toHaveText(['286', '4.6%'])
  await expect(rows(page).nth(1)).toContainText('26. Ash-Shu')
  await page.reload()
  await expect(rows(page).nth(1)).toContainText('26. Ash-Shu')

  // The rest, and back to the same place.
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(rows(page).nth(20).getByRole('rowheader')).toBeFocused()
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(rows(page)).toHaveCount(114)
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
  await rows(page).nth(60).getByRole('link').click()
  await expect(page.locator('.surah-header')).toBeVisible()
  await page.goBack()
  await expect(rows(page)).toHaveCount(114)
  await expect(rows(page).nth(60)).toBeInViewport()
  await expect(page).toHaveTitle('Statistics: Surahs · Ayah')

  const revelation = page.locator('.statistics').nth(1).getByRole('row')
  await expect(revelation).toContainText(['Revelation', 'Meccan', 'Medinan'])

  await page.getByRole('link', { name: 'Juz', exact: true }).click()
  await expect(rows(page).first()).toContainText('Juz 1')
})

test('shows the most frequent roots, forms, words and letters', async ({ page }) => {
  await page.goto('./#/roots')
  await page.getByRole('link', { name: 'The most frequent roots' }).click()
  await expect(rows(page).first()).toContainText('أ ل ه')
  await expect(rows(page).first()).toContainText('2,851')
  await rows(page).first().getByRole('link').click()
  await expect(page.getByText(/^2,851 words in/)).toBeVisible()
  await page.goBack()

  await page.getByRole('link', { name: 'Dictionary forms' }).click()
  await page.getByLabel('Find words that contain').fill('رحمن')
  await expect(page.getByText('1 different dictionary form', { exact: true })).toBeVisible()
  await rows(page).getByRole('link').click()
  await expect(page.getByText(/^57 words in/)).toBeVisible()
  await page.goBack()

  await page.getByRole('link', { name: 'Words in modern spelling' }).click()
  // What was typed belongs to the other list.
  await expect(page.getByLabel('Find words that contain')).toHaveValue('')
  await expect(page.getByText('77,800 words instead of 77,429')).toBeVisible()
  await page.getByLabel('Find words that contain').fill('ظظظ')
  await expect(page.getByText('0 different words')).toBeVisible()
  await expect(rows(page)).toHaveCount(0)

  await page.getByRole('link', { name: 'Letters' }).click()
  await expect(rows(page).first().getByRole('cell')).toHaveText(['52,655', '16.2%'])
  await expect(page).toHaveTitle('Statistics: Letters · Ayah')
})

test('says when it cannot count, and ignores an unknown address', async ({ page }) => {
  await page.route('**/words.json', (route) => route.abort())
  await page.goto('./#/statistics?show=constructor&by=x&order=x')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute('**/words.json')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(rows(page).first()).toContainText('1. Al-Faatiha')
})

test.describe('without a connection', () => {
  test.use({ serviceWorkers: 'allow' })

  test('works offline', async ({ page }) => {
    const site = await serveSite('/')
    await page.goto(site.url)
    await expect(page.locator('[data-offline-status]')).toHaveText('Ready to read offline.', { timeout: 30_000 })
    await site.stop()
    await page.goto(`${site.url}#/statistics?show=written`)
    await page.reload()
    await expect(rows(page).first().getByRole('cell').first()).toHaveText('1,098')
  })
})

for (const theme of ['light', 'dark']) {
  test(`statistics are accessible and fit narrow screens: ${theme}`, async ({ page }) => {
    await page.addInitScript((theme) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme })), theme)
    await page.setViewportSize({ width: 320, height: 640 })
    for (const [show, title] of [['surahs', 'Surahs'], ['juz&by=letters', 'Juz'], ['forms', 'Dictionary forms'], ['written', 'Words as written'], ['letters', 'Letters']] as const) {
      await page.goto(`./#/statistics?show=${show}`)
      await expect(page.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible()
      await expect(rows(page).first()).toBeVisible()
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    }
  })
}
