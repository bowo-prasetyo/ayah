import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { original } from './original.ts'
import { serveSite } from './site.ts'

const details = (page: Page) => page.getByRole('region', { name: 'The chosen word' })
const words = (page: Page) => page.locator('[data-ayah-text] a')
const RHM = `./#/root/${encodeURIComponent('رحم')}`

test('shows the grammar and the root of a word', async ({ page }) => {
  await page.goto('./#/112')
  await page.getByRole('link', { name: 'Words of ayah 112:4' }).click()
  await expect(page.locator('[data-ayah-text]')).toHaveText(original.get(112)![3]!)
  await expect(details(page)).toHaveText('Tap a word to see its grammar, dictionary form and root.')
  await words(page).first().click()
  await expect(details(page)).toContainText('Word 1 of 5')
  await expect(details(page).getByRole('listitem')).toHaveCount(2)
  await expect(details(page).getByRole('listitem').first()).toContainText('Coordinating conjunction')
  await expect(words(page).first()).toHaveAttribute('aria-current', 'true')

  // With the keyboard, too.
  await words(page).nth(4).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/words\/112\/4\/5$/)
  await expect(details(page)).toContainText('Noun: masculine, indefinite, nominative')
  await expect(details(page)).toContainText('Dictionary form: أَحَد')
  await page.reload()
  await expect(details(page)).toContainText('Word 5 of 5')
  expect(await page.locator('[data-ayah-text]').textContent()).toBe(original.get(112)![3])

  // Choosing words adds no steps to the way back.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Al-Ikhlaas')
})

test('shows all ayahs with a root', async ({ page }) => {
  await page.goto('./#/words/1/3/1')
  await details(page).getByRole('link', { name: 'ر ح م' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Root ر ح م')
  await expect(page.getByText('339 words in 313 ayahs. The first 20 are shown.')).toBeVisible()
  const results = page.locator('.results > li')
  await expect(results.first().locator('mark')).toHaveText(original.get(1)![0]!.split(' ').slice(2))
  await expect(results.first().locator('[data-result-arabic]')).toHaveText(original.get(1)![0]!)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(results).toHaveCount(40)
  await expect(results.nth(20).getByRole('link')).toBeFocused()

  // The reader comes back to the same place.
  await results.nth(30).getByRole('link').click()
  await expect(page.locator('.surah-header')).toBeVisible()
  await page.goBack()
  await expect(results).toHaveCount(40)
  await expect(results.nth(30)).toBeInViewport()

  await page.getByRole('navigation', { name: 'Dictionary forms' }).getByRole('link', { name: 'رَحْمَٰن' }).click()
  await expect(page.getByText(/^57 words in \d+ ayahs\./)).toBeVisible()
  await expect(results.first().locator('mark')).toHaveCount(1)
})

test('finds a root', async ({ page }) => {
  await page.goto('./#/search')
  await page.getByRole('link', { name: 'Find ayahs by the root of a word' }).click()
  await expect(page.getByText('1,642 roots', { exact: true })).toBeVisible()
  await page.getByLabel('Find a root').fill('ا ل ه')
  await expect(page.getByText('1 root', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'أ ل ه' }).click()
  await expect(page.getByText(/^2,851 words in/)).toBeVisible()
})

test('says when a word, an ayah or a root does not exist, or cannot be loaded', async ({ page }) => {
  await page.goto('./#/words/1/8')
  await expect(page.getByText('This ayah does not exist.')).toBeVisible()
  await page.goto('./#/words/1/1/9')
  await expect(details(page)).toContainText('Tap a word')
  await page.goto(`./#/root/${encodeURIComponent('ببب')}`)
  await expect(page.getByText('This root was not found')).toBeVisible()

  await page.route('**/words.json', (route) => route.abort())
  await page.goto('./#/')
  await page.reload()
  await page.goto('./#/words/1/1')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.unroute('**/words.json')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(words(page)).toHaveCount(4)
})

test('shows the translation of the ayah if the reader wants, and names the sources', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ayah:preferences', JSON.stringify({ translations: ['pickthall-1930'] })))
  await page.goto('./#/words/112/1')
  await expect(page.locator('[data-translation-text]')).toHaveText('Say: He is Allah, the One!')
  await expect(page.getByRole('link', { name: 'Quranic Arabic Corpus' })).toHaveAttribute('href', 'http://corpus.quran.com')
  await expect(page.getByText('it can contain mistakes')).toBeVisible()
  await page.getByRole('link', { name: 'Next ayah' }).click()
  await expect(page.locator('[data-ayah-text]')).toHaveText(original.get(112)![1]!)
})

test('keeps a chosen word visible in a long ayah', async ({ page }) => {
  await page.goto('./#/words/2/282')
  await expect(words(page)).toHaveCount(128)
  await words(page).nth(70).click()
  await expect(details(page)).toContainText('Word 71 of 128')
  await expect(details(page).getByRole('listitem').first()).toBeInViewport()
  await expect(words(page).nth(70)).toBeInViewport()
})

test.describe('without a connection', () => {
  test.use({ serviceWorkers: 'allow' })

  test('works offline', async ({ page }) => {
    const site = await serveSite('/')
    await page.goto(`${site.url}#/112`)
    await expect(page.locator('[data-offline-status]')).toHaveText('Ready to read offline.', { timeout: 30_000 })
    await site.stop()
    await page.goto(`${site.url}#/words/112/1/4`)
    await page.reload()
    await expect(details(page)).toContainText('Word 4 of 4')
    await details(page).getByRole('link').click()
    await expect(page.locator('.results > li').first()).toBeVisible()
  })
})

for (const theme of ['light', 'dark']) {
  test(`pages about words are accessible and fit narrow screens: ${theme}`, async ({ page }) => {
    await page.addInitScript((theme) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme })), theme)
    await page.setViewportSize({ width: 320, height: 640 })
    for (const [address, ready] of [['./#/words/2/255/7', '.word-parts'], [RHM, '.results li'], ['./#/roots', '.roots li']] as const) {
      await page.goto(address)
      await expect(page.locator(ready).first()).toBeVisible()
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    }
  })
}
