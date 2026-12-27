import { test } from '@playwright/test'
const log = (...a: unknown[]) => console.log('DBG', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))
const init = () => {
  const s = performance.now()
  const set = Storage.prototype.setItem
  let t = ''
  const say = (l: string) => { t += `${Math.round(performance.now() - s)} ${l} y${Math.round(scrollY)}; `; try { if (t.includes('scroll')) set.call(localStorage, 'dbg', t) } catch (e) { t += String(e) } }
  addEventListener('scroll', () => say('scroll'), true)
  for (const n of ['pagehide', 'beforeunload', 'unload']) addEventListener(n, () => say(n), true)
  document.addEventListener('visibilitychange', () => say('vis ' + document.visibilityState), true)
  Storage.prototype.setItem = function (k, v) { if (k === 'ayah:position') say('save ' + JSON.parse(v).ayah); try { set.call(this, k, v) } catch (e) { say('ERR ' + e); throw e } }
}
for (let n = 0; n < 10; n++) test(`close ${n}`, async ({ page, context, browserName }) => {
  await page.addInitScript(init)
  await page.goto('./#/2')
  await page.locator('#ayah-286').waitFor()
  await page.evaluate(() => new Promise<void>((r) => { addEventListener('scroll', () => r(), { once: true }); document.querySelector('#ayah-100')!.scrollIntoView() }))
  const closed = n % 2 ? page.waitForEvent('close') : null
  await page.close({ runBeforeUnload: true })
  await closed
  const later = await context.newPage()
  await later.goto('./#/')
  const link = await later.getByRole('link', { name: 'Continue reading' }).innerText().catch(() => 'none')
  const got = [] as unknown[]
  for (let i = 0; i < 3; i++) { got.push(await later.evaluate(() => [localStorage.getItem('ayah:position'), localStorage.getItem('dbg')])); await later.waitForTimeout(400) }
  log(browserName, 'close', n, !!closed, link, got[0], String(got[2]) === String(got[0]) ? 'same later' : got[2])
})
