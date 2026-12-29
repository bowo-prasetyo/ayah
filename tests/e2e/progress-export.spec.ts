import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const ID = '3272beb7-10ff-4830-94de-98749307900f'
const plan = { id: ID, unit: 'juz', amount: 1, first: 1, days: ['2026-03-09'], place: { surah: 2, ayah: 150 } }
const passage = { surah: 112, from: 1, to: 4, revised: '2026-03-09', next: '2026-03-12', pause: 3 }
const option = (page: Page) => page.getByLabel('Also export my reading plan and what I memorize')
const saved = (page: Page) =>
  page.evaluate(() => ['ayah:plan', 'ayah:memorize'].map((key) => JSON.parse(localStorage.getItem(key) ?? 'null')))

/** Opens the notebook with a plan and passages that are already saved. */
async function open(page: Page, values: { plan?: object; passages?: object[] } = {}) {
  await page.goto('./#/about')
  await page.evaluate(({ plan, passages }) => {
    if (plan) localStorage.setItem('ayah:plan', JSON.stringify(plan))
    if (passages) localStorage.setItem('ayah:memorize', JSON.stringify(passages))
  }, values)
  await page.goto('./#/notebook')
  await page.reload()
  await page.getByRole('button', { name: 'Import a file' }).waitFor()
}

async function exportFile(page: Page) {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export to a file' }).click()
  return JSON.parse(await readFile(await (await download).path(), 'utf8'))
}

const choose = (page: Page, file: object) =>
  page.locator('input[type=file]').setInputFiles({ name: 'n.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
const add = (page: Page) => page.getByRole('button', { name: 'Add to my notebook' }).click()

test('moves the reading plan and the passages to another browser', async ({ page, browser, baseURL }) => {
  await open(page, { plan, passages: [passage] })
  // Also without a single bookmark or note.
  await expect(page.getByText('Not in an exported file yet: your reading plan and 1 passage to memorize.')).toBeVisible()
  await expect(option(page)).toBeChecked()
  const file = await exportFile(page)
  expect([file.plan, file.passages]).toEqual([plan, [passage]])
  await page.getByRole('button', { name: 'Yes, I have it' }).click()
  await expect(page.getByText('Not in an exported file')).toHaveCount(0)

  const other = await browser.newContext({ baseURL })
  const fresh = await other.newPage()
  await open(fresh)
  await expect(option(fresh)).toHaveCount(0)
  await choose(fresh, file)
  const form = fresh.getByRole('form', { name: 'Import' })
  await expect(form).toContainText('It has 1 passage to memorize: 1 new, 0 revised later than here.')
  await expect(form).toContainText('It has a reading plan with 1 of 30 portions read, which will be used here.')
  expect(await saved(fresh)).toEqual([null, null])
  await add(fresh)
  await expect(fresh.getByText('Imported a file with 0 bookmarks, 0 notes, a reading plan, 1 passage and 0 journal entries.')).toBeVisible()
  expect(await saved(fresh)).toEqual([plan, [passage]])
  await expect(fresh.getByText('Not in an exported file')).toHaveCount(0)
  await fresh.goto('./#/plan')
  await expect(fresh.getByText('1 of 30 portions read.')).toBeVisible()
  await fresh.goto('./#/memorize')
  await expect(fresh.getByRole('link', { name: /112:1/ })).toBeVisible()
  await other.close()
})

test('leaves them out of a file if the reader wants', async ({ page }) => {
  await open(page, { plan, passages: [passage] })
  await option(page).uncheck()
  // Nothing else is saved, so there is nothing to export.
  await expect(page.getByRole('button', { name: 'Export to a file' })).toHaveCount(0)
  await page.goto('./#/112')
  await page.getByRole('button', { name: 'Bookmark ayah 112:1', exact: true }).click()
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await option(page).uncheck()
  const file = await exportFile(page)
  expect([file.entries.length, file.plan, file.passages]).toEqual([1, null, []])
  await page.getByRole('button', { name: 'Yes, I have it' }).click()
  await expect(page.getByText('Not in an exported file yet: your reading plan and 1 passage to memorize.')).toBeVisible()

  // Importing such a file removes nothing.
  await choose(page, file)
  await add(page)
  await expect(page.getByText('Imported a file')).toBeVisible()
  expect(await saved(page)).toEqual([plan, [passage]])
})

test('asks which reading plan to keep', async ({ page }) => {
  await open(page, { plan })
  const file = await exportFile(page)
  file.plan = { ...plan, id: ID.replace('3', '4'), unit: 'page', amount: 20, days: [], place: null }
  await choose(page, file)
  await expect(page.getByLabel('Keep the plan on this device')).toBeChecked()
  await add(page)
  await expect(page.getByText('Imported a file')).toBeVisible()
  expect((await saved(page))[0]).toEqual(plan)
  await choose(page, file)
  await page.getByLabel('Replace it with the plan in the file').check()
  await add(page)
  await expect(page.getByRole('form', { name: 'Import' })).toHaveCount(0)
  expect((await saved(page))[0]).toEqual(file.plan)
})

for (const failing of ['the notes', 'the passages']) {
  test(`changes neither if ${failing} cannot be saved`, async ({ page }) => {
    await page.addInitScript((failing) => {
      if (failing === 'the notes') {
        IDBObjectStore.prototype.put = () => {
          throw new DOMException('full', 'QuotaExceededError')
        }
        return
      }
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'ayah:memorize' && value.includes('113')) throw new DOMException('full', 'QuotaExceededError')
        setItem.call(this, key, value)
      }
    }, failing)
    await open(page, { plan, passages: [passage] })
    const file = await exportFile(page)
    const T = '2026-01-02T03:04:05.678Z'
    file.entries = [{ surah: 1, ayah: 1, bookmarkedAt: T, note: '', noteUpdatedAt: null, collections: [], collectionsUpdatedAt: null }]
    file.plan.days.push('2026-03-10')
    file.passages.push({ ...passage, surah: 113 })
    await choose(page, file)
    await add(page)
    await expect(page.getByRole('alert')).toContainText('could not be saved')
    expect(await saved(page)).toEqual([plan, [passage]])
    await page.reload()
    await expect(page.getByText('There are no bookmarks or notes yet.')).toBeVisible()
  })
}

for (const theme of ['Light', 'Dark']) {
  test(`the choices are accessible and fit narrow screens: ${theme}`, async ({ page }) => {
    await page.addInitScript((theme) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme: theme.toLowerCase() })), theme)
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page, { plan, passages: [passage] })
    const file = await exportFile(page)
    file.plan.id = ID.replace('3', '4')
    await choose(page, file)
    await expect(page.getByText('You already have another reading plan.')).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id }) => id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
}
