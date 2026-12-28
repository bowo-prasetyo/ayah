import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const mark = (page: Page) => page.getByRole('button', { name: 'Mark as read' })
const next = (page: Page) => page.getByRole('heading', { level: 2 })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 2, 10, 12))
})

async function start(page: Page, unit = 'juz', first = 1, amount?: number) {
  await page.goto('./#/plan')
  await page.getByLabel('Of what').selectOption(unit)
  if (amount) await page.getByLabel('Every day').fill(String(amount))
  await page.getByLabel('Start at').fill(String(first))
  await page.getByRole('button', { name: 'Start this plan' }).click()
  await expect(next(page)).toBeVisible()
}

test('plans the whole Qur\'an in 30 days, one juz a day', async ({ page }) => {
  await page.goto('./#/')
  await page.getByRole('link', { name: 'Reading plan' }).click()
  await expect(page.getByText('30 days, beginning with Juz 1.')).toContainText('the last day is April 8, 2026')
  await page.getByRole('button', { name: 'Start this plan' }).click()
  await expect(next(page)).toHaveText('Next: Juz 1')
  await expect(page.getByText('Al-Faatiha 1:1 to Al-Baqara 2:141')).toBeVisible()
  await mark(page).click()
  await expect(next(page)).toHaveText('Next: Juz 2')
  await expect(page.getByText('Marked as read today: Juz 1.')).toBeVisible()
  await expect(page.getByText('1 of 30 portions read.')).toContainText('April 8, 2026')

  // Two days later, nothing is late: the last day has moved by the day without reading.
  await page.clock.setFixedTime(new Date(2026, 2, 12, 12))
  await page.reload()
  await expect(page.getByText('1 of 30 portions read.')).toContainText('April 9, 2026')
  await expect(page.getByText('Marked as read today')).toHaveCount(0)
  await page.getByText('What you have read').click()
  await expect(page.getByRole('listitem')).toHaveText('Juz 1, Mar 10, 2026')

  await page.goto('./#/')
  await page.getByRole('link', { name: 'Reading plan, 1 of 30 read Next: Juz 2' }).click()
  await page.getByRole('button', { name: 'Undo the last mark' }).click()
  await expect(next(page)).toHaveText('Next: Juz 1')
  await page.getByRole('button', { name: 'Delete this plan' }).click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await page.getByRole('button', { name: 'Delete this plan' }).click()
  await page.getByRole('button', { name: 'Delete the plan' }).click()
  await expect(page.getByRole('button', { name: 'Start this plan' })).toBeVisible()
})

test('continues inside a portion, also after reading elsewhere', async ({ page }) => {
  await start(page, 'juz', 2)
  await page.getByRole('link', { name: 'Read Juz 2' }).click()
  await expect(page).toHaveURL(/#\/2\/142$/)
  await page.goto('./#/2/200')
  await expect(page.locator('#ayah-200')).toBeFocused()
  const place = () => page.evaluate(() => JSON.parse(localStorage.getItem('ayah:plan')!).place)
  await expect.poll(place).toEqual({ surah: 2, ayah: 200 })
  await page.goto('./#/36/20')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ayah:position'))).toContain('36')
  expect(await place()).toEqual({ surah: 2, ayah: 200 })
  await page.goto('./#/plan')
  await page.getByRole('link', { name: 'Continue at Al-Baqara 2:200' }).click()
  await expect(page).toHaveURL(/#\/2\/200$/)

  await page.goto('./#/')
  await page.getByRole('button', { name: 'Display' }).click()
  await page.getByRole('button', { name: 'Reset and forget my places' }).click()
  await expect.poll(place).toBeNull()
})

test('marks a portion at its end in the text', async ({ page }) => {
  await start(page, 'surah', 112)
  await page.goto('./#/112')
  const step = page.locator('[data-plan-step]')
  await expect(step).toHaveCount(1)
  await expect(page.locator('#ayah-4 [data-plan-step]')).toContainText('End of Surah 112 in your reading plan.')
  await mark(page).click()
  await expect(step).toContainText('Surah 112 is marked as read.')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(mark(page)).toBeFocused()
  await mark(page).click()
  for (const surah of [113, 114]) {
    await page.goto(`./#/${surah}`)
    await expect(step).toContainText(`End of Surah ${surah}`)
    await mark(page).click()
    await expect(step).toContainText('is marked as read')
  }
  await page.goto('./#/plan')
  await expect(page.getByText('You have marked every portion of this plan as read.')).toBeVisible()
  await expect(mark(page)).toHaveCount(0)
})

test('does not count a portion twice in two tabs', async ({ page, context }) => {
  // This tab does not hear of the change in the other one.
  await page.addInitScript(() => window.addEventListener('storage', (event) => event.stopImmediatePropagation()))
  await start(page)
  const other = await context.newPage()
  await other.goto('./#/plan')
  await expect(next(other)).toHaveText('Next: Juz 1')
  await mark(other).click()
  await expect(next(other)).toHaveText('Next: Juz 2')
  await expect(next(page)).toHaveText('Next: Juz 1')
  await mark(page).click()
  await expect(next(page)).toHaveText('Next: Juz 2')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ayah:plan')!).days)).toHaveLength(1)
})

test('accepts only amounts that exist, and says when it cannot save', async ({ page }) => {
  await page.goto('./#/plan')
  await page.getByLabel('Of what').selectOption('page')
  await expect(page.getByLabel('Every day')).toHaveValue('20')
  await expect(page.getByText('31 days, beginning with Pages 1–20.')).toBeVisible()
  await page.getByLabel('Every day').fill('0')
  await expect(page.getByText('Choose numbers from 1 to 604.')).toBeVisible()
  await page.getByRole('button', { name: 'Start this plan' }).click()
  await expect(next(page)).toHaveCount(0)
  await page.getByLabel('Every day').fill('10')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await page.getByRole('button', { name: 'Start this plan' }).click()
  await expect(page.getByRole('alert')).toContainText('cannot be saved')
})

for (const theme of ['light', 'dark'] as const) {
  test(`reading plans are accessible and fit narrow screens: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: 320, height: 640 })
    const check = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    }
    await page.goto('./#/plan')
    await expect(page.getByRole('button', { name: 'Start this plan' })).toBeVisible()
    await check()
    await start(page, 'surah', 112)
    await mark(page).click()
    await page.getByRole('button', { name: 'Delete this plan' }).click()
    await check()
    await page.goto('./#/113')
    await expect(page.locator('[data-plan-step]')).toBeVisible()
    await check()
    await page.goto('./#/')
    await expect(page.locator('.surahs li')).toHaveCount(114)
    await check()
  })
}
