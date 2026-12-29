import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { goToAyah } from './go-to.ts'

const openSettings = (page: Page) => page.getByRole('button', { name: 'Display' }).click()
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
const LIGHT = 'rgb(252, 251, 248)'
const DARK = 'rgb(18, 21, 30)'

/** The colour of the browser's own bars: that of the first element whose media query matches. */
const barColor = (page: Page) =>
  page.evaluate(() => {
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')]
    const probe = document.createElement('div')
    probe.style.color = metas.find(({ media }) => matchMedia(media).matches)?.content ?? ''
    return probe.style.color
  })

/** The ayah just below the header, and how far its top is from the header. */
const topAyah = (page: Page) =>
  page.evaluate(() => {
    const header = document.querySelector('.site-header')!.getBoundingClientRect().bottom
    const ayahs = [...document.querySelectorAll('.ayahs li')]
    return ayahs.findIndex((ayah) => ayah.getBoundingClientRect().bottom > header + 1) + 1
  })

test('follows the theme of the device until another one is chosen', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('./#/1')
  await expect.poll(() => background(page)).toBe(DARK)
  expect(await barColor(page)).toBe(DARK)
  await openSettings(page)
  await page.getByLabel('Light').check()
  await expect.poll(() => background(page)).toBe(LIGHT)
  expect(await barColor(page)).toBe(LIGHT)
  await page.reload()
  await expect.poll(() => background(page)).toBe(LIGHT)
  expect(await barColor(page)).toBe(LIGHT)
  await openSettings(page)
  await page.getByLabel('Device').check()
  await expect.poll(() => background(page)).toBe(DARK)
  expect(await barColor(page)).toBe(DARK)
})

test('keeps text size and line spacing after a reload, and can reset everything', async ({ page }) => {
  const style = () =>
    page.locator('.quran').first().evaluate((element) => {
      const { fontSize, lineHeight } = getComputedStyle(element)
      return { size: parseFloat(fontSize), spacing: Math.round((parseFloat(lineHeight) / parseFloat(fontSize)) * 100) / 100 }
    })
  await page.goto('./#/1')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(7)
  const standard = await style()
  expect(standard.spacing).toBe(2.85)

  await openSettings(page)
  await page.getByLabel('Arabic text size').press('ArrowRight')
  await page.getByLabel('Wider').check()
  await page.reload()
  await expect(page.locator('[data-ayah-text]')).toHaveCount(7)
  const changed = await style()
  // Firefox rounds sizes to whole parts of a pixel.
  expect(Math.abs(changed.size - standard.size * 1.1)).toBeLessThan(0.1)
  expect(changed.spacing).toBe(3.9)

  await openSettings(page)
  await page.getByRole('button', { name: 'Reset and forget my places' }).click()
  await expect.poll(style).toEqual(standard)
  await page.goto('./#/')
  await expect(page.locator('.surahs li')).toHaveCount(114)
  await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveCount(0)
})

test('continues at the ayah that was being read', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.surahs li')).toHaveCount(114)
  await expect(page.getByRole('link', { name: 'Continue reading' })).toHaveCount(0)

  await page.goto('./#/2')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(286)
  await page.locator('#ayah-100').evaluate((ayah) => ayah.scrollIntoView())
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ayah:position'))).toBe('{"surah":2,"ayah":100}')

  // Opening the place again must not move it, also when done repeatedly.
  for (let visit = 0; visit < 3; visit++) {
    await page.goto('./#/')
    await page.reload()
    await page.getByRole('link', { name: 'Continue reading Al-Baqara, ayah 100' }).click()
    await expect(page.locator('#ayah-100')).toBeFocused()
    await page.waitForTimeout(300) // longer than the delay before a position is saved
    expect(await topAyah(page)).toBe(100)
  }
})

for (const leave of ['a link', 'a reload', 'closing the tab', 'switching to another app']) {
  test(`remembers the place when the reader scrolls and leaves at once: ${leave}`, async ({ page, context }) => {
    await page.goto('./#/2')
    await expect(page.locator('[data-ayah-text]')).toHaveCount(286)
    const reloaded = leave === 'a reload' ? page.waitForEvent('load') : null
    // Leaves right after the scroll event, well before a position is normally saved.
    await page.evaluate(
      (how) =>
        new Promise<void>((resolve) => {
          window.addEventListener('scroll', () => {
            if (how === 'a link') document.querySelector<HTMLAnchorElement>('.brand')!.click()
            if (how === 'a reload') setTimeout(() => location.reload())
            if (how === 'switching to another app') {
              Object.defineProperty(document, 'visibilityState', { value: 'hidden' })
              document.dispatchEvent(new Event('visibilitychange'))
              localStorage.setItem('saved-at-once', localStorage.getItem('ayah:position')!)
            }
            resolve()
          }, { once: true })
          document.querySelector('#ayah-100')!.scrollIntoView()
        }),
      leave,
    )
    if (leave === 'closing the tab') await page.close({ runBeforeUnload: true })
    if (leave === 'switching to another app') {
      expect(await page.evaluate(() => localStorage.getItem('saved-at-once'))).toBe('{"surah":2,"ayah":100}')
      return
    }
    if (leave === 'a reload') {
      await reloaded
      await expect.poll(() => topAyah(page)).toBe(100)
    }
    const later = await context.newPage()
    await later.goto('./#/')
    // WebKit takes a moment to show what was saved to another tab.
    await expect(async () => {
      await later.reload()
      await expect(later.getByRole('link', { name: 'Continue reading Al-Baqara, ayah 100' })).toBeVisible({ timeout: 1_000 })
    }).toPass({ timeout: 10_000 })
  })
}

test('returns to the place after a reload and after going back', async ({ page }) => {
  await page.goto('./#/2/20')
  await expect(page.locator('#ayah-20')).toBeFocused()
  await page.locator('#ayah-100').evaluate((ayah) => ayah.scrollIntoView())
  await page.waitForTimeout(300)
  await page.reload()
  await expect(page.locator('#ayah-286')).toBeAttached()
  await expect.poll(() => topAyah(page)).toBe(100)

  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Bookmarks and notes' })).toBeVisible()
  await page.goBack()
  await expect(page.locator('#ayah-286')).toBeAttached()
  await expect.poll(() => topAyah(page)).toBe(100)

  // Another link to an ayah still opens that ayah.
  await goToAyah(page, 7)
  await expect(page.locator('#ayah-7')).toBeFocused()
  expect(await topAyah(page)).toBe(7)
})

for (const way of ['a link', 'the surah menu', 'another ayah', 'Back and Forward']) {
  test(`returns to the place when the reader scrolls and leaves at once: ${way}`, async ({ page }) => {
    const position = () => page.evaluate(() => localStorage.getItem('ayah:position'))
    await page.goto('./')
    await expect(page.locator('.surahs li')).toHaveCount(114)
    await page.goto('./#/2/20')
    await expect(page.locator('#ayah-20')).toBeFocused()
    // Leaves in the scroll event, well before a position is normally saved.
    await page.evaluate(
      (how) =>
        new Promise<void>((resolve) => {
          window.addEventListener('scroll', () => {
            if (how === 'a link') document.querySelector<HTMLAnchorElement>('nav a[href="#/about"]')!.click()
            if (how === 'another ayah') document.querySelector<HTMLAnchorElement>('.ayahs a[href="#/2/7"]')!.click()
            if (how === 'Back and Forward') history.back()
            if (how === 'the surah menu') {
              const menu = document.querySelector<HTMLSelectElement>('#surah-select')!
              menu.value = '36'
              menu.dispatchEvent(new Event('change'))
            }
            resolve()
          }, { once: true })
          document.querySelector('#ayah-100')!.scrollIntoView()
        }),
      way,
    )
    const address = { 'a link': /about$/, 'the surah menu': /#\/36$/, 'another ayah': /#\/2\/7$/, 'Back and Forward': /\/(#\/)?$/ }[way]!
    await expect(page).toHaveURL(address)
    if (way === 'the surah menu') await expect(page).toHaveTitle(/^36\. /)
    if (way === 'another ayah') await expect(page.locator('#ayah-7')).toBeFocused()
    await page.waitForTimeout(300) // nothing may be saved late

    await (way === 'Back and Forward' ? page.goForward() : page.goBack())
    await expect(page).toHaveURL(/#\/2\/20$/)
    await expect(page.locator('#ayah-286')).toBeAttached()
    await expect.poll(() => topAyah(page)).toBe(100)
    await page.waitForTimeout(300)
    expect(await topAyah(page)).toBe(100)
    expect(await position()).toBe('{"surah":2,"ayah":100}')
  })
}

test('opens a surah at its beginning when it is visited again through a link', async ({ page }) => {
  await page.goto('./#/2')
  await expect(page.locator('#ayah-286')).toBeAttached()
  await page.locator('#ayah-100').evaluate((ayah) => ayah.scrollIntoView())
  await page.waitForTimeout(300)
  await page.getByRole('link', { name: 'Surahs' }).click()
  await page.getByRole('link', { name: 'Al-Baqara The Cow' }).click()
  await expect(page.locator('#ayah-286')).toBeAttached()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('keeps the place in the last ayahs, which cannot reach the top', async ({ page }) => {
  await page.goto('./#/2/286')
  await expect(page.locator('#ayah-286')).toBeFocused()
  await page.waitForTimeout(300)
  await page.goto('./#/')
  await expect(page.getByRole('link', { name: 'Continue reading Al-Baqara, ayah 286' })).toBeVisible()
})

test('an open start page follows the place in another tab', async ({ page, context }) => {
  await page.goto('./#/')
  await expect(page.locator('.surahs li')).toHaveCount(114)
  const link = page.getByRole('link', { name: 'Continue reading' })
  await expect(link).toHaveCount(0)
  const other = await context.newPage()
  await other.goto('./#/112/2')
  await expect(link).toHaveText(/Al-Ikhlaas, ayah 2, page 604$/)
  await other.goto('./#/36/40')
  await expect(link).toHaveText(/Yaseen, ayah 40, page 442$/)

  await openSettings(other)
  await other.getByRole('button', { name: 'Reset and forget my places' }).click()
  await expect(link).toHaveCount(0)
})

test('stays at the same ayah when the text changes size', async ({ page }) => {
  await page.goto('./#/2/150')
  await expect(page.locator('#ayah-150')).toBeFocused()
  const before = await page.evaluate(() => window.scrollY)
  await openSettings(page)
  await page.getByLabel('Arabic text size').focus()
  // Firefox corrects its own scrolling by one pixel a moment later.
  const moved = Math.abs((await page.evaluate(() => window.scrollY)) - before)
  expect(moved, 'opening the settings must not move the text').toBeLessThanOrEqual(1)
  // Repeated, because small differences must not add up.
  const positions: Record<string, number[]> = { End: [], Home: [] }
  for (const key of Array.from({ length: 12 }, (_, index) => (index % 2 ? 'Home' : 'End'))) {
    await page.getByLabel('Arabic text size').press(key)
    await page.waitForTimeout(300)
    expect(await topAyah(page), key).toBe(150)
    positions[key]!.push(await page.evaluate(() => window.scrollY))
  }
  // Firefox has scroll positions with fractions, which vary by less than one pixel.
  for (const [key, all] of Object.entries(positions)) expect(Math.max(...all) - Math.min(...all), key).toBeLessThan(1)
  await page.getByLabel('Wider').check()
  await page.waitForTimeout(300)
  expect(await topAyah(page)).toBe(150)
  expect(await page.evaluate(() => localStorage.getItem('ayah:position'))).toBe('{"surah":2,"ayah":150}')
})

test('saves the place when the text changes size before the browser reports the scrolling', async ({ page }) => {
  await page.goto('./#/2')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(286)
  await openSettings(page)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ayah:position'))).toBe('{"surah":2,"ayah":1}')
  await page.getByLabel('Wider').evaluate((option: HTMLInputElement) => {
    document.querySelector('#ayah-100')!.scrollIntoView()
    option.click()
  })
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ayah:position'))).toBe('{"surah":2,"ayah":100}')
  expect(await topAyah(page)).toBe(100)
})

test('saves the place when the browser refuses to change the history', async ({ page }) => {
  // Safari does this after 100 changes in 10 seconds.
  await page.addInitScript(() => {
    const replaceState = history.replaceState.bind(history)
    history.replaceState = (state, ...rest) => {
      if (state?.place) throw new DOMException('Too many changes', 'SecurityError')
      replaceState(state, ...rest)
    }
  })
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await page.goto('./#/2')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(286)
  await page.locator('#ayah-100').evaluate((ayah) => ayah.scrollIntoView())
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ayah:position'))).toBe('{"surah":2,"ayah":100}')
  // Playwright's pages have no service worker here, which is an error of its own.
  expect(errors.filter(({ name }) => name === 'SecurityError')).toEqual([])
})

test('works when the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('Blocked', 'SecurityError') } })
  })
  await page.goto('./#/2/255')
  await expect(page.locator('#ayah-255')).toBeFocused()
  await openSettings(page)
  await page.getByLabel('Dark').check()
  await expect.poll(() => background(page)).toBe(DARK)
})

test('has room for every mark between lines, and for every word on a narrow screen', async ({ page, request, baseURL }, { project }) => {
  test.skip(!['phone', 'firefox', 'webkit-phone'].includes(project.name), 'The measurements depend only on the browser')
  const words = new Set<string>()
  const files = Array.from({ length: 114 }, (_, index) => `${String(index + 1).padStart(3, '0')}.json`)
  const surahs = await Promise.all(
    files.map(async (file) => (await (await request.get(`${baseURL}data/quran/surahs/${file}`)).json()) as { ayahs: string[] }),
  )
  for (const { ayahs } of surahs) {
    for (const [index, text] of ayahs.entries()) {
      const parts = text.split(/ (?![\u06D6-\u06DC\u06E9](?: |$))/) // a word stays with the signs after it
      const number = String(index + 1).replace(/\d/g, (digit) => String.fromCharCode(0x660 + Number(digit)))
      parts.push(`${parts.pop()}\u00A0\u06DD${number}`) // the end-of-ayah sign stays with the last word
      parts.forEach((word) => words.add(word))
    }
  }

  await page.addInitScript(() => localStorage.setItem('ayah:preferences', '{"textSize":200}'))
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/2')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(286)
  const measured = await page.evaluate((list) => document.fonts.ready.then(() => {
    const paragraph = document.querySelector('.ayahs .quran')!
    const style = getComputedStyle(paragraph)
    const em = parseFloat(style.fontSize)
    const wordSpacing = parseFloat(style.wordSpacing) / em
    const context = document.createElement('canvas').getContext('2d')!
    context.font = '1000px "Scheherazade New"'
    const largest = { above: 0, below: 0, width: 0 }
    for (const word of list) {
      const size = context.measureText(word)
      const spaces = word.split(/[ \u00A0]/).length - 1
      largest.above = Math.max(largest.above, size.actualBoundingBoxAscent / 1000)
      largest.below = Math.max(largest.below, size.actualBoundingBoxDescent / 1000)
      largest.width = Math.max(largest.width, size.width / 1000 + spaces * wordSpacing)
    }
    return { ...largest, lineSpacing: parseFloat(style.lineHeight) / em, available: paragraph.clientWidth / em }
  }), [...words])

  // The marks were really measured. The WebKit of these tests runs on Linux, where it draws marks that stand on other
  // marks too low, in every font. Safari does not (checked in Safari 27.2), and has the same heights as Chromium.
  expect(measured.above).toBeGreaterThan(project.name === 'webkit-phone' ? 1.2 : 1.5)
  expect(measured.above + measured.below).toBeLessThanOrEqual(measured.lineSpacing)
  expect(measured.width).toBeLessThanOrEqual(measured.available)
})

test('never begins a line with a pause sign', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./#/2')
  await expect(page.locator('[data-ayah-text]')).toHaveCount(286)
  const signs = await page.evaluate(() => {
    const found = { all: 0, apart: 0 }
    for (const ayah of document.querySelectorAll('[data-ayah-text]')) {
      const nodes = document.createTreeWalker(ayah, NodeFilter.SHOW_TEXT)
      const characters: { node: Node; index: number; character: string }[] = []
      while (nodes.nextNode()) {
        const node = nodes.currentNode as Text
        for (let index = 0; index < node.length; index++) characters.push({ node, index, character: node.data[index]! })
      }
      const middle = ({ node, index }: { node: Node; index: number }) => {
        const range = document.createRange()
        range.setStart(node, index)
        range.setEnd(node, index + 1)
        const { top, bottom } = range.getBoundingClientRect()
        return (top + bottom) / 2
      }
      characters.forEach((sign, position) => {
        if (!/[\u06D6-\u06DB]/.test(sign.character)) return
        found.all++
        // The character before the space is the end of the word.
        if (Math.abs(middle(sign) - middle(characters[position - 2]!)) > 20) found.apart++
      })
    }
    return found
  })
  expect(signs).toEqual({ all: 471, apart: 0 })
})

test('puts a kasra below a doubled letter, but not onto the tail of the next letter', async ({ page }) => {
  await page.goto('./#/2/120')
  await expect(page.locator('#ayah-120 .beside-tail')).toHaveCount(1)
  /** A picture of a word, drawn with a setting of the font. */
  const draw = async (word: string, features: string) => {
    await page.evaluate(([text, value]) => {
      document.querySelector('#sample')?.remove()
      const sample = document.createElement('p')
      Object.assign(sample, { id: 'sample', className: 'quran', dir: 'rtl', textContent: text })
      // Not an inline style, which the security policy of the page forbids in markup but allows for scripts.
      if (value) sample.style.fontFeatureSettings = value
      sample.style.cssText += 'position:fixed;z-index:9;inset:0 0 auto;padding:2rem;background:white;color:black;text-align:center'
      document.body.append(sample)
    }, [word, features] as const)
    return (await page.locator('#sample').screenshot()).toString('base64')
  }
  const RABBI = '\u0631\u064E\u0628\u0651\u0650'
  const RABBA = '\u0631\u064E\u0628\u0651\u064E'
  const asInReader = await draw(RABBI, '')
  expect(asInReader).toBe(await draw(RABBI, '"cv62" 1'))
  expect(asInReader).not.toBe(await draw(RABBI, 'normal')) // the browser really applies the setting
  expect(asInReader).not.toBe(await draw(RABBA, ''))
  const settings = await page.locator('#ayah-120 .beside-tail').evaluate((word) => getComputedStyle(word).fontFeatureSettings)
  expect(settings).toBe('normal')
})

for (const theme of ['light', 'dark']) {
  test(`settings are accessible and fit a narrow screen: ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('ayah:preferences', JSON.stringify({ theme: value })), theme)
    for (const path of ['./#/', './#/2/3', './#/about']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByText('Loading…')).toHaveCount(0)
      expect((await new AxeBuilder({ page }).analyze()).violations, path).toEqual([])
    }
    await page.setViewportSize({ width: 320, height: 480 })
    await openSettings(page)
    const panel = page.getByRole('region', { name: 'Display settings' })
    await expect(panel).toBeInViewport({ ratio: 1 })
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
  })
}

test('a change of the settings applies to all open tabs, and an older one never comes back', async ({ page, context }) => {
  await page.goto('./#/112')
  const other = await context.newPage()
  await other.goto('./#/113')
  await other.getByRole('button', { name: 'Display' }).click()
  await page.getByRole('button', { name: 'Display' }).click()
  const size = page.getByLabel('Arabic text size')
  await size.focus()
  for (let step = 0; step < 8; step++) await size.press('ArrowRight')
  await page.getByLabel('Dark').check()
  for (const tab of [page, other]) {
    await expect(tab.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(tab.getByLabel('Arabic text size')).toHaveValue('180')
  }
  // Also after every message between the tabs has arrived.
  await page.waitForTimeout(500)
  await expect(size).toHaveValue('180')
  await other.getByLabel('Wide', { exact: true }).check()
  await expect(page.getByLabel('Wide', { exact: true })).toBeChecked()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ayah:preferences')!))).toEqual({
    theme: 'dark',
    textSize: 180,
    lineSpacing: 'wide',
    translations: [],
  })
})
