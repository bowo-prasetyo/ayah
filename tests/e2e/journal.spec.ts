import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const entries = (page: Page) => page.locator('[data-entry]')
const text = (page: Page) => page.getByLabel('My entry')
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true }).click()

async function write(page: Page, content: string, day?: string) {
  await page.getByRole('button', { name: 'New entry' }).click()
  if (day) await page.getByLabel('Day', { exact: true }).fill(day)
  await text(page).fill(content)
  await save(page)
  await expect(page.getByText('The entry was saved.')).toBeVisible()
}

async function exportFile(page: Page) {
  await page.goto('./#/notebook')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export to a file' }).click()
  return readFile(await (await download).path(), 'utf8')
}

test('keeps a journal by day, and links the ayahs in it', async ({ page }) => {
  await page.clock.setFixedTime('2026-03-02T12:00:00')
  await page.goto('./#/')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await page.getByRole('link', { name: 'Journal', exact: true }).click()
  await page.getByRole('button', { name: 'New entry' }).click()
  await expect(text(page)).toBeFocused()
  await expect(page.getByLabel('Day', { exact: true })).toHaveValue('2026-03-02')
  await text(page).fill('Read 2:255 <b>today</b>\nآية')
  await save(page)
  await expect(entries(page).locator('.note-text')).toHaveText('Read 2:255 <b>today</b>\nآية')
  await write(page, 'Earlier', '2026-02-28')
  await page.reload()
  await expect(page.locator('.journal-day h2')).toHaveText(['Monday, March 2, 2026', 'Saturday, February 28, 2026'])
  await entries(page).getByRole('link', { name: '2:255' }).click()
  await expect(page).toHaveURL(/#\/2\/255$/)
  await page.goBack()

  await page.getByRole('button', { name: 'Edit entry of Saturday, February 28, 2026' }).click()
  await page.getByLabel('Day', { exact: true }).fill('2026-03-03')
  await save(page)
  await expect(page.locator('.journal-day h2').first()).toHaveText('Tuesday, March 3, 2026')
  await expect(page.getByRole('button', { name: 'Edit entry of Tuesday, March 3, 2026' })).toBeFocused()

  await page.getByRole('button', { name: 'Edit entry of Tuesday, March 3, 2026' }).click()
  await page.getByRole('button', { name: 'Delete entry' }).click()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await page.getByRole('button', { name: 'Delete entry' }).click()
  await page.getByRole('button', { name: 'Delete it' }).click()
  await expect(entries(page)).toHaveCount(1)
  await page.reload()
  await expect(entries(page)).toHaveCount(1)
})

test('does not save an empty entry, or lose one that is being written', async ({ page }) => {
  await page.goto('./#/journal')
  await page.getByRole('button', { name: 'New entry' }).click()
  await text(page).fill('  ')
  await save(page)
  await expect(page.getByRole('alert')).toContainText('Write something first.')
  await text(page).fill('not saved')
  await page.goto('./#/notebook')
  await page.getByRole('link', { name: 'My journal' }).click()
  await expect(text(page)).toHaveValue('not saved')
  page.on('dialog', (dialog) => dialog.accept())
  await page.reload()
  await expect(text(page)).toHaveValue('not saved')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: 'New entry' })).toBeFocused()
  await expect(entries(page)).toHaveCount(0)
})

test('does not overwrite or bring back an entry unseen when another tab changed it', async ({ page, context }) => {
  await page.goto('./#/journal')
  await write(page, 'first')
  const other = await context.newPage()
  await other.goto('./#/journal')
  await page.getByRole('button', { name: /^Edit entry/ }).click()
  await text(page).fill('here')
  await other.getByRole('button', { name: /^Edit entry/ }).click()
  await text(other).fill('there')
  await save(other)
  await expect(entries(other)).toHaveText(/there/)
  await save(page)
  await expect(page.getByRole('alert')).toContainText('changed in another tab')
  await expect(page.getByRole('alert')).toContainText('there')
  await save(page)
  await expect(entries(other)).toHaveText(/here/)

  await page.getByRole('button', { name: /^Edit entry/ }).click()
  await text(page).fill('again')
  await other.getByRole('button', { name: /^Edit entry/ }).click()
  await other.getByRole('button', { name: 'Delete entry' }).click()
  await other.getByRole('button', { name: 'Delete it' }).click()
  await expect(entries(other)).toHaveCount(0)
  // This tab has heard of it.
  await expect(page.getByRole('button', { name: 'Delete entry' })).toHaveCount(0)
  await expect(text(page)).toHaveValue('again')
  await save(page)
  await expect(page.getByRole('alert')).toContainText('deleted in another tab')
  await save(page)
  await expect(entries(other)).toHaveText(/again/)
})

for (const change of ['deleted', 'changed'] as const) {
  test(`keeps the warning when the news from the other tab arrives after it: ${change}`, async ({ page, context }) => {
    // News from other tabs waits until the test calls hear().
    await page.addInitScript(() => {
      const heard = new Promise<void>((resolve) => Object.assign(window, { hear: resolve }))
      const { set } = Object.getOwnPropertyDescriptor(BroadcastChannel.prototype, 'onmessage')!
      Object.defineProperty(BroadcastChannel.prototype, 'onmessage', {
        set(listener: (event: MessageEvent) => void) {
          set!.call(this, (event: MessageEvent) => heard.then(() => listener(event)))
        },
      })
    })
    await page.goto('./#/journal')
    await write(page, 'first', '2026-03-01')
    const other = await context.newPage()
    await other.goto('./#/journal')
    await page.getByRole('button', { name: /^Edit entry/ }).click()
    await text(page).fill('here')
    await other.getByRole('button', { name: /^Edit entry/ }).click()
    if (change === 'deleted') {
      await other.getByRole('button', { name: 'Delete entry' }).click()
      await other.getByRole('button', { name: 'Delete it' }).click()
      await expect(entries(other)).toHaveCount(0)
    } else {
      await other.getByLabel('Day', { exact: true }).fill('2026-03-02')
      await save(other)
      await expect(entries(other)).toHaveCount(1)
    }
    await save(page)
    const warning = page.getByRole('alert')
    await expect(warning).toContainText(`${change} in another tab`)

    // The form moves to another place on the page.
    await page.evaluate(() => (window as unknown as { hear: () => void }).hear())
    if (change === 'deleted') await expect(page.getByRole('button', { name: 'Delete entry' })).toHaveCount(0)
    else await expect(page.getByRole('heading', { name: 'March 2, 2026' })).toBeVisible()
    await expect(warning).toContainText(`${change} in another tab`)
    await expect(text(page)).toHaveValue('here')
    await save(page)
    await expect(entries(other)).toHaveText(/here/)
    await page.getByRole('button', { name: /^Edit entry/ }).click()
    await expect(warning).toHaveCount(0)
  })
}

test('is part of the export, and of what is deleted', async ({ page, browser, baseURL }) => {
  await page.goto('./#/journal')
  await write(page, 'from the file')
  const file = await exportFile(page)
  await expect(page.getByText('Not in an exported file yet: 1 journal entry.')).toBeVisible()
  await page.getByRole('button', { name: 'Yes, I have it' }).click()
  await expect(page.getByText('Not in an exported file')).toHaveCount(0)

  const other = await browser.newContext({ baseURL })
  const fresh = await other.newPage()
  await fresh.goto('./#/notebook')
  const choose = () =>
    fresh.locator('input[type=file]').setInputFiles({ name: 'n.json', mimeType: 'application/json', buffer: Buffer.from(file) })
  await fresh.getByRole('button', { name: 'Import a file' }).waitFor()
  await choose()
  await expect(fresh.getByText('It has 1 journal entry, 1 of them new.')).toBeVisible()
  await fresh.getByRole('button', { name: 'Add to my notebook' }).click()
  await expect(fresh.getByText('0 notes and 1 journal entry.')).toBeVisible()
  await expect(fresh.getByText('Not in an exported file')).toHaveCount(0)
  await fresh.getByRole('link', { name: 'Journal', exact: true }).click()
  await fresh.getByRole('button', { name: /^Edit entry/ }).click()
  await text(fresh).fill('changed')
  await save(fresh)
  await expect(entries(fresh)).toHaveText(/changed/)
  await fresh.getByRole('link', { name: 'Bookmarks and notes' }).click()
  await choose()
  await expect(fresh.getByText('One journal entry is different in the file')).toBeVisible()
  await fresh.getByRole('button', { name: 'Add to my notebook' }).click()
  await expect(fresh.getByText('Imported a file')).toBeVisible()
  await fresh.getByRole('link', { name: 'Journal', exact: true }).click()
  await expect(entries(fresh).locator('.note-text')).toHaveText('changed\n\nfrom the file')

  await fresh.getByRole('link', { name: 'Bookmarks and notes' }).click()
  await fresh.getByRole('button', { name: 'Delete everything' }).click()
  await fresh.getByRole('button', { name: 'Delete the whole notebook' }).click()
  await expect(fresh.getByText('The whole notebook was deleted.')).toBeVisible()
  await fresh.goto('./#/journal')
  await fresh.reload()
  await expect(fresh.getByRole('button', { name: 'New entry' })).toBeVisible()
  await expect(entries(fresh)).toHaveCount(0)
  await other.close()
})

test('adds the journal to a notebook that an earlier version has open', async ({ page, context }) => {
  // The database of version 1.2.0, in a tab that closes it when asked, as that version does.
  const old = await context.newPage()
  await old.route('**/old.html', (route) => route.fulfill({ contentType: 'text/html', body: '' }))
  await old.goto('./old.html')
  await old.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('ayah-notebook', 1)
        request.onerror = () => reject(request.error)
        request.onupgradeneeded = () => request.result.createObjectStore('entries', { keyPath: ['surah', 'ayah'] })
        request.onsuccess = () => {
          const database = request.result
          database.onversionchange = () => database.close()
          const transaction = database.transaction('entries', 'readwrite')
          const time = '2026-01-02T03:04:05.678Z'
          transaction
            .objectStore('entries')
            .put({ surah: 112, ayah: 2, bookmarkedAt: time, note: 'old', noteUpdatedAt: time, collections: ['Prayer'], collectionsUpdatedAt: time })
          transaction.oncomplete = () => resolve()
        }
      }),
  )
  await page.goto('./#/journal')
  await write(page, 'new')
  await page.goto('./#/112')
  await expect(page.locator('#ayah-2 .note-text')).toHaveText('old')
  await expect(page.locator('#ayah-2 [data-collections] a')).toHaveText('Prayer')
})

test('keeps the text when it could not be saved', async ({ page }) => {
  await page.goto('./#/journal')
  await page.getByRole('button', { name: 'New entry' }).click()
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await text(page).fill('kept')
  await save(page)
  await expect(page.getByRole('alert')).toContainText('could not be saved')
  await expect(text(page)).toHaveValue('kept')
})

for (const theme of ['light', 'dark'] as const) {
  test(`the journal is accessible and fits narrow screens: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('./#/journal')
    await write(page, `2:255 ${'long'.repeat(50)}`)
    await write(page, 'second')
    await page.getByRole('button', { name: /^Edit entry/ }).first().click()
    await page.getByRole('button', { name: 'Delete entry' }).click()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
}
