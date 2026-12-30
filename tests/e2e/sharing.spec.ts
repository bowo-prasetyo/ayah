import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { original } from './original.ts'

const heading = (page: Page) => page.getByRole('heading', { level: 1 })
const results = (page: Page) => page.locator('.results > li')
const entries = (page: Page) => page.locator('.notebook > li')
const link = (page: Page) => page.getByLabel('Link', { exact: true })
const SHARED = './#/shared?name=Prayer&ayahs=112:1-2,2:43'
const add = (page: Page) => page.getByRole('button', { name: 'Add to my collections' })

/** Makes a collection with 1:1 to 1:3, a note and a bookmark. */
async function prepare(page: Page, name = 'Patience (صبر)') {
  await page.goto(`./#/shared?name=${encodeURIComponent(name)}&ayahs=1:1-3`)
  await add(page).click()
  await expect(page.getByText('3 ayahs added to')).toBeVisible()
  await page.goto('./#/1')
  await page.getByRole('button', { name: 'Bookmark ayah 1:1', exact: true }).click()
  await page.getByRole('button', { name: 'Note on ayah 1:2', exact: true }).click()
  await page.getByLabel('My note on 1:2').fill('A private thought')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('[data-note]')).toBeVisible()
  await page.goto(`./#/notebook?in=${encodeURIComponent(name)}`)
  await page.getByRole('button', { name: 'Share', exact: true }).click()
}

test('shares a collection as a link, without private notes', async ({ page, browser, baseURL }) => {
  await prepare(page)
  await expect(link(page)).toBeFocused()
  await expect(page.getByText('Your notes, bookmarks and everything else stay private.')).toBeVisible()
  const address = await link(page).inputValue()
  expect(address).toBe(`${baseURL}#/shared?name=Patience%20%28${encodeURIComponent('صبر')}%29&ayahs=1:1-3`)

  const other = await (await browser.newContext()).newPage()
  await other.goto(address)
  await expect(heading(other)).toHaveText('Shared collection')
  await expect(other.getByRole('heading', { level: 2 })).toHaveText('Patience (صبر)')
  await expect(other.getByText('Ayah has not checked it')).toBeVisible()
  await expect(other.locator('[data-result-arabic]')).toHaveText(original.get(1)!.slice(0, 3))
  await other.context().close()

  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeFocused()
})

test('copies the link, or lets the reader copy it', async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as unknown as { copied?: string; refuse?: boolean }
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          if (state.refuse) throw new DOMException('No', 'NotAllowedError')
          state.copied = text
        },
      },
    })
  })
  await prepare(page)
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByText('The link was copied.')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(await link(page).inputValue())
  await page.evaluate(() => ((window as unknown as { refuse: boolean }).refuse = true))
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByText('The browser did not allow copying.')).toBeVisible()
})

test('saves nothing before the reader agrees', async ({ page }) => {
  await page.goto(SHARED)
  await expect(results(page)).toHaveCount(3)
  await expect(results(page).first().locator('> a')).toHaveText('Al-Baqara 2:43')
  await page.goto('./#/notebook')
  await expect(entries(page)).toHaveCount(0)

  await page.goto(SHARED)
  await page.getByLabel('Name in my collections').fill('My prayer')
  await add(page).click()
  await expect(page.getByText('3 ayahs added to My prayer')).toBeFocused()
  await page.getByRole('link', { name: 'My prayer' }).click()
  await expect(entries(page)).toHaveCount(3)

  // Into one that exists, also with other capital letters. The same link twice changes nothing.
  await page.goto('./#/shared?name=MY%20PRAYER&ayahs=112:1-3')
  await expect(page.getByText('You already have a collection with this name.')).toBeVisible()
  await add(page).click()
  await page.getByRole('link', { name: 'My prayer' }).click()
  await expect(entries(page)).toHaveCount(4)
  await page.reload()
  await expect(entries(page)).toHaveCount(4)
})

test('refuses a damaged link', async ({ page }) => {
  for (const wrong of ['name=A&ayahs=2:43,2:999', 'name=A', 'ayahs=2:43', 'name=A&ayahs=2:4%203']) {
    await page.goto(`./#/shared?${wrong}`)
    await expect(page.getByRole('alert')).toContainText('This link is damaged or not complete.')
    await expect(add(page)).toHaveCount(0)
  }
  await page.goto('./#/shared')
  await expect(page.getByText('No shared collection is open.')).toBeVisible()
})

test('shows a name from others only as text', async ({ page }) => {
  await page.goto(`./#/shared?name=${encodeURIComponent('<img src=x onerror=alert(1)>')}&ayahs=1:1`)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('<img src=x onerror=alert(1)>')
  await expect(page.locator('main img')).toHaveCount(0)
})

test('shares a collection as a file', async ({ page, browser }) => {
  await prepare(page, 'Mercy')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save as a file' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('ayah-collection-mercy.json')
  const content = await readFile(await file.path())
  expect(content.toString()).not.toContain('private')

  const other = await (await browser.newContext()).newPage()
  const choose = async (buffer: Buffer) => {
    await other.goto('./#/notebook')
    await other.getByRole('button', { name: 'Import a file' }).waitFor()
    await other.locator('input[type=file]').setInputFiles({ name: 'shared.json', mimeType: 'application/json', buffer })
  }
  await choose(Buffer.from(content.toString().replace('1:1-3', '1:1-9')))
  await expect(other.getByRole('alert')).toContainText('The shared collection in this file is damaged.')
  await choose(content)
  await expect(heading(other)).toHaveText('Shared collection')
  await expect(results(other)).toHaveCount(3)
  await add(other).click()
  await other.getByRole('link', { name: 'Mercy' }).click()
  await expect(entries(other)).toHaveCount(3)
  await expect(other.getByText('A private thought')).toHaveCount(0)
  await other.context().close()
})

test('offers only a file for a very large collection', async ({ page }) => {
  // Every second ayah, so that they cannot be written as ranges.
  const ayahs = [2, 3, 4, 7].flatMap((surah) => Array.from({ length: 88 }, (_, index) => `${surah}:${2 * index + 1}`)).concat(
    Array.from({ length: 80 }, (_, index) => `6:${2 * index + 1}`),
  )
  await page.goto(`./#/shared?name=Large&ayahs=${ayahs.join(',')}`)
  await expect(results(page)).toHaveCount(20)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(results(page)).toHaveCount(40)
  await expect(results(page).nth(20).locator('> a')).toBeFocused()
  await add(page).click()
  await page.getByRole('link', { name: 'Large' }).click()
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  await expect(page.getByText('too large for a link')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy link' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Save as a file' })).toBeFocused()
})

test('says when a shared collection could not be saved', async ({ page }) => {
  await page.goto(SHARED)
  await expect(results(page)).toHaveCount(3)
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await add(page).click()
  await expect(page.getByRole('alert')).toContainText('could not be saved')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`sharing is accessible and fits narrow screens: ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: 320, height: 640 })
    const check = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    }
    await page.goto(`./#/shared?name=${'x'.repeat(60)}&ayahs=112:1-4`)
    await expect(results(page)).toHaveCount(4)
    await check()
    await add(page).click()
    await page.getByRole('link', { name: 'xxx' }).click()
    await page.getByRole('button', { name: 'Share', exact: true }).click()
    await check()
  })
}
