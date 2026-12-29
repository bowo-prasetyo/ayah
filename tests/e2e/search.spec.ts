import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { original } from './original.ts'

const results = (page: Page) => page.locator('.results li')
const summary = (page: Page) => page.getByRole('status').first()
const searchFor = async (page: Page, words: string) => {
  await page.getByLabel('Words in Arabic or English').fill(words)
  await page.getByRole('button', { name: 'Search' }).click()
}
/** The original text of an ayah, without the basmalah that the reader shows on its own line. */
const ayahText = (surah: number, ayah: number) => {
  const text = original.get(surah)![ayah - 1]!
  return ayah === 1 && surah !== 1 && surah !== 9 ? text.split(' ').slice(4).join(' ') : text
}

test('finds modern Arabic spelling, shows the Uthmani text, and opens the ayah', async ({ page }) => {
  const requested: string[] = []
  page.on('request', (request) => requested.push(request.url()))
  await page.goto('./#/')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Search' }).click()
  await expect(page.getByRole('heading', { name: "Search the Qur'an" })).toBeVisible()
  expect(requested.filter((url) => /simple-clean|translations/.test(url))).toEqual([])

  await searchFor(page, 'العالمين')
  await expect(summary(page)).toHaveText('61 ayahs found. The first 20 are shown.')
  await expect(results(page)).toHaveCount(20)
  await expect(results(page).first().locator('[data-result-arabic]')).toHaveText(ayahText(1, 2))
  await expect(page.getByText("Found in Tanzil's text in modern spelling")).toBeVisible()
  // The translation is off, so it is neither shown nor loaded.
  await expect(page.locator('[data-result-translation]')).toHaveCount(0)
  expect(requested.filter((url) => url.includes('translations'))).toEqual([])
  // Every result shows the original text of its ayah.
  for (const result of await results(page).all()) {
    const [, surah, ayah] = /(\d+):(\d+)/.exec(await result.getByRole('link').innerText())!.map(Number)
    expect(await result.locator('[data-result-arabic]').textContent()).toBe(ayahText(surah!, ayah!))
  }

  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(results(page)).toHaveCount(40)
  await expect(results(page).nth(20).getByRole('link')).toBeFocused()

  const link = results(page).nth(30).getByRole('link')
  const [, surah, ayah] = /(\d+):(\d+)/.exec(await link.innerText())!
  await link.scrollIntoViewIfNeeded()
  const place = await page.evaluate(() => window.scrollY)
  await link.click()
  await expect(page).toHaveURL(new RegExp(`#/${surah}/${ayah}$`))
  await expect(page.locator(`#ayah-${ayah}`)).toBeFocused()

  // Back at the same place, with the same results.
  await page.goBack()
  await expect(results(page)).toHaveCount(40)
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - place)).toBeLessThan(3)
  await expect(page).toHaveTitle('Search: العالمين · Ayah')
})

test('finds words in the translation, marks them, and names the translator', async ({ page }) => {
  await page.goto('./#/search')
  await searchFor(page, '"lord of the worlds"')
  await expect(page.getByText('English translation by Marmaduke Pickthall (1930), an interpretation')).toBeVisible()
  const first = results(page).first()
  await expect(first.locator('[data-result-translation]')).toHaveText('Praise be to Allah, Lord of the Worlds,')
  await expect(first.locator('mark')).toHaveText('Lord of the Worlds')
  await expect(first.locator('[data-result-arabic]')).toHaveText(ayahText(1, 2))
})

test('limits a search to a surah or a juz, and keeps it in the address', async ({ page }) => {
  await page.goto('./#/search?q=allah')
  await expect(results(page)).toHaveCount(20)
  await page.getByLabel('Search in').selectOption({ label: '112. Al-Ikhlaas' })
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(summary(page)).toHaveText('2 ayahs found.')
  await page.reload()
  await expect(summary(page)).toHaveText('2 ayahs found.')
  await expect(page.getByLabel('Search in')).toHaveValue('s112')
  await page.getByLabel('Search in').selectOption({ label: 'Juz 30' })
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page).toHaveURL(/in=j30/)
  await expect(results(page).first().getByRole('link')).toContainText(/ (7[89]|[89]\d|1[01]\d):/)
  await page.goBack()
  await expect(summary(page)).toHaveText('2 ayahs found.')
  await expect(page.getByLabel('Search in')).toHaveValue('s112')
})

for (const part of ['s999', 'j31', 's02', 'xyz']) {
  test(`does not search the whole Qur'an when a part does not exist: ${part}`, async ({ page }) => {
    const requested: string[] = []
    page.on('request', (request) => requested.push(request.url()))
    await page.goto(`./#/search?q=allah&in=${part}`)
    await expect(page.getByRole('alert')).toContainText('a part of the Qur\'an that does not exist')
    await expect(page.locator('#search-part option:checked')).toHaveText('Unknown part')
    await expect(summary(page)).toHaveText('')
    await expect(results(page)).toHaveCount(0)
    expect(requested.filter((url) => url.includes('/translations/'))).toEqual([])

    // An ayah number is not a search, so it still works.
    await searchFor(page, '2:255')
    await expect(page.getByRole('link', { name: 'Go to ayah Al-Baqara 2:255' })).toBeVisible()
    await page.goBack()

    // Only the reader makes the search wider.
    await page.getByRole('link', { name: "Search the whole Qur'an" }).click()
    await expect(page).toHaveURL(/#\/search\?q=allah$/)
    await expect(results(page)).toHaveCount(20)
    await expect(page.getByLabel('Search in')).toHaveValue('')
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
}

test('shows the translation with Arabic results when the reader has chosen one', async ({ page }) => {
  await page.goto(`./#/search?q=${encodeURIComponent('الصمد')}`)
  await expect(results(page)).toHaveCount(1)
  await expect(page.locator('[data-result-translation]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Display' }).click()
  await page.getByLabel('English: Pickthall, 1930').check()
  await expect(page.locator('[data-result-translation]')).toHaveText('Allah, the eternally Besought of all!')
  await expect(page.getByText('The English is an interpretation of the meaning by Marmaduke Pickthall (1930)')).toBeVisible()
})

test('opens an ayah by its number, and helps when nothing is found', async ({ page }) => {
  await page.goto('./#/search')
  await searchFor(page, '2:255')
  await page.getByRole('link', { name: 'Go to ayah Al-Baqara 2:255' }).click()
  await expect(page.locator('#ayah-255')).toBeFocused()

  await page.goto('./#/search')
  await searchFor(page, 'computer')
  await expect(summary(page)).toHaveText('No ayah found.')
  await expect(page.getByText('uses older words')).toBeVisible()
  await searchFor(page, '<img src=x onerror=alert(1)>')
  await expect(summary(page)).toHaveText('No ayah found.')

  await page.goto('./#/')
  await page.getByLabel('Find a surah by name or number').fill('mercy')
  await page.getByRole('link', { name: 'search the ayahs for “mercy”' }).click()
  await expect(results(page)).toHaveCount(20)
})

test('shows only the last search when an earlier one takes longer', async ({ page }) => {
  let deliver = () => {}
  const waiting = new Promise<void>((resolve) => (deliver = resolve))
  await page.route('**/translations/**/surahs/050.json', async (route) => {
    await waiting
    await route.continue()
  })
  await page.goto('./#/search')
  await searchFor(page, 'worlds')
  await expect(summary(page)).toHaveText('Searching…')
  await searchFor(page, 'الصمد')
  await expect(summary(page)).toHaveText('1 ayah found.')
  const late = page.waitForResponse('**/surahs/050.json')
  deliver()
  await (await late).finished()
  await page.waitForTimeout(300)
  await expect(summary(page)).toHaveText('1 ayah found.')
  await expect(results(page)).toHaveCount(1)
})

test('can be tried again when the text or the font cannot be loaded', async ({ page }) => {
  await page.route('**/simple-clean.json', (route) => route.abort())
  await page.route('**/*.woff2*', (route) => route.abort())
  await page.goto(`./#/search?q=${encodeURIComponent('الصمد')}`)
  await expect(page.getByRole('alert')).toContainText('could not be loaded')
  await page.unroute('**/simple-clean.json')
  await page.getByRole('button', { name: 'Try again' }).click()
  // Without its font, the Qur'an text is not shown.
  await expect(page.getByRole('alert')).toContainText("The Qur'an font could not be loaded")
  await expect(page.locator('[data-result-arabic]')).toHaveCount(0)
  await page.unroute('**/*.woff2*')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(results(page)).toHaveCount(1)
})

for (const theme of ['light', 'dark']) {
  test(`search is accessible and fits narrow screens: ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme: value })), theme)
    await page.goto('./#/search?q=mercy%20lord')
    await expect(results(page)).toHaveCount(20)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    for (const width of [320, 351, 352, 360, 390, 447, 448, 600]) {
      await page.setViewportSize({ width, height: 640 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width)
      const { left, right } = await page.locator('.bar > .settings-button, .bar > button, .bar > div').last().evaluate((element) => {
        const { left, right } = element.getBoundingClientRect()
        return { left, right }
      })
      expect(left, `${width}`).toBeGreaterThan(0)
      expect(right, `${width}`).toBeLessThanOrEqual(width)
    }
  })
}
