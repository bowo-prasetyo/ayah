import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const hidden = (page: Page) => page.locator('.word.hidden')
const hide = (page: Page, name: string) => page.getByRole('combobox', { name: 'Hide' }).selectOption(name)
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 2, 10, 12))
})

test('hides words, and shows them again one after the other', async ({ page }) => {
  await page.goto('./#/112')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(4)
  const original = await page.locator('[data-ayah-text]').allTextContents()
  await page.getByRole('link', { name: 'Memorize' }).click()
  await expect(page.getByRole('combobox', { name: 'Surah' })).toHaveValue('112')
  await expect(page.getByLabel('To ayah')).toHaveValue('4')
  await button(page, 'Start').click()
  await expect(page).toHaveURL(/#\/memorize\/112\/1\/4$/)
  // The text itself is never changed, whatever is hidden.
  const text = page.locator('[data-ayah-text]')
  await expect(text).toHaveText(original)
  await expect(hidden(page)).toHaveCount(0)

  const height = () => page.locator('.ayahs').evaluate((list) => list.getBoundingClientRect().height)
  const before = await height()
  await hide(page, 'All words')
  await expect(hidden(page)).toHaveCount(15)
  await expect(page.locator('.word:visible > span:visible')).toHaveCount(0)
  expect(await text.allTextContents()).toEqual(original)
  expect(await height()).toBe(before)

  await button(page, 'Next word').click()
  await expect(hidden(page)).toHaveCount(14)
  await expect(page.locator('.word').first()).not.toHaveClass(/hidden/)
  await expect(page.getByRole('status').first()).toHaveText('قُلْ')
  await button(page, 'Whole ayah').click()
  await expect(hidden(page)).toHaveCount(11)
  await button(page, 'Hide again').click()
  await expect(hidden(page)).toHaveCount(15)

  await hide(page, 'All but the first word of each ayah')
  await expect(hidden(page)).toHaveCount(11)
  await page.locator('.word').first().click()
  await expect(hidden(page)).toHaveCount(12)
  await page.locator('.word').first().click()
  await expect(hidden(page)).toHaveCount(11)
  for (let ayah = 0; ayah < 4; ayah++) await button(page, 'Whole ayah').click()
  await expect(hidden(page)).toHaveCount(0)
  await expect(button(page, 'Whole ayah')).toBeFocused()
})

test('scrolls along with the next word', async ({ page }) => {
  await page.goto('./#/memorize/2/255/260')
  await hide(page, 'All words')
  for (let ayah = 0; ayah < 5; ayah++) await button(page, 'Whole ayah').click()
  await button(page, 'Next word').click()
  const word = page.locator('.ayahs > li').last().locator('.word').first()
  await expect(word).not.toHaveClass(/hidden/)
  const inView = () => word.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect()
    return top >= document.querySelector('.site-header')!.getBoundingClientRect().bottom && bottom <= document.querySelector('.practice-bar')!.getBoundingClientRect().top
  })
  await expect.poll(inView).toBe(true)
})

test('does not change "Continue reading"', async ({ page }) => {
  await page.goto('./#/36/20')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ayah:position'))).toContain('20')
  await page.goto('./#/memorize/2/255/257')
  await expect(page.locator('.ayahs > li')).toHaveCount(3)
  await page.goto('./#/')
  await expect(page.getByRole('link', { name: /Continue reading/ })).toContainText('ayah 20')
})

test('keeps passages, and says when one is ready to be revised', async ({ page }) => {
  await page.goto('./#/memorize/67/1/5')
  await page.getByLabel('Revise again').selectOption('in 3 days')
  await button(page, 'Keep in my list').click()
  await expect(page.getByText('Not revised yet. Revise again from March 13, 2026.')).toBeVisible()
  await page.goto('./#/')
  await page.getByRole('link', { name: 'Memorize', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Later' })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveText(/67:1–5 from Mar 13, 2026/)

  await page.clock.setFixedTime(new Date(2026, 2, 14, 12))
  await page.goto('./#/')
  await page.reload()
  await page.getByRole('link', { name: 'Memorize, 1 to revise' }).click()
  await expect(page.getByRole('heading', { name: 'Ready to revise' })).toBeVisible()
  await page.getByRole('listitem').getByRole('link').click()
  await expect(page.getByLabel('Revise again')).toHaveValue('3')
  await page.getByLabel('Revise again').selectOption('in a week')
  await button(page, 'I revised it today').click()
  await expect(page.getByText('Last revised: March 14, 2026. Revise again from March 21, 2026.')).toBeVisible()
  await page.getByLabel('Revise again').selectOption('without a date')
  await button(page, 'Only change the date').click()
  await expect(page.getByText('Last revised: March 14, 2026. No date for the next time.')).toBeVisible()
  await button(page, 'Remove from my list').click()
  await expect(button(page, 'Keep in my list')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('ayah:memorize'))).toBeNull()
})

test('keeps what another tab saved', async ({ page, context }) => {
  await page.goto('./#/memorize/112/1/4')
  await expect(button(page, 'Keep in my list')).toBeVisible()
  const other = await context.newPage()
  await other.goto('./#/memorize/113/1/5')
  await button(other, 'Keep in my list').click()
  await expect(button(other, 'I revised it today')).toBeVisible()
  await button(page, 'Keep in my list').click()
  await page.goto('./#/memorize')
  await expect(page.getByRole('listitem')).toHaveCount(2)
})

test('explains a passage that does not exist, and storage that is full', async ({ page }) => {
  for (const address of ['112/1/5', '112/3/2', '115/1/1', '1/0/1']) {
    await page.goto(`./#/memorize/${address}`)
    await expect(page.getByText('This passage does not exist.')).toBeVisible()
  }
  await page.goto('./#/memorize/112/1/4')
  await expect(button(page, 'Keep in my list')).toBeVisible()
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await button(page, 'Keep in my list').click()
  await expect(page.getByRole('alert')).toContainText('could not be saved')
})

for (const theme of ['light', 'dark'] as const) {
  test(`memorizing is accessible and fits narrow screens: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: 320, height: 640 })
    const check = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    }
    await page.goto('./#/memorize/2/282/286')
    await hide(page, 'Every second word')
    await expect(hidden(page).first()).toBeVisible()
    await button(page, 'Keep in my list').click()
    await expect(button(page, 'Remove from my list')).toBeVisible()
    await check()
    await page.goto('./#/memorize')
    await expect(page.getByRole('listitem')).toHaveCount(1)
    await check()
    await page.goto('./#/2/282')
    await expect(page.locator('#ayah-282')).toBeFocused()
    await expect(page.getByRole('link', { name: 'Memorize' })).toHaveAttribute('href', /surah=2&ayah=282/)
    await check()
  })
}
