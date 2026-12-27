import { test, webkit, firefox, chromium, type Page } from '@playwright/test'
import { listBuild, readBuild, serveSite } from './site.ts'
const log = (...a: unknown[]) => console.log('DBG', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))
test.use({ serviceWorkers: 'allow' })
const spies: Record<string, string> = {
  none: '',
  'delete empty': `const ks = caches.keys.bind(caches); addEventListener('install', (e) => {});
     const op = caches.open.bind(caches); let first = true;
     caches.open = async (n) => { if (first) { first = false; if ((await (await op(n)).keys()).length === 0) await caches.delete(n) } return op(n) };`,
}
for (const persistent of [true, false]) for (const [name, spy] of Object.entries(spies)) for (const hold of [false, true]) {
  if (hold && name !== 'none') continue
  test(`sw ${persistent} ${name} ${hold}`, async ({ context, browserName }) => {
    test.setTimeout(60000)
    const combined = `assets/${listBuild('assets').find((n) => n.startsWith('surahs-'))}`
    const count = `const keys0 = Cache.prototype.keys; Cache.prototype.keys = async function (...a) { const v = await keys0.apply(this, a); fetch('/__log/' + v.length).catch(() => {}); return v };`
    const changed = new Map<string, string | null>([['sw.js', spy + count + readBuild('sw.js')], [combined, null], ['data/quran/surahs/050.json', null]])
    const site = await serveSite('/', 0, changed)
    const type = { webkit, firefox, chromium }[browserName]
    const c = persistent ? await type.launchPersistentContext('') : context
    const page: Page = await c.newPage()
    if (hold) await page.addInitScript(`caches.open('ayah-precache-v2-' + location.origin + '/').then((c) => (window.held = c))`)
    const st = () => page.locator('[data-offline-status]').innerText()
    const logs = () => site.requested.filter((n) => n.startsWith('__log')).map((n) => n.slice(6)).join()
    await page.goto(site.url)
    await page.waitForTimeout(5000)
    log(browserName, { persistent, name, hold }, 'first', (await st()).slice(0, 9), logs())
    changed.delete(combined); changed.delete('data/quran/surahs/050.json')
    for (const how of ['try', 'try', 'reload', 'new tab']) {
      site.requested.length = 0
      if (how === 'try') await page.evaluate(() => window.dispatchEvent(new Event('online')))
      if (how === 'reload') await page.reload()
      if (how === 'new tab') await page.goto('about:blank').then(() => page.waitForTimeout(3000)).then(() => page.goto(site.url))
      await page.waitForTimeout(3500)
      log(browserName, { persistent, name, hold }, how, (await st()).slice(0, 9), logs(), site.requested.length)
    }
    if (persistent) await c.close()
    await site.stop()
  })
}
