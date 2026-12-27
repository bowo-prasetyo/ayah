import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('ayah:history') ?? 'null'))
const places = (page: Page) => page.locator('.history li')

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 2, 10, 12) })
})

async function start(page: Page) {
  await page.goto('./#/')
  await page.getByRole('link', { name: 'Reading history' }).click()
  await page.getByRole('button', { name: 'Start a reading history' }).click()
  await expect(page.getByText('Nothing is recorded yet.')).toBeVisible()
}

async function read(page: Page, address: string, ayah: number, milliseconds: number) {
  await page.goto(`./#/${address}`)
  await expect(page.locator(`#ayah-${ayah}`)).toBeAttached()
  // The visit begins when the place is saved.
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ayah:position') ?? '{}').ayah)).toBe(ayah)
  await page.clock.runFor(milliseconds)
}

test('records nothing until the reader starts a history', async ({ page }) => {
  await read(page, '2/100', 100, 60_000)
  expect(await stored(page)).toBe(null)
  await page.goto('./#/history')
  await expect(page.getByText('It is off until you start it.')).toBeVisible()
  await expect(places(page)).toHaveCount(0)
})

test('lists the surahs of each day with the last place', async ({ page }) => {
  await start(page)
  await read(page, '2/100', 100, 11_000)
  await page.locator('#ayah-120').evaluate((ayah) => ayah.scrollIntoView())
  await expect.poll(async () => {
    await page.clock.runFor(300)
    return (await stored(page)).entries[0].ayah
  }).toBe(120)
  // Too short to count.
  await read(page, '36/5', 5, 9_000)
  await page.clock.setSystemTime(new Date(2026, 2, 11, 12))
  await read(page, '112/2', 2, 11_000)

  await page.goto('./#/history')
  await expect(page.locator('.history h2')).toHaveText(['Today', 'Yesterday'])
  await expect(places(page)).toHaveText([/Al-Ikhlaas, ayah 2\s+of 4/, /Al-Baqara, ayah 120\s+of 286/])
  await page.reload()
  await places(page).last().getByRole('link').click()
  await expect(page).toHaveURL(/#\/2\/120$/)
  await expect(page.locator('#ayah-120')).toBeFocused()
})

test('stops in every tab when the history is deleted', async ({ page, context }) => {
  await start(page)
  const other = await context.newPage()
  await other.clock.install({ time: new Date(2026, 2, 10, 12) })
  await read(other, '2/100', 100, 11_000)
  await expect(places(page)).toHaveCount(1)

  await page.getByRole('button', { name: 'Stop and delete the history' }).click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(places(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Stop and delete the history' }).click()
  await page.getByRole('button', { name: 'Delete the history' }).click()
  await expect(page.getByText('It is off until you start it.')).toBeVisible()
  await changeArrives(page, other)

  await other.locator('#ayah-120').evaluate((ayah) => ayah.scrollIntoView())
  await expect.poll(async () => {
    await other.clock.runFor(300)
    return other.evaluate(() => JSON.parse(localStorage.getItem('ayah:position')!).ayah)
  }).toBe(120)
  await other.clock.runFor(60_000)
  expect(await stored(page)).toBe(null)
})

/** WebKit takes a moment to show a change to another tab, and the clock of that tab runs faster here. */
async function changeArrives(page: Page, other: Page) {
  const raw = (view: Page) => view.evaluate(() => localStorage.getItem('ayah:history'))
  await expect.poll(async () => (await raw(other)) === (await raw(page))).toBe(true)
}

async function restart(page: Page, other: Page) {
  await page.getByRole('button', { name: 'Stop and delete the history' }).click()
  await page.getByRole('button', { name: 'Delete the history' }).click()
  await page.getByRole('button', { name: 'Start a reading history' }).click()
  await expect(page.getByText('Nothing is recorded yet.')).toBeVisible()
  await changeArrives(page, other)
}

const entries = async (page: Page) => ((await stored(page)) as { entries: unknown[] }).entries

for (const event of ['with', 'without']) {
  test.describe(`a new history, ${event} the storage event`, () => {
    // Browsers deliver the event later, so keeping an old visit out must not depend on it.
    const open = async (page: Page) => {
      const other = await page.context().newPage()
      await other.clock.install({ time: new Date(2026, 2, 10, 12) })
      if (event === 'without') {
        await other.addInitScript(() => window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true))
      }
      return other
    }

    test('does not contain a visit whose 10 seconds were still running', async ({ page }) => {
      await start(page)
      const other = await open(page)
      await read(other, '2/100', 100, 8_000)
      await restart(page, other)
      await other.clock.runFor(9_000)
      expect(await entries(page)).toEqual([])
      // The reader is still there, so the visit counts after 10 seconds in the new history.
      await other.clock.runFor(12_000)
      await expect.poll(() => entries(page)).toEqual([{ day: '2026-03-10', surah: 2, ayah: 100 }])
    })

    test('does not contain a visit that was already recorded in the old one', async ({ page }) => {
      await start(page)
      const other = await open(page)
      await read(other, '2/100', 100, 11_000)
      await expect.poll(() => entries(page)).toHaveLength(1)
      await restart(page, other)
      await other.locator('#ayah-120').evaluate((ayah) => ayah.scrollIntoView())
      await expect.poll(async () => {
        await other.clock.runFor(300)
        return other.evaluate(() => JSON.parse(localStorage.getItem('ayah:position')!).ayah)
      }).toBe(120)
      expect(await entries(page)).toEqual([])
      await other.clock.runFor(12_000)
      await expect.poll(() => entries(page)).toEqual([{ day: '2026-03-10', surah: 2, ayah: 120 }])
    })

    test('does not count the time before the first one was started', async ({ page }) => {
      const other = await open(page)
      await read(other, '2/100', 100, 8_000)
      await start(page)
      await changeArrives(page, other)
      await other.clock.runFor(9_000)
      expect(await entries(page)).toEqual([])
      await other.clock.runFor(12_000)
      await expect.poll(() => entries(page)).toHaveLength(1)
    })
  })
}

test('continues a history from the first version', async ({ page }) => {
  await page.goto('./#/')
  await page.evaluate(() => localStorage.setItem('ayah:history', '[{"day":"2026-03-09","surah":36,"ayah":12}]'))
  await read(page, '2/100', 100, 11_000)
  await page.goto('./#/history')
  await expect(places(page)).toHaveText([/Al-Baqara, ayah 100/, /Yaseen, ayah 12/])
})

test('is deleted together with the last place, but the notes stay', async ({ page }) => {
  await start(page)
  await read(page, '112/2', 2, 11_000)
  await page.getByRole('button', { name: 'Bookmark ayah 112:2', exact: true }).click()
  await expect(page.locator('.ayah-tools .bookmarked')).toHaveCount(1)
  await page.getByRole('button', { name: 'Display' }).click()
  await page.getByRole('button', { name: 'Reset and forget my places' }).click()
  await page.clock.runFor(60_000)
  expect(await stored(page)).toBe(null)
  await page.goto('./#/notebook')
  await expect(page.locator('.notebook > li')).toHaveCount(1)
})

test('says so when the history cannot be saved', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('blocked', 'QuotaExceededError')
    }
  })
  await page.goto('./#/history')
  await page.getByRole('button', { name: 'Start a reading history' }).click()
  await expect(page.getByRole('alert')).toContainText('cannot be saved')
  await expect(page.getByRole('button', { name: 'Start a reading history' })).toBeVisible()
})

for (const theme of ['light', 'dark']) {
  test(`the history is accessible and fits narrow screens: ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme: value })), theme)
    const check = async () => {
      // The clock stands still, and the checker needs it.
      await page.clock.resume()
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      for (const width of [320, 390, 600]) {
        await page.setViewportSize({ width, height: 640 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width)
      }
    }
    await page.goto('./#/history')
    await expect(page.getByRole('button', { name: 'Start a reading history' })).toBeVisible()
    await check()
    await start(page)
    await read(page, '2/255', 255, 11_000)
    await page.goto('./#/history')
    await expect(places(page)).toHaveCount(1)
    await page.getByRole('button', { name: 'Stop and delete the history' }).click()
    await check()
  })
}
