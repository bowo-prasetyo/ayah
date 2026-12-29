import { AxeBuilder } from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { original } from './original.ts'

/** The transcription of the book, by surah, read without the generator or the app's own code. */
const printed = new Map<number, string[]>()
const source = '../../public/data/translations/en/pickthall-1930/source/pickthall-1930.txt'
for (const line of readFileSync(join(import.meta.dirname, source), 'utf8').trim().split('\n')) {
  const [surah, , text] = line.split('|')
  printed.set(Number(surah), [...(printed.get(Number(surah)) ?? []), text!])
}

const [ENGLISH, INDONESIAN, JAPANESE] = ['English: Pickthall, 1930', 'Indonesia: Kemenag, QuranEnc.com', 'Japanese: Saeed Sato, QuranEnc.com'] as const
const ALL = [ENGLISH, INDONESIAN, JAPANESE]
const texts = (page: Page) => page.locator('[data-translation-text]')
const FILES = '**/data/translations/**/surahs/*.json'
/** Chooses exactly these translations. */
const choose = async (page: Page, ...names: string[]) => {
  await page.getByRole('button', { name: 'Display' }).click()
  const group = page.getByRole('group', { name: 'Translations' })
  await expect(group.getByRole('checkbox')).toHaveCount(ALL.length)
  for (const name of ALL) await group.getByLabel(name).setChecked(names.includes(name))
  await page.keyboard.press('Escape')
}
const chosen = (page: Page) =>
  page.addInitScript(() => localStorage.setItem('ayah:preferences', JSON.stringify({ translations: ['pickthall-1930'] })))
/** The distance between the top of an ayah and the header, as a part of the height of the ayah. */
const partRead = (page: Page, ayah: number) =>
  page.locator(`#ayah-${ayah}`).evaluate((element) => {
    const { top, height } = element.getBoundingClientRect()
    return (document.querySelector('.site-header')!.getBoundingClientRect().bottom - top) / height
  })

test('shows no translation, and loads none, until the reader chooses one', async ({ page }) => {
  const requested: string[] = []
  page.on('request', (request) => requested.push(request.url()))
  await page.goto('./#/112')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(4)
  await expect(texts(page)).toHaveCount(0)
  expect(requested.filter((url) => url.includes('/translations/'))).toEqual([])

  await choose(page, ENGLISH)
  await expect(texts(page)).toHaveText(printed.get(112)!)
  await expect(page.getByText('interpretation of the meaning by Marmaduke Pickthall (1930)')).toBeVisible()
  // The Arabic text stays exactly as it was, and in its own direction.
  const arabic = original.get(112)!.map((text, index) => (index === 0 ? text.split(' ').slice(4).join(' ') : text))
  expect(await page.locator('[data-ayah-text]').allTextContents()).toEqual(arabic)
  expect(await texts(page).first().evaluate((element) => getComputedStyle(element).direction)).toBe('ltr')

  await page.reload()
  await expect(texts(page)).toHaveCount(4)
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(texts(page)).toHaveText(printed.get(113)!)

  await choose(page)
  await expect(texts(page)).toHaveCount(0)
  await expect(page.locator('[data-ayah-text]')).toHaveCount(5)
  await page.reload()
  await expect(page.locator('[data-ayah-text]')).toHaveCount(5)
  await expect(texts(page)).toHaveCount(0)
})

test('says where the book numbers its verses differently', async ({ page }) => {
  await chosen(page)
  await page.goto('./#/36/35')
  await expect(page.locator('#ayah-35 [data-translation-text]')).toHaveText(/^that they may eat of the fruit thereof/)
  await expect(page.getByText('so ayah 35 begins inside a sentence')).toBeAttached()
  await page.goto('./#/2')
  await expect(texts(page)).toHaveCount(286)
  await expect(page.getByText('printed book numbers')).toHaveCount(0)
})

test('keeps the text that is being read in place when a translation is shown or hidden', async ({ page }) => {
  await page.goto('./#/2/20')
  await expect(page.locator('#ayah-20')).toBeFocused()
  await page.locator('#ayah-100').evaluate((ayah) => {
    ayah.scrollIntoView()
    window.scrollBy(0, ayah.clientHeight / 4)
  })
  await page.waitForTimeout(300) // longer than the delay before a position is saved
  const before = await partRead(page, 100)
  expect(before).toBeCloseTo(0.25, 1)
  for (const [names, count] of [[[ENGLISH], 286], [ALL, 858], [[JAPANESE], 286], [[], 0]] as const) {
    await choose(page, ...names)
    await expect(texts(page)).toHaveCount(count)
    await page.waitForTimeout(300)
    expect(await partRead(page, 100), names.join()).toBeCloseTo(before, 1)
  }
  expect(await page.evaluate(() => localStorage.getItem('ayah:position'))).toBe('{"surah":2,"ayah":100}')
})

test('shows the Arabic text at once, and the opened ayah stays in place when the translation arrives', async ({ page }) => {
  await chosen(page)
  let deliver = () => {}
  const waiting = new Promise<void>((resolve) => (deliver = resolve))
  await page.route(FILES, async (route) => {
    await waiting
    await route.continue()
  })
  await page.goto('./#/2/255')
  await expect(page.locator('#ayah-255')).toBeFocused()
  const before = await partRead(page, 255)
  await expect(texts(page)).toHaveCount(0)
  deliver()
  await expect(texts(page)).toHaveCount(286)
  await page.waitForTimeout(300)
  expect(await partRead(page, 255)).toBeCloseTo(before, 1)
})

test('keeps the Arabic text when the translation cannot be loaded, and can try again', async ({ page }) => {
  await chosen(page)
  await page.route(FILES, (route) => route.abort())
  await page.goto('./#/114')
  await expect(page.getByRole('alert')).toContainText('The English translation could not be loaded')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(6)
  await page.unroute(FILES)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(texts(page)).toHaveText(printed.get(114)!)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('never shows the translation of another surah when an earlier one arrives late', async ({ page }) => {
  await chosen(page)
  let deliver = () => {}
  const waiting = new Promise<void>((resolve) => (deliver = resolve))
  await page.route('**/data/translations/**/surahs/113.json', async (route) => {
    await waiting
    await route.continue()
  })
  await page.goto('./#/113')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(5)
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(texts(page)).toHaveText(printed.get(114)!)
  const late = page.waitForResponse('**/data/translations/**/surahs/113.json')
  deliver()
  await (await late).finished()
  await page.waitForTimeout(200)
  await expect(texts(page)).toHaveText(printed.get(114)!)
})

for (const theme of ['light', 'dark']) {
  test(`the translation is accessible and fits a narrow screen: ${theme}`, async ({ page }) => {
    await page.addInitScript(
      (value) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme: value, translations: ['pickthall-1930'] })),
      theme,
    )
    await page.setViewportSize({ width: 320, height: 480 })
    await page.goto('./#/36/3')
    await expect(texts(page)).toHaveCount(83)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
}

test.describe('in Indonesian', () => {
  const indonesian = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../public/data/translations/id/quranenc-indonesian-affairs/translation.json'), 'utf8'),
  ) as { surahs: { ayahs: string[]; notes: { ayah: number; text: string }[] }[] }
  const chosenIndonesian = (page: Page) =>
    page.addInitScript(() => localStorage.setItem('ayah:preferences', JSON.stringify({ translations: ['quranenc-indonesian-affairs'] })))

  test('shows the translation with its footnotes', async ({ page }) => {
    await page.goto('./#/1')
    await choose(page, INDONESIAN)
    await expect(texts(page)).toHaveCount(7)
    await expect(texts(page).nth(0)).toHaveText(indonesian.surahs[0]!.ayahs[0]!)
    await expect(texts(page).nth(3)).toHaveText('Pemilik hari pembalasan.[1]')
    await expect(texts(page).nth(3)).toHaveAttribute('lang', 'id')
    await expect(page.locator('#ayah-4').getByRole('list', { name: 'Footnotes' })).toHaveText(`[1] ${indonesian.surahs[0]!.notes[0]!.text}`)
    await expect(page.getByRole('list', { name: 'Footnotes' })).toHaveCount(3)
    await expect(page.getByText('The Indonesian is an interpretation of the meaning by the Ministry of Religious Affairs of Indonesia, published by QuranEnc.com (version 1.0.1)')).toBeVisible()

    await page.getByRole('link', { name: 'Words of ayah 1:4' }).click()
    await expect(texts(page)).toHaveText('Pemilik hari pembalasan.[1]')
    await expect(page.getByRole('list', { name: 'Footnotes' })).toHaveCount(1)

    // From one translation to the other.
    await page.goto('./#/112')
    await expect(texts(page)).toHaveText(indonesian.surahs[111]!.ayahs)
    await choose(page, ENGLISH)
    await expect(texts(page)).toHaveText(printed.get(112)!)
  })

  test('is searched when it is chosen', async ({ page }) => {
    await chosenIndonesian(page)
    await page.goto('./#/search')
    await page.getByLabel('Words in Arabic or Indonesian').fill('tempat meminta segala sesuatu')
    await page.keyboard.press('Enter')
    const results = page.locator('.results > li')
    await expect(results).toHaveCount(1)
    await expect(results.locator('[data-translation-text]')).toHaveText('Allah tempat meminta segala sesuatu.')
    await expect(results.locator('mark')).toHaveText(['tempat', 'meminta', 'segala', 'sesuatu'])
    await expect(page.getByText('Found in the Indonesian translation by the Ministry')).toBeVisible()

    // The results follow the choice.
    await choose(page, ENGLISH)
    await expect(page.getByText('No ayah found.')).toBeVisible()
    await page.goto(`./#/search?q=${encodeURIComponent('الصمد')}`)
    await expect(page.locator('[data-translation-text]')).toHaveText('Allah, the eternally Besought of all!')
    await choose(page, INDONESIAN)
    await expect(page.locator('[data-translation-text]')).toHaveText('Allah tempat meminta segala sesuatu.')
    await expect(page.locator('[data-translation-text]')).toHaveAttribute('lang', 'id')
  })

  for (const theme of ['light', 'dark']) {
    test(`is accessible and fits narrow screens: ${theme}`, async ({ page }) => {
      await page.addInitScript(
        (value) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme: value, translations: ['quranenc-indonesian-affairs'] })),
        theme,
      )
      await page.setViewportSize({ width: 320, height: 640 })
      await page.goto('./#/1')
      await expect(page.getByRole('list', { name: 'Footnotes' })).toHaveCount(3)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    })
  }
})

test('in Japanese: shows the translation, its footnotes and its glossary remark, and is searched', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/1')
  await choose(page, JAPANESE)
  await expect(texts(page)).toHaveCount(7)
  await expect(texts(page).nth(0)).toHaveText('慈悲あまねく*慈愛深き*アッラー*の御名において。')
  await expect(texts(page).nth(4)).toHaveText('私たちはあなただけを崇拝*し、あなただけにお力添えを乞います[1]。')
  await expect(texts(page).nth(0)).toHaveAttribute('lang', 'ja')
  await expect(page.locator('#ayah-7').getByRole('listitem')).toHaveCount(3)
  await expect(page.getByText('by Saeed Sato, published by QuranEnc.com (version 1.0.13)')).toBeVisible()
  await expect(page.getByText('refer to a glossary, which QuranEnc.com does not include')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

  await page.goto('./#/search')
  await page.getByLabel('Words in Arabic or Japanese').fill('アッラーの御名において')
  await page.keyboard.press('Enter')
  const first = page.locator('.results > li').first()
  await expect(first.locator('[data-translation-text]')).toHaveText('慈悲あまねく*慈愛深き*アッラー*の御名において。')
  await expect(first.locator('mark')).toHaveText('アッラー*の御名において')
  await page.getByLabel('Words in Arabic or Japanese').fill('ぬぬぬ')
  await page.keyboard.press('Enter')
  await expect(page.getByText('does not find the same word in kanji')).toBeVisible()
})

test.describe('several translations', () => {
  const chosenAll = (page: Page) =>
    page.addInitScript(() =>
      localStorage.setItem(
        'ayah:preferences',
        JSON.stringify({ translations: ['pickthall-1930', 'quranenc-indonesian-affairs', 'quranenc-saeed-sato'] }),
      ),
    )
  const names = (page: Page, ayah: number) => page.locator(`#ayah-${ayah} .translation-name`)

  test('are shown together, each with its name, and side by side where there is room', async ({ page }) => {
    await page.goto('./#/1')
    // The order does not depend on what was chosen first.
    await choose(page, JAPANESE)
    await expect(names(page, 1)).toHaveCount(0)
    await choose(page, ...ALL)
    await expect(texts(page)).toHaveCount(21)
    await expect(names(page, 1)).toHaveText(['English', 'Indonesian', 'Japanese'])
    const first = page.locator('#ayah-1 [data-translation-text]')
    await expect(first).toContainText(['In the name of Allah', 'Dengan nama Allah', 'アッラー*の御名において'])
    expect(await first.evaluateAll((all) => all.map((element) => (element as HTMLElement).lang))).toEqual(['en', 'id', 'ja'])
    await expect(page.getByText('not replacements for the Arabic: English by Marmaduke Pickthall (1930); Indonesian by the Ministry')).toBeVisible()

    await expect(page.getByText('English: The printed book numbers the verses')).toBeVisible()

    const tops = () => first.evaluateAll((all) => new Set(all.map((element) => Math.round(element.getBoundingClientRect().top))).size)
    await page.setViewportSize({ width: 1000, height: 700 })
    expect(await tops()).toBe(1)
    await page.setViewportSize({ width: 360, height: 700 })
    expect(await tops()).toBe(3)

    await page.reload()
    await expect(texts(page)).toHaveCount(21)
    await page.getByRole('link', { name: 'Words of ayah 1:4' }).click()
    await expect(texts(page)).toHaveCount(3)
    await expect(page.getByText('The translations are interpretations of the meaning of the whole ayah')).toBeVisible()
  })

  test('are kept from the version with one translation', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ayah:preferences', JSON.stringify({ translation: 'pickthall-1930' })))
    await page.goto('./#/112')
    await expect(texts(page)).toHaveText(printed.get(112)!)
  })

  test('are all searched, and all shown with what was found', async ({ page }) => {
    await chosenAll(page)
    await page.goto('./#/search')
    const input = page.getByLabel('Words in Arabic, English, Indonesian or Japanese')
    // Each of these is in one translation only.
    for (const words of ['"eternally besought of all"', '"tempat meminta segala sesuatu"', 'アッラーは、威光高きお方']) {
      await input.fill(words)
      await page.keyboard.press('Enter')
      await expect(page.locator('.results > li')).toHaveCount(1)
      await expect(page.locator('.results > li').getByRole('link')).toContainText('112:2')
      await expect(texts(page)).toHaveCount(3)
      await expect(page.locator('.results mark')).toHaveCount(1)
    }
    await expect(page.getByText('Found in at least one of these translations')).toBeVisible()
    // Not found any more, when its translation is not chosen.
    await choose(page, ENGLISH)
    await expect(page.getByText('No ayah found.')).toBeVisible()
  })

  test('are shown without the one that cannot be loaded', async ({ page }) => {
    await chosenAll(page)
    await page.route('**/data/translations/ja/**', (route) => route.abort())
    await page.goto('./#/114')
    await expect(texts(page)).toHaveCount(12)
    await expect(page.getByRole('alert')).toContainText('The Japanese translation could not be loaded')
    await page.unroute('**/data/translations/ja/**')
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(texts(page)).toHaveCount(18)
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  const alert = (page: Page) => page.getByRole('alert')
  const JA = '**/data/translations/ja/**'
  const root = `root/${encodeURIComponent('صمد')}`
  const samad = `search?q=${encodeURIComponent('الصمد')}`
  // Each page shows ayah 112:2 or 112:1 once.
  for (const [name, address] of [['the words of an ayah', 'words/112/1'], ['a root', root], ['an Arabic search', samad]] as const) {
    test(`that cannot be loaded are named, and the others shown: ${name}`, async ({ page }) => {
      await chosenAll(page)
      await page.route(JA, (route) => route.abort())
      await page.goto(`./#/${address}`)
      await expect(alert(page)).toContainText('The Japanese translation could not be loaded.')
      await expect(texts(page)).toHaveCount(2)
      await expect(page.locator('.translation-name')).toHaveText(['English', 'Indonesian'])
      // Only those that are shown are described.
      await expect(page.locator('main')).not.toContainText('Saeed Sato')
      await page.unroute(JA)
      await alert(page).getByRole('button', { name: 'Try again' }).click()
      await expect(texts(page)).toHaveCount(3)
      await expect(alert(page)).toHaveCount(0)
    })

    test(`the Arabic text stays when none can be loaded: ${name}`, async ({ page }) => {
      await chosenAll(page)
      await page.route('**/data/translations/**', (route) => route.abort())
      await page.goto(`./#/${address}`)
      await expect(alert(page)).toContainText('The English, Indonesian and Japanese translations could not be loaded.')
      await expect(page.locator('main p.quran')).toHaveCount(1)
      await expect(texts(page)).toHaveCount(0)
    })
  }

  test('a search says which translation it could not search', async ({ page }) => {
    await chosenAll(page)
    // A damaged file, instead of a missing one.
    await page.route(JA, (route) => route.fulfill({ contentType: 'application/json', body: '{"surahs":[{"ay' }))
    await page.goto('./#/search?q="eternally besought of all"')
    const summary = page.locator('.search-summary')
    await expect(summary).toHaveText('1 ayah found. The Japanese translation was not searched.')
    await expect(alert(page)).toContainText('The Japanese translation could not be loaded.')
    await expect(texts(page)).toHaveCount(2)
    await expect(page.locator('.search-source')).not.toContainText('Japanese')

    // Nothing found is not the same as nothing there.
    await page.goto(`./#/search?q=${encodeURIComponent('威光高きお方')}`)
    await expect(summary).toHaveText('No ayah found. The Japanese translation was not searched.')
    await page.unroute(JA)
    await alert(page).getByRole('button', { name: 'Try again' }).click()
    await expect(summary).toHaveText('1 ayah found.')
    await expect(alert(page)).toHaveCount(0)
  })

  test('a search fails when none of the translations can be searched', async ({ page }) => {
    await chosenAll(page)
    await page.route('**/data/translations/**', (route) => route.abort())
    await page.goto('./#/search?q=allah')
    await expect(alert(page)).toContainText('The text could not be loaded.')
    await expect(page.locator('.search-summary')).toHaveText('')
  })

  for (const theme of ['light', 'dark']) {
    test(`are accessible and fit narrow screens: ${theme}`, async ({ page }) => {
      await chosenAll(page)
      await page.emulateMedia({ colorScheme: theme as 'light' | 'dark' })
      await page.setViewportSize({ width: 320, height: 640 })
      for (const address of ['1', 'words/1/4', 'root/رحم', 'search?q=allah']) {
        await page.goto(`./#/${address}`)
        await expect(texts(page).first()).toBeVisible()
        expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id), address).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), address).toBeLessThanOrEqual(0)
      }
    })
  }
})
