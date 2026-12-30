import { readFile } from 'node:fs/promises'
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

/** The name of the file, its table and the notes below it. No cell of these lists contains a comma. */
async function downloadList(page: Page) {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download as CSV' }).click()
  const file = await download
  const text = await readFile(await file.path(), 'utf8')
  expect(text.startsWith('\uFEFF')).toBe(true)
  const lines = text.slice(1).split('\r\n')
  const end = lines.indexOf('')
  return { name: file.suggestedFilename(), rows: lines.slice(0, end).map((line) => line.split(',')), notes: lines.slice(end).join('\n') }
}

test('downloads the whole list with its sources', async ({ page }) => {
  await page.goto('./#/statistics?by=ayahs&order=longest')
  await expect(rows(page).first()).toContainText('2. Al-Baqara')
  const surahs = await downloadList(page)
  expect(surahs.name).toMatch(/^ayah-\d+\.\d+\.\d+-surahs\.csv$/)
  expect(surahs.rows).toHaveLength(115)
  expect(surahs.rows.slice(0, 2)).toEqual([
    ['Number', 'Surah', 'Revelation', 'Ayahs', 'Words', 'Letters'],
    ['1', 'Al-Faatiha', 'Meccan', '7', '29', '139'],
  ])
  expect(surahs.rows.slice(1).reduce((sum, row) => sum + Number(row[5]), 0)).toBe(325386)
  expect(surahs.notes).toContain('6236 ayahs, 77429 words, 325386 letters')
  for (const source of ['Tanzil Quran Text (Uthmani, Version 1.1)', 'Kais Dukes', 'non-commercial', 'Quran metadata 1.0']) {
    expect(surahs.notes).toContain(source)
  }

  // A list that is filtered on the page is complete in the file.
  await page.goto('./#/statistics?show=forms')
  await page.getByLabel('Find words that contain').fill('رحمن')
  await expect(rows(page)).toHaveCount(1)
  const forms = await downloadList(page)
  expect(forms.rows[0]).toEqual(['Dictionary form', 'Root', 'Count'])
  expect(forms.rows.length).toBeGreaterThan(4000)
  expect(forms.rows.filter((row) => row[1] === 'رحم' && row[2] === '57')).toHaveLength(1)

  await page.goto('./#/statistics?show=letters')
  await expect(rows(page).first()).toContainText('52,655')
  const letters = await downloadList(page)
  expect(letters.rows).toHaveLength(31)
  expect(letters.rows[1]).toEqual(['ا', '52655'])
  expect(letters.notes).not.toContain('Dukes')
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
