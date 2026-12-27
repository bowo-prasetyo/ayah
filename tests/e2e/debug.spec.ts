import { test } from '@playwright/test'
const log = (...a: unknown[]) => console.log('DBG', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))
const init = () => {
  const w = window as unknown as { t: unknown[]; say: (l: string) => void }
  w.t = []
  const s = performance.now()
  w.say = (l) => {
    const li = document.querySelectorAll('.ayahs > li')
    const h = document.querySelector<HTMLElement>('.site-header')
    if (li.length) w.t.push([l, Math.round(performance.now() - s), 'y', scrollY, 'dy', document.documentElement.scrollTop, 'h', h!.offsetHeight, h!.getBoundingClientRect().top, '1', li[0]!.getBoundingClientRect().top, '7', li[6]!.getBoundingClientRect().top, '100', li[99]?.getBoundingClientRect().top])
  }
  addEventListener('scroll', () => w.say('scroll'))
  addEventListener('pagehide', () => { w.say('pagehide'); localStorage.setItem('dbg', JSON.stringify(w.t.slice(-6))) })
  const set = Storage.prototype.setItem
  Storage.prototype.setItem = function (k, v) { if (k === 'ayah:position') w.say('save ' + v); set.call(this, k, v) }
}
for (let n = 0; n < 3; n++) {
  test(`go ${n}`, async ({ page, browserName }) => {
    await page.addInitScript(init)
    await page.goto('./#/2/20')
    await page.locator('#ayah-20:focus').waitFor()
    await page.locator('#ayah-100').evaluate((a) => a.scrollIntoView())
    await page.waitForTimeout(300)
    await page.reload()
    await page.locator('#ayah-286').waitFor()
    await page.waitForTimeout(300)
    await page.getByRole('link', { name: 'Notes', exact: true }).click()
    await page.getByRole('heading', { name: 'Bookmarks and notes' }).waitFor()
    await page.goBack()
    await page.locator('#ayah-286').waitFor()
    await page.evaluate(() => { (window as any).t.length = 0; (window as any).say('back') })
    await page.getByLabel('Ayah', { exact: true }).fill('7')
    await page.keyboard.press('Enter')
    await page.locator('#ayah-7:focus').waitFor()
    for (let i = 0; i < 4; i++) { await page.evaluate(() => (window as any).say('look')); await page.waitForTimeout(i * 30) }
    log(browserName, 'go', n, await page.evaluate(() => (window as any).t))
  })
  test(`close ${n}`, async ({ page, context, browserName }) => {
    await page.addInitScript(init)
    await page.goto('./#/2')
    await page.locator('#ayah-286').waitFor()
    await page.evaluate(() => new Promise<void>((r) => { addEventListener('scroll', () => r(), { once: true }); document.querySelector('#ayah-100')!.scrollIntoView() }))
    await page.close({ runBeforeUnload: true })
    const later = await context.newPage()
    await later.goto('./#/')
    for (let i = 0; i < 3; i++) { log(browserName, 'close', n, i, await later.evaluate(() => [localStorage.getItem('ayah:position'), localStorage.getItem('dbg')])); await later.waitForTimeout(500) }
  })
}
