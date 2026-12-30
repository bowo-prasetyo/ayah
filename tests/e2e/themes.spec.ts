import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { original } from './original.ts'
import { serveSite } from './site.ts'

const heading = (page: Page) => page.getByRole('heading', { level: 1 })
const passages = (page: Page) => page.locator('[data-passage]')
const find = (page: Page) => page.getByLabel('Find a theme, for example Noah')

test('finds a theme, and shows its ayahs', async ({ page }) => {
  await page.goto('./#/')
  await page.getByRole('link', { name: 'Themes', exact: true }).click()
  await expect(heading(page)).toHaveText('Themes')
  await expect(page.getByText('This is the selection of one book from 1930, not a complete list.')).toBeVisible()
  await expect(page.getByText('322 headings')).toBeVisible()
  await expect(page.locator('.themes li').first()).toHaveText('A‘âd (the tribe of) (14)')
  await find(page).fill('dhul kifl')
  await expect(page.getByText('1 heading', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Dhû’l-Kifl' }).click()

  await expect(heading(page)).toHaveText('Dhû’l-Kifl')
  await expect(page).toHaveTitle('Dhû’l-Kifl · Ayah')
  await expect(page.getByText('not a complete list')).toBeVisible()
  await expect(page.getByText('No person has reviewed', { exact: false }).or(page.getByText('no person has reviewed'))).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('of the chosen')
  // The book has the number 38:49.
  await expect(passages(page).locator('> a')).toHaveText(['Al-Anbiyaa 21:85', 'Saad 38:48'])
  await expect(passages(page).nth(1).locator('[data-result-arabic]')).toHaveText(original.get(38)![47]!)
  await passages(page).nth(1).getByRole('link').click()
  await expect(page).toHaveURL(/#\/38\/48$/)
})

test('says when the book gives no end, and shortens long passages', async ({ page }) => {
  await page.goto('./#/themes/general/pharaoh')
  await expect(page.getByText('The book does not say where it ends.')).toBeVisible()
  const long = passages(page).filter({ hasText: '7:103–140' })
  await expect(long.locator('[data-result-arabic]')).toHaveText(original.get(7)!.slice(102, 105))
  await expect(long.getByRole('link', { name: 'Continue in the reader with 7:106' })).toHaveAttribute('href', '#/7/106')
  await expect(passages(page).getByRole('link', { name: '17:101 and following' })).toBeVisible()

  await page.goto('./#/themes/general/baal')
  await expect(passages(page)).toHaveCount(1)
  await expect(page.getByText('The book does not say where it ends.')).toHaveCount(0)
})

test('shows more passages, and returns to the same place', async ({ page }) => {
  await page.goto('./#/themes/general/day-the-last')
  await expect(page.getByText(/^\d+ passages\. The first 20 are shown\.$/)).toBeVisible()
  await expect(passages(page)).toHaveCount(20)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(passages(page)).toHaveCount(40)
  await expect(passages(page).nth(20).locator('> a')).toBeFocused()
  await passages(page).nth(30).locator('> a').click()
  await expect(page.locator('.surah-header')).toBeVisible()
  await page.goBack()
  await expect(passages(page)).toHaveCount(40)
  await expect(passages(page).nth(30)).toBeInViewport()
})

test('follows the references of the book to other headings', async ({ page }) => {
  await page.goto('./#/themes')
  await find(page).fill('gardens of eden')
  await page.getByRole('link', { name: 'Gardens of Eden' }).click()
  await expect(heading(page)).toHaveText('Paradise')
  await expect(heading(page)).toBeInViewport()

  await page.goto('./#/themes/general/kabah-the')
  await page.getByRole('link', { name: 'Worship (Index of Legislation)' }).click()
  await expect(page).toHaveURL(/#\/themes\/legislation\/worship$/)
  await expect(heading(page)).toHaveText('Worship')
})

test('explains what is unclear in the book', async ({ page }) => {
  await page.goto('./#/themes/general/angels')
  await expect(page.getByText('Note by Ayah: The book lists all these ayahs in this place.')).toBeVisible()
  await page.goto('./#/themes/general/ezekiel')
  await expect(page.getByText('The book means its footnote on this ayah')).toBeVisible()
  await page.goto('./#/themes/general/patience')
  await expect(heading(page)).toHaveText('Theme not found')
  await page.getByRole('link', { name: 'See all themes' }).click()
  await find(page).fill('patience')
  await expect(page.getByText('0 headings')).toBeVisible()
  await page.getByRole('link', { name: 'the root of an Arabic word' }).click()
  await expect(heading(page)).toHaveText('Roots')
})

test('copies a theme to a private collection', async ({ page }) => {
  await page.goto('./#/themes/general/elisha')
  await page.getByRole('button', { name: 'Copy to a collection' }).click()
  const name = page.getByLabel('Name of the collection')
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Elisha')
  await expect(page.getByText('Copies 2 ayahs to a private collection')).toBeVisible()
  await expect(page.getByText('only the first ayah is copied')).toHaveCount(0)
  await name.press('Enter')
  await expect(page.getByText('2 ayahs copied to Elisha')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy to a collection' })).toBeFocused()

  // Into the same collection, also with other capital letters.
  await page.goto('./#/themes/general/baal')
  await expect(page.getByText('copied to')).toHaveCount(0)
  await page.getByRole('button', { name: 'Copy to a collection' }).click()
  await name.fill('ELISHA')
  await expect(page.getByText('You already have a collection with this name.')).toBeVisible()
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await page.getByRole('link', { name: 'Elisha' }).click()
  await expect(page.locator('.notebook > li')).toHaveCount(3)
  await page.reload()
  await expect(page.locator('.notebook > li')).toHaveCount(3)
})

test('says when a copy could not be saved', async ({ page }) => {
  await page.goto('./#/themes/general/elisha')
  await page.getByRole('button', { name: 'Copy to a collection' }).click()
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('could not be saved')
  await page.reload()
  await page.goto('./#/notebook')
  await expect(page.locator('.notebook > li')).toHaveCount(0)
})

test('can load the themes again after a failure', async ({ page }) => {
  await page.route('**/pickthall-1930-index/index.json', (route) => route.abort())
  await page.goto('./#/themes')
  await expect(page.getByRole('button', { name: /again/i })).toBeVisible()
  await page.unroute('**/pickthall-1930-index/index.json')
  await page.getByRole('button', { name: /again/i }).click()
  await expect(page.getByText('322 headings')).toBeVisible()
})

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' })

  test('works offline', async ({ page }) => {
    const site = await serveSite('/')
    await page.goto(`${site.url}#/112`)
    await expect(page.locator('[data-offline-status]')).toHaveText('Ready to read offline.', { timeout: 30_000 })
    await site.stop()
    await page.goto(`${site.url}#/themes`)
    await page.reload()
    await page.getByRole('link', { name: 'Baal', exact: true }).click()
    await expect(passages(page)).toHaveCount(1)
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`themes are accessible and fit narrow screens: ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: 320, height: 640 })
    const check = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    }
    await page.goto('./#/themes')
    await expect(page.getByText('322 headings')).toBeVisible()
    await check()
    await page.goto('./#/themes/general/creation')
    await expect(passages(page).first()).toBeVisible()
    await page.getByRole('button', { name: 'Copy to a collection' }).click()
    await check()
  })
}
