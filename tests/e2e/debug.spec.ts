import { test } from '@playwright/test'
import { listBuild, serveSite } from './site.ts'
const log = (...a: unknown[]) => console.log('DBG', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))
const place = () => {
  const h = document.querySelector('.site-header')!.getBoundingClientRect().bottom
  const l = [...document.querySelectorAll('.ayahs > li')]
  const i = l.findIndex((a) => a.getBoundingClientRect().bottom > h + 1)
  const r = l[i]!.getBoundingClientRect()
  return { y: scrollY, h, n: i + 1, top: r.top, bottom: r.bottom, next: l[i + 1]?.getBoundingClientRect().top }
}
test('size', async ({ page, browserName }) => {
  await page.goto('./#/2/150')
  await page.waitForTimeout(800)
  log(browserName, 'size start', await page.evaluate(place))
  await page.getByRole('button', { name: 'Display' }).click()
  await page.getByLabel('Arabic text size').focus()
  for (const key of ['End', 'Home', 'End']) {
    await page.getByLabel('Arabic text size').press(key)
    await page.waitForTimeout(400)
    log(browserName, key, await page.evaluate(() => (document.querySelector('#text-size') as HTMLInputElement).value), await page.evaluate(place))
  }
})
test('go', async ({ page, browserName }) => {
  for (const start of ['./#/2/20', './#/2/100']) {
    await page.goto(start)
    await page.waitForTimeout(800)
    await page.getByLabel('Ayah', { exact: true }).fill('7')
    await page.evaluate(() => {
      const w = window as unknown as { t: unknown[] }
      w.t = []
      const s = performance.now()
      addEventListener('scroll', () => w.t.push([Math.round(performance.now() - s), scrollY, document.activeElement?.id]))
      addEventListener('focusin', (e) => w.t.push([Math.round(performance.now() - s), 'focus', (e.target as Element).id, scrollY]))
    })
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1500)
    log(browserName, 'go', start, await page.evaluate(() => (window as unknown as { t: unknown[] }).t), await page.evaluate(place), page.url())
  }
})
test('limit', async ({ page, browserName }) => {
  page.on('pageerror', (e) => log(browserName, 'pageerror', e.message))
  page.on('console', (m) => log(browserName, 'console', m.text()))
  await page.goto('./#/1')
  let calls = 0
  for (let i = 1; i < 32; i++) {
    await page.locator('a[rel=next]').click({ timeout: 3000 }).catch(() => log('no click'))
    await page.waitForTimeout(80)
    calls = i
  }
  log(browserName, 'limit', calls, await page.title(), page.url())
})
test('close', async ({ page, context, browserName }) => {
  await page.goto('./#/2')
  await page.locator('#ayah-286').waitFor()
  const closed = page.waitForEvent('close')
  await page.evaluate(() => new Promise<void>((r) => { addEventListener('scroll', () => r(), { once: true }); document.querySelector('#ayah-100')!.scrollIntoView() }))
  await page.close({ runBeforeUnload: true })
  await closed
  const later = await context.newPage()
  for (let i = 0; i < 4; i++) {
    await later.goto('about:blank')
    await later.goto('./#/')
    log(browserName, 'close', i, await later.evaluate(() => localStorage.getItem('ayah:position')))
    await later.waitForTimeout(300)
  }
})
test.describe('sw', () => {
  test.use({ serviceWorkers: 'allow' })
  test('retry', async ({ page, browserName }) => {
    test.setTimeout(60000)
    const combined = `assets/${listBuild('assets').find((name) => name.startsWith('surahs-'))}`
    const changed = new Map<string, string | null>([[combined, null], ['data/quran/surahs/050.json', null]])
    const site = await serveSite('/', 0, changed)
    page.on('console', (m) => log(browserName, 'console', m.text()))
    await page.addInitScript(() => {
      const c = navigator.serviceWorker
      const f = c.register.bind(c)
      c.register = async (...a) => {
        console.log('register')
        try {
          const r = await f(...a)
          const w = r.installing ?? r.waiting ?? r.active
          console.log('registered', r.installing?.state, r.waiting?.state, r.active?.state)
          w?.addEventListener('statechange', () => console.log('state', w.state))
          r.addEventListener('updatefound', () => console.log('updatefound', r.installing?.state))
          return r
        } catch (e) {
          console.log('register failed', String(e))
          throw e
        }
      }
    })
    await page.goto(site.url)
    const st = () => page.locator('[data-offline-status]').innerText()
    await page.getByText('Not saved for offline').waitFor()
    const keys = () => page.evaluate(async () => Promise.all((await caches.keys()).map(async (k) => [k, (await (await caches.open(k)).keys()).length])))
    log(browserName, 'first', await st(), await keys(), site.requested.length)
    changed.clear()
    for (let i = 0; i < 4; i++) {
      site.requested.length = 0
      await page.evaluate(() => window.dispatchEvent(new Event('online')))
      await page.waitForTimeout(4000)
      log(browserName, 'try', i, await st(), await keys(), site.requested.slice(0, 5), site.requested.length)
    }
    await page.reload()
    await page.waitForTimeout(4000)
    log(browserName, 'reload', await st(), await keys())
    await site.stop()
  })
})
