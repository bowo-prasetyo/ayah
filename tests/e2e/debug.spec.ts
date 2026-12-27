import { test } from '@playwright/test'
const init = () => {
  const s = performance.now()
  const set = Storage.prototype.setItem
  let t = ''
  const say = (l: string) => { t += `${Math.round(performance.now() - s)} ${l} y${Math.round(scrollY)}; `; if (t.includes('scroll')) set.call(localStorage, 'dbg', t) }
  addEventListener('scroll', () => say('scroll'), true)
  for (const n of ['pagehide', 'beforeunload', 'unload']) addEventListener(n, () => say(n), true)
  document.addEventListener('visibilitychange', () => say('vis ' + document.visibilityState), true)
  Storage.prototype.setItem = function (k, v) { if (k === 'ayah:position') say('save ' + JSON.parse(v).ayah); set.call(this, k, v) }
}
for (let n = 0; n < 250; n++) test(`close ${n}`, async ({ page, context, browserName }) => {
  await page.addInitScript(init)
  await page.goto('./#/2')
  await page.locator('#ayah-286').waitFor()
  await page.evaluate(() => new Promise<void>((r) => { addEventListener('scroll', () => r(), { once: true }); document.querySelector('#ayah-100')!.scrollIntoView() }))
  await page.close({ runBeforeUnload: true })
  const later = await context.newPage()
  await later.goto('./#/')
  await later.waitForTimeout(700)
  await later.reload()
  const [p, d] = await later.evaluate(() => [localStorage.getItem('ayah:position'), localStorage.getItem('dbg')])
  console.log('DBG', browserName, p?.includes('100') ? 'OK' : `BAD ${p} | ${d}`)
})
