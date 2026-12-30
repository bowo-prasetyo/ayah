import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const open = (page: Page, reference: string) => page.getByRole('button', { name: `Collections of ayah ${reference}`, exact: true }).click()
const form = (page: Page, reference: string) => page.getByRole('form', { name: `Collections of ${reference}` })
const list = (page: Page) => page.getByRole('navigation', { name: 'Collections' })
const entries = (page: Page) => page.locator('.notebook > li')
const openNotebook = (page: Page) => page.getByRole('link', { name: 'Notes', exact: true }).click()

async function collect(page: Page, reference: string, name: string) {
  await open(page, reference)
  await page.getByLabel('New collection').fill(name)
  await page.getByLabel('New collection').press('Enter')
  await expect(form(page, reference).getByRole('checkbox', { name, exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Done' }).click()
}

test('puts ayahs into collections, and shows one collection', async ({ page }) => {
  await page.goto('./#/112')
  await open(page, '112:1')
  await expect(page.getByLabel('New collection')).toBeFocused()
  await page.getByLabel('New collection').fill('  Oneness of   God ')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByLabel('New collection').fill('إخلاص')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(form(page, '112:1').getByRole('checkbox')).toHaveCount(2)
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('button', { name: 'Collections of ayah 112:1' })).toBeFocused()
  await expect(page.locator('#ayah-1 [data-collections] a')).toHaveText(['Oneness of God', 'إخلاص'])

  // The same name with other capital letters is the same collection.
  await open(page, '112:2')
  await page.getByLabel('New collection').fill('oneness of god')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(form(page, '112:2').getByRole('checkbox', { name: 'Oneness of God' })).toBeChecked()
  await expect(form(page, '112:2').getByRole('checkbox')).toHaveCount(2)
  await page.reload()

  await openNotebook(page)
  await expect(entries(page)).toHaveCount(2)
  await expect(list(page).getByRole('link')).toHaveText(['All', 'Oneness of God (2)', 'إخلاص (1)'])
  await list(page).getByRole('link', { name: 'إخلاص' }).click()
  await expect(entries(page)).toHaveCount(1)
  await expect(list(page).locator('[aria-current]')).toHaveText('إخلاص (1)')
  await page.reload()
  await expect(entries(page)).toHaveCount(1)
  await list(page).getByRole('link', { name: 'All' }).click()
  await expect(entries(page)).toHaveCount(2)
})

test('undoes a mistake while the form is open', async ({ page }) => {
  await page.goto('./#/112')
  await collect(page, '112:1', 'Prayer')
  await open(page, '112:1')
  const box = form(page, '112:1').getByRole('checkbox', { name: 'Prayer' })
  await expect(box).toBeFocused()
  await box.uncheck()
  await box.check()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.locator('#ayah-1 [data-collections] a')).toHaveText('Prayer')
})

test('shows the last choice while an earlier one is still being saved', async ({ page }) => {
  await page.goto('./#/112')
  await collect(page, '112:1', 'Prayer')
  await open(page, '112:1')
  const box = form(page, '112:1').getByRole('checkbox', { name: 'Prayer' })
  // Two clicks before the first is saved. Afterwards, Ayah must not set the box to anything but the last choice.
  const shown = await box.evaluate(async (element: HTMLInputElement) => {
    const { get, set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')!
    const values: boolean[] = []
    element.click()
    element.click()
    values.push(element.checked)
    Object.defineProperty(element, 'checked', {
      configurable: true,
      get,
      set(value: boolean) {
        values.push(value)
        set!.call(this, value)
      },
    })
    await new Promise((resolve) => setTimeout(resolve, 1000))
    return values
  })
  expect(new Set(shown)).toEqual(new Set([true]))
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.locator('#ayah-1 [data-collections] a')).toHaveText('Prayer')
  await page.reload()
  await expect(page.locator('#ayah-1 [data-collections] a')).toHaveText('Prayer')
})

test('renames and deletes a collection, and keeps the bookmarks', async ({ page }) => {
  await page.goto('./#/112')
  await page.getByRole('button', { name: 'Bookmark ayah 112:1', exact: true }).click()
  await collect(page, '112:1', 'Prayer')
  await collect(page, '112:2', 'Prayer')
  await collect(page, '112:2', 'Other')
  await openNotebook(page)
  await list(page).getByRole('link', { name: 'Prayer' }).click()
  await page.getByRole('button', { name: 'Rename' }).click()
  await page.getByLabel('New name').fill('other')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toContainText('already a collection with the name “Other”')
  await page.getByLabel('New name').fill('Dua & more')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Dua & more' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Rename' })).toBeFocused()
  await expect(entries(page)).toHaveCount(2)
  await page.reload()
  await expect(entries(page)).toHaveCount(2)

  await page.getByRole('button', { name: 'Delete collection' }).click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(entries(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Delete collection' }).click()
  await page.getByRole('alert').getByRole('button', { name: 'Delete collection' }).click()
  await expect(list(page).getByRole('link')).toHaveText(['All', 'Other (1)'])
  await expect(page.getByText('1 bookmark, 0 notes')).toBeVisible()
  await expect(entries(page)).toHaveCount(2)
})

test('says when a collection in the address does not exist', async ({ page }) => {
  await page.goto('./#/112')
  await collect(page, '112:1', 'Prayer')
  await page.goto('./#/notebook?in=Nothing')
  await expect(page.getByText('There is no collection with the name “Nothing”.')).toBeVisible()
  await expect(entries(page)).toHaveCount(0)
})

test('keeps collections in an export, and adds those of a file', async ({ page, browser, baseURL }) => {
  await page.goto('./#/112')
  await collect(page, '112:1', 'Prayer')
  await openNotebook(page)
  await expect(page.getByText('Not in an exported file yet: 1 ayah.')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export to a file' }).click()
  const buffer = await readFile(await (await download).path())
  await page.getByRole('button', { name: 'Yes, I have it' }).click()
  await expect(page.getByText('not in an exported file')).toHaveCount(0)

  const other = await browser.newContext({ baseURL })
  const fresh = await other.newPage()
  await fresh.goto('./#/112')
  await collect(fresh, '112:3', 'PRAYER')
  await openNotebook(fresh)
  await fresh.locator('input[type=file]').setInputFiles({ name: 'notebook.json', mimeType: 'application/json', buffer })
  await expect(fresh.getByText('The file also has 1 collection. 1 ayah will be added to a collection.')).toBeVisible()
  await fresh.getByRole('button', { name: 'Add to my notebook' }).click()
  await expect(list(fresh).getByRole('link')).toHaveText(['All', 'PRAYER (2)'])
  await other.close()
})

test('keeps a notebook that was saved before there were collections', async ({ page }) => {
  await page.goto('./#/112')
  await page.getByRole('button', { name: 'Bookmark ayah 112:1', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Bookmark ayah 112:1', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('ayah-notebook')
        request.onsuccess = () => {
          const transaction = request.result.transaction('entries', 'readwrite')
          const time = '2026-01-02T03:04:05.678Z'
          transaction.objectStore('entries').put({ surah: 112, ayah: 2, bookmarkedAt: time, note: 'old', noteUpdatedAt: time })
          transaction.oncomplete = () => resolve()
          transaction.onabort = () => reject(transaction.error)
        }
      }),
  )
  await page.reload()
  await expect(page.locator('#ayah-2 .note-text')).toHaveText('old')
  await collect(page, '112:2', 'Prayer')
  await page.reload()
  await expect(page.locator('#ayah-2 [data-collections] a')).toHaveText('Prayer')
  await expect(page.locator('#ayah-2 .note-text')).toHaveText('old')
})

test('does not show a collection that could not be saved', async ({ page }) => {
  await page.goto('./#/112')
  await collect(page, '112:1', 'Prayer')
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await open(page, '112:2')
  const box = form(page, '112:2').getByRole('checkbox', { name: 'Prayer' })
  await box.click()
  await expect(page.getByRole('alert')).toContainText('could not be saved')
  await expect(box).not.toBeChecked()
  await page.getByLabel('New collection').fill('Another')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByLabel('New collection')).toHaveValue('Another')
  await expect(form(page, '112:2').getByRole('checkbox')).toHaveCount(1)
})

for (const theme of ['light', 'dark'] as const) {
  test(`collections are accessible and fit narrow screens: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: 320, height: 640 })
    const check = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    }
    await page.goto('./#/112')
    await collect(page, '112:1', 'long'.repeat(15))
    await collect(page, '112:2', 'Prayer')
    await open(page, '112:3')
    await check()
    await openNotebook(page)
    await expect(list(page)).toBeVisible()
    await check()
    await list(page).getByRole('link', { name: 'long' }).click()
    await page.getByRole('button', { name: 'Rename' }).click()
    await check()
  })
}
