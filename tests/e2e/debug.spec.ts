import { test } from '@playwright/test'
import { listBuild, readBuild, serveSite } from './site.ts'
const log = (...a: unknown[]) => console.log('DBG', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))
const place = () => {
  const h = document.querySelector('.site-header')!.getBoundingClientRect().bottom
  const l = [...document.querySelectorAll('.ayahs > li')]
  const i = l.findIndex((a) => a.getBoundingClientRect().bottom > h + 1)
  const r = l[i]!.getBoundingClientRect()
  return { y: scrollY, n: i + 1, top: r.top }
}
test('size', async ({ page, browserName }) => {
  await page.goto('./#/2/150')
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Display' }).click()
  await page.getByLabel('Arabic text size').focus()
  for (const key of ['End', 'Home', 'End', 'Home', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'End', 'Home']) {
    await page.getByLabel('Arabic text size').press(key)
    await page.waitForTimeout(400)
    log(browserName, key, await page.evaluate(place))
  }
})
test('back', async ({ page, browserName }) => {
  await page.goto('./#/2/100')
  await page.waitForTimeout(800)
  await page.getByRole('link', { name: 'Notes', exact: true }).click()
  await page.getByRole('heading', { name: 'Bookmarks and notes' }).waitFor()
  await page.goBack()
  await page.locator('#ayah-286').waitFor()
  await page.waitForTimeout(500)
  log(browserName, 'back', await page.evaluate(place))
  await page.evaluate(() => {
    const w = window as unknown as { t: unknown[] }
    w.t = []
    const s = performance.now()
    const say = (...a: unknown[]) => w.t.push([Math.round(performance.now() - s), ...a, scrollY])
    addEventListener('scroll', () => say('scroll', document.activeElement?.id))
    addEventListener('focusin', (e) => say('focus', (e.target as Element).id))
    addEventListener('keydown', () => say('key'))
    const f = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (...a) { f.apply(this, a); say('into', this.id) }
  })
  await page.getByLabel('Ayah', { exact: true }).fill('7')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(1500)
  log(browserName, 'back go', await page.evaluate(() => (window as unknown as { t: unknown[] }).t), await page.evaluate(place))
})
test('close', async ({ context, browserName }) => {
  for (const wait of [0, 1000]) for (const runBeforeUnload of [true, false]) {
    const page = await context.newPage()
    await page.goto('./#/2')
    await page.locator('#ayah-286').waitFor()
    await page.evaluate(() => {
      localStorage.clear()
      for (const n of ['pagehide', 'visibilitychange', 'unload', 'beforeunload']) (n === 'visibilitychange' ? document : window).addEventListener(n, () => localStorage.setItem('e-' + n, '1'))
      document.querySelector('#ayah-100')!.scrollIntoView()
      return new Promise((r) => requestAnimationFrame(() => setTimeout(r, 20)))
    })
    await page.waitForTimeout(wait)
    const closed = page.waitForEvent('close')
    await page.close({ runBeforeUnload })
    await closed
    const later = await context.newPage()
    await later.goto('./#/')
    await later.waitForTimeout(1000)
    log(browserName, 'close', wait, runBeforeUnload, await later.evaluate(() => Object.entries({ ...localStorage }).filter(([k]) => k.startsWith('e-') || k.includes('position'))))
    await later.close()
  }
})
test.describe('sw', () => {
  test.use({ serviceWorkers: 'allow' })
  for (const mode of ['failed first', 'fine first', 'all missing first']) test(`retry ${mode}`, async ({ page, browserName }) => {
    test.setTimeout(60000)
    const combined = `assets/${listBuild('assets').find((name) => name.startsWith('surahs-'))}`
    const spy = `
      const say = (m) => fetch('/__log/' + encodeURIComponent(m)).catch(() => {});
      let puts = 0, bad = 0; const put = Cache.prototype.put;
      Cache.prototype.put = async function (k, r) { try { const v = await put.call(this, k, r); puts++; return v } catch (e) { if (bad++ < 3) say('put failed ' + e); throw e } };
      const keys = Cache.prototype.keys;
      Cache.prototype.keys = async function (...a) { const v = await keys.apply(this, a); say('keys ' + v.length + ' after puts ' + puts + ' bad ' + bad); return v };
      const open = caches.open.bind(caches);
      say('start; estimate ' + (navigator.storage && navigator.storage.estimate ? 'yes' : 'no'));
      navigator.storage?.estimate?.().then((e) => say('estimate ' + JSON.stringify(e)));
    `
    const changed = new Map<string, string | null>([['sw.js', spy + readBuild('sw.js')]])
    if (mode === 'failed first') { changed.set(combined, null); changed.set('data/quran/surahs/050.json', null) }
    if (mode === 'all missing first') { changed.set(combined, null); changed.set('data/quran/metadata.json', null); changed.set('index.html', readBuild('index.html') + ' ') }
    const site = await serveSite('/', 0, changed)
    const st = () => page.locator('[data-offline-status]').innerText()
    const logs = () => site.requested.filter((n) => n.startsWith('__log')).map((n) => decodeURIComponent(n.slice(6)))
    await page.goto(site.url)
    await page.waitForTimeout(6000)
    log(browserName, mode, 'first', await st(), logs(), site.requested.length)
    for (const name of [combined, 'data/quran/surahs/050.json', 'index.html', 'data/quran/metadata.json']) changed.delete(name)
    for (let i = 0; i < 3; i++) {
      site.requested.length = 0
      if (i === 2) await page.reload()
      else await page.evaluate(() => window.dispatchEvent(new Event('online')))
      await page.waitForTimeout(4000)
      log(browserName, mode, i === 2 ? 'reload' : 'try', await st(), logs(), site.requested.length)
    }
    await site.stop()
  })
})
