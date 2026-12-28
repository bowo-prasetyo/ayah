import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { serveSite } from './site.ts'

const ayah = (page: Page, reference: string) =>
  page.locator('.ayahs > li').filter({ has: page.getByRole('link', { name: `Ayah ${reference}`, exact: true }) })
const bookmark = (page: Page, reference: string) => page.getByRole('button', { name: `Bookmark ayah ${reference}`, exact: true })
const entries = (page: Page) => page.locator('.notebook > li')

async function writeNote(page: Page, reference: string, text: string) {
  await page.getByRole('button', { name: new RegExp(`^(Edit note|Note) on ayah ${reference}$`) }).click()
  await page.getByLabel(`My note on ${reference}`).fill(text)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(ayah(page, reference).locator('[data-note]')).toContainText(text)
}

async function exportFile(page: Page) {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export to a file' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^ayah-notebook-\d{4}-\d\d-\d\d\.json$/)
  return readFile(await file.path(), 'utf8')
}

/** Only the reader can tell whether the file was kept. */
const confirmExport = (page: Page) => page.getByRole('button', { name: 'Yes, I have it' }).click()
const warning = (page: Page) => page.getByText('not in an exported file')

const importFile = (page: Page, text: string) =>
  page.locator('input[type=file]').setInputFiles({ name: 'notebook.json', mimeType: 'application/json', buffer: Buffer.from(text) })

test('keeps bookmarks and notes, and lists them', async ({ page }) => {
  await page.goto('./#/112')
  await bookmark(page, '112:1').click()
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')
  await writeNote(page, '112:2', 'أحد <b>One</b>\nsecond line')
  await expect(ayah(page, '112:2').locator('b')).toHaveCount(0)

  await page.reload()
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')
  await expect(ayah(page, '112:2').locator('.note-text')).toHaveText('أحد <b>One</b>\nsecond line')

  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await expect(entries(page)).toHaveCount(2)
  await expect(page.getByText('1 bookmark, 1 note')).toBeVisible()
  await entries(page).nth(1).getByRole('link').click()
  await expect(page).toHaveURL(/#\/112\/2$/)

  await page.getByRole('button', { name: 'Edit note on ayah 112:2' }).click()
  await page.getByRole('button', { name: 'Delete note' }).click()
  await expect(ayah(page, '112:2').locator('[data-note]')).toHaveCount(0)
  await bookmark(page, '112:1').click()
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await expect(page.getByText('There are no bookmarks or notes yet.')).toBeVisible()
})

test.describe('without a connection', () => {
  test.use({ serviceWorkers: 'allow' })

  test('works offline', async ({ page }) => {
    const site = await serveSite('/')
    await page.goto(`${site.url}#/112`)
    await expect(page.locator('[data-offline-status]')).toHaveText('Ready to read offline.', { timeout: 30_000 })
    await site.stop()
    await page.reload()
    await writeNote(page, '112:1', 'offline')
    await page.reload()
    await expect(ayah(page, '112:1').locator('.note-text')).toHaveText('offline')
    await page.getByRole('link', { name: 'Notes', exact: true }).click()
    expect(await exportFile(page)).toContain('offline')
  })
})

test('does not lose a note that is being written', async ({ page }) => {
  await page.goto('./#/112')
  await page.getByRole('button', { name: 'Note on ayah 112:3', exact: true }).click()
  await page.getByLabel('My note on 112:3').fill('not saved')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await page.getByRole('link', { name: /My note on .* 112:3/ }).click()
  await expect(page.getByLabel('My note on 112:3')).toHaveValue('not saved')

  page.on('dialog', (dialog) => dialog.accept())
  await page.reload()
  await expect(page.getByLabel('My note on 112:3')).toHaveValue('not saved')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: 'Note on ayah 112:3', exact: true })).toBeFocused()
})

test('brings back what was being written when the phone closed the browser', async ({ page, context }) => {
  await page.goto('./#/112')
  await page.getByRole('button', { name: 'Note on ayah 112:3', exact: true }).click()
  await page.getByLabel('My note on 112:3').fill('unfinished note')
  await page.goto('./#/journal')
  await page.getByRole('button', { name: 'New entry' }).click()
  await page.getByLabel('My entry').fill('unfinished entry')

  // Another tab does not take over what this one is still writing.
  const beside = await context.newPage()
  await beside.goto('./#/112')
  await expect(beside.locator('.ayahs > li')).toHaveCount(4)
  await beside.waitForTimeout(500)
  await expect(beside.getByLabel('My note on 112:3')).toHaveCount(0)
  await beside.close()

  // A new page has a new session, as after a new start.
  await page.close()
  const later = await context.newPage()
  await later.goto('./#/')
  await expect(later.getByText('something that is not saved yet')).toBeVisible()
  await later.getByRole('link', { name: 'Show it' }).click()
  await later.getByRole('link', { name: /My note on .* 112:3/ }).click()
  await expect(later.getByLabel('My note on 112:3')).toHaveValue('unfinished note')
  await later.getByRole('button', { name: 'Cancel' }).click()
  await later.goto('./#/journal')
  await expect(later.getByLabel('My entry')).toHaveValue('unfinished entry')
  await later.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(later.locator('[data-entry]')).toHaveText(/unfinished entry/)

  // Finished, so it does not come back.
  await later.close()
  const last = await context.newPage()
  await last.goto('./#/notebook')
  await expect(last.getByRole('heading', { name: 'Keep a copy' })).toBeVisible()
  await last.waitForTimeout(500)
  await expect(last.getByText('Not saved yet:')).toHaveCount(0)
  expect(await last.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('drafts')))).toEqual([])
})

test('keeps a word that the keyboard of a phone has not finished', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium can imitate such a keyboard')
  await page.goto('./#/112')
  await page.getByRole('button', { name: 'Note on ayah 112:3', exact: true }).click()
  await expect(page.getByLabel('My note on 112:3')).toBeFocused()
  const devtools = await context.newCDPSession(page)
  await devtools.send('Input.imeSetComposition', { text: 'half a wo', selectionStart: 9, selectionEnd: 9 })
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('ayah:drafts'))).toContain('half a wo')
  await devtools.send('Input.imeSetComposition', { text: 'half a word', selectionStart: 11, selectionEnd: 11 })
  await devtools.send('Input.insertText', { text: 'half a word' })
  await expect(page.getByLabel('My note on 112:3')).toHaveValue('half a word')
})

test('restores an exported notebook in a new browser profile', async ({ page, browser, baseURL }) => {
  await page.goto('./#/112')
  await bookmark(page, '112:1').click()
  await writeNote(page, '112:1', 'first\n\nالله')
  await writeNote(page, '112:4', 'second')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await expect(page.getByText('Not in an exported file yet: 2 ayahs.')).toBeVisible()
  const text = await exportFile(page)
  await confirmExport(page)
  await expect(warning(page)).toHaveCount(0)

  const other = await browser.newContext({ baseURL })
  const fresh = await other.newPage()
  await fresh.goto('./#/notebook')
  await fresh.getByRole('button', { name: 'Import a file' }).waitFor()
  await importFile(fresh, text)
  await expect(fresh.getByText('The file has 1 bookmark and 2 notes.')).toBeVisible()
  await expect(entries(fresh)).toHaveCount(0)
  await fresh.getByRole('button', { name: 'Add to my notebook' }).click()
  await expect(entries(fresh)).toHaveCount(2)
  // The reader has just used the copy, so there is nothing to remind of.
  await expect(warning(fresh)).toHaveCount(0)
  const again = JSON.parse(await exportFile(fresh))
  expect(again.entries).toEqual(JSON.parse(text).entries)
  await other.close()
})

test('refuses a file that it does not fully understand, and changes nothing', async ({ page }) => {
  await page.goto('./#/112')
  await writeNote(page, '112:1', 'mine')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  const file = JSON.parse(await exportFile(page))
  file.entries.push({ ...file.entries[0], ayah: 2 }, { ...file.entries[0], ayah: 5 })
  await importFile(page, JSON.stringify(file))
  await expect(page.getByRole('alert')).toContainText('Entry 3 belongs to an ayah that does not exist.')
  await expect(page.getByRole('alert')).toContainText('Nothing was imported')
  await expect(page.getByRole('button', { name: 'Add to my notebook' })).toHaveCount(0)
  await page.reload()
  await expect(entries(page)).toHaveCount(1)
})

test('asks what to do when notes differ', async ({ page }) => {
  await page.goto('./#/112')
  await writeNote(page, '112:1', 'old')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  const file = await exportFile(page)
  await page.goto('./#/112')
  await writeNote(page, '112:1', 'new')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await importFile(page, file)
  await expect(page.getByText('One ayah has a different note in the file')).toBeVisible()
  await expect(page.getByLabel('Keep both texts')).toBeChecked()
  await page.getByRole('button', { name: 'Add to my notebook' }).click()
  await expect(entries(page).locator('.note-text')).toHaveText('new\n\nold')
})

test('saves an import completely or not at all', async ({ page }) => {
  // The second entry fails while it is saved, as when the storage is full.
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      if (value.note === 'fails') throw new DOMException('full', 'QuotaExceededError')
      return put.call(this, value, key)
    }
  })
  await page.goto('./#/112')
  await writeNote(page, '112:1', 'mine')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  const file = JSON.parse(await exportFile(page))
  file.entries = [
    { ...file.entries[0], ayah: 2, note: 'works' },
    { ...file.entries[0], ayah: 3, note: 'fails' },
  ]
  await importFile(page, JSON.stringify(file))
  await page.getByRole('button', { name: 'Add to my notebook' }).click()
  await expect(page.getByRole('alert')).toContainText('could not be saved')
  await expect(entries(page)).toHaveCount(1)
  await page.reload()
  await expect(entries(page)).toHaveCount(1)

  // A note that cannot be saved stays in its field.
  await page.goto('./#/112')
  await page.getByRole('button', { name: 'Note on ayah 112:4', exact: true }).click()
  await page.getByLabel('My note on 112:4').fill('fails')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('The note could not be saved')
  await expect(page.getByLabel('My note on 112:4')).toHaveValue('fails')
})

test('follows changes in another tab, and does not overwrite them unseen', async ({ page, context }) => {
  await page.goto('./#/112')
  await page.getByRole('button', { name: 'Note on ayah 112:1', exact: true }).click()
  await page.getByLabel('My note on 112:1').fill('here')
  const other = await context.newPage()
  await other.goto('./#/112')
  await bookmark(other, '112:1').click()
  await writeNote(other, '112:1', 'there')
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('changed in another tab')
  await expect(page.getByRole('alert')).toContainText('there')
  await expect(ayah(other, '112:1').locator('.note-text')).toHaveText('there')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(ayah(other, '112:1').locator('.note-text')).toHaveText('here')
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')
})

test('counts a file as a copy only if the reader has it', async ({ page }) => {
  await page.goto('./#/112')
  await bookmark(page, '112:1').click()
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await expect(warning(page)).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export to a file' }).click()
  await (await download).cancel()
  await page.getByRole('button', { name: 'No', exact: true }).click()
  await expect(warning(page)).toBeVisible()

  await exportFile(page)
  await expect(warning(page)).toBeVisible()
  await page.reload()
  await expect(warning(page)).toBeVisible()

  await exportFile(page)
  await confirmExport(page)
  await expect(warning(page)).toHaveCount(0)
  await page.reload()
  await expect(entries(page)).toHaveCount(1)
  await expect(warning(page)).toHaveCount(0)
})

test('does not count what another tab saves during an export as copied', async ({ page, context }) => {
  await page.goto('./#/112')
  await bookmark(page, '112:1').click()
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')
  const other = await context.newPage()
  await other.goto('./#/112')
  await expect(bookmark(other, '112:1')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()

  // Holds the export between reading the notebook and writing the file.
  await page.evaluate(() => {
    const { transaction } = IDBDatabase.prototype
    IDBDatabase.prototype.transaction = function (...args) {
      IDBDatabase.prototype.transaction = transaction
      const held = transaction.apply(this, args)
      held.addEventListener('complete', () => {
        const end = performance.now() + 2000
        while (performance.now() < end);
      })
      return held
    }
    const buttons = [...document.querySelectorAll('button')]
    buttons.find((button) => button.textContent === 'Export to a file')!.click()
  })
  const download = page.waitForEvent('download')
  await other.waitForTimeout(300)
  await bookmark(other, '112:4').click()
  const file = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(file.entries).toHaveLength(1)
  await confirmExport(page)
  await expect(entries(page)).toHaveCount(2)
  await expect(page.getByText('Not in an exported file yet: 1 ayah.')).toBeVisible()
})

test('notices a change after an export, also when the clock was set back', async ({ page }) => {
  await page.clock.setFixedTime('2026-03-02T12:00:00Z')
  await page.goto('./#/112')
  await bookmark(page, '112:1').click()
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await exportFile(page)
  await confirmExport(page)
  await expect(warning(page)).toHaveCount(0)
  await page.clock.setFixedTime('2026-03-01T12:00:00Z')
  await page.goto('./#/112')
  await writeNote(page, '112:1', 'later')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await expect(warning(page)).toBeVisible()
})

test('tells who can read the notebook', async ({ page, baseURL }) => {
  for (const address of ['./#/notebook', './#/about']) {
    await page.goto(address)
    await expect(page.locator('main')).toContainText('They are not encrypted: anyone who can use this browser can read them')
    await expect(page.locator('main')).toContainText(`published under the same address, ${new URL(baseURL!).host}.`)
  }
})

test('keeps the ayah that is being read in place when another tab adds a note above it', async ({ page, context }) => {
  await page.goto('./#/2/100')
  await expect(page.locator('#ayah-100')).toBeFocused()
  const top = () => page.locator('#ayah-100').evaluate((element) => Math.round(element.getBoundingClientRect().top))
  const before = await top()
  const other = await context.newPage()
  await other.goto('./#/2')
  await writeNote(other, '2:1', 'line\n'.repeat(20).trim())
  await expect(ayah(page, '2:1').locator('[data-note]')).toBeAttached()
  await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThanOrEqual(1)
})

test('deletes everything only after a confirmation', async ({ page }) => {
  await page.goto('./#/112')
  await bookmark(page, '112:1').click()
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('button', { name: 'Keep them' }).click()
  await expect(entries(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('button', { name: 'Delete the whole notebook' }).click()
  await expect(entries(page)).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('There are no bookmarks or notes yet.')).toBeVisible()
})

test('reminds the reader to export after a week', async ({ page }) => {
  await page.clock.setFixedTime('2026-01-01T12:00:00Z')
  await page.goto('./#/112')
  await bookmark(page, '112:1').click()
  await expect(bookmark(page, '112:1')).toHaveAttribute('aria-pressed', 'true')
  const reminder = page.getByRole('link', { name: 'Export them to a file' })
  await page.goto('./#/')
  await expect(page.locator('.surahs li')).toHaveCount(114)
  await expect(reminder).toHaveCount(0)
  await page.clock.setFixedTime('2026-01-09T12:00:00Z')
  await page.reload()
  await reminder.click()
  await exportFile(page)
  // Not answered, so still without a copy.
  await page.goto('./#/')
  await reminder.click()
  await exportFile(page)
  await confirmExport(page)
  await page.goto('./#/')
  await expect(page.locator('.surahs li')).toHaveCount(114)
  await expect(reminder).toHaveCount(0)
})

test('still shows the Qur\'an when the browser blocks its storage', async ({ page }) => {
  await page.addInitScript(() => {
    // On the prototype, because WebKit can forget a property of the object "indexedDB" itself.
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
  })
  await page.goto('./#/112')
  await expect(page.locator('.ayahs > li')).toHaveCount(4)
  await bookmark(page, '112:1').click()
  await expect(page.getByRole('alert')).toContainText('The bookmark could not be saved')
  await page.goto('./#/notebook')
  await expect(page.getByRole('alert')).toContainText('does not let Ayah read its storage')
})

for (const theme of ['light', 'dark']) {
  test(`notes are accessible and fit narrow screens: ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme: value })), theme)
    const check = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      for (const width of [320, 367, 368, 390, 447, 448, 511, 512, 600]) {
        await page.setViewportSize({ width, height: 640 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width)
      }
    }
    await page.goto('./#/112')
    await bookmark(page, '112:1').click()
    await writeNote(page, '112:1', 'long'.repeat(100))
    await page.getByRole('button', { name: 'Note on ayah 112:2', exact: true }).click()
    await check()
    await page.getByRole('link', { name: 'Notes', exact: true }).click()
    await expect(entries(page)).toHaveCount(1)
    await page.getByRole('button', { name: 'Delete everything' }).click()
    await check()
  })
}
