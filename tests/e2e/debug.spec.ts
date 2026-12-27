import { test } from '@playwright/test'
const log = (...a: unknown[]) => console.log('DBG', ...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))
for (const mode of ['test', 'human', 'fast human']) for (let n = 0; n < 12; n++) test(`${mode} ${n}`, async ({ page, browserName }) => {
  await page.goto('./#/2')
  await page.locator('#ayah-286').waitFor()
  await page.evaluate(() => {
    const w = window as any; w.t = ''; const s = performance.now()
    const say = (l: string) => (w.t += `${Math.round(performance.now() - s)} ${l} y${Math.round(scrollY)}; `)
    say('start')
    addEventListener('scroll', () => say('scroll'))
    addEventListener('keydown', (e) => say('key ' + e.key), true)
    addEventListener('focusin', (e) => say('focus ' + (e.target as Element).id))
    const f = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (...a) { f.apply(this, a); say('into ' + this.id) }
  })
  const input = page.getByLabel('Ayah', { exact: true })
  if (mode === 'test') await input.fill('282')
  else {
    await input.click()
    await page.waitForTimeout(mode === 'human' ? 300 : 60)
    await page.keyboard.type('282', { delay: mode === 'human' ? 80 : 15 })
  }
  if (mode === 'human') await page.waitForTimeout(80)
  await page.keyboard.press('Enter')
  await page.locator('#ayah-282:focus').waitFor()
  await page.waitForTimeout(600)
  const y = await page.evaluate(() => scrollY)
  log(browserName, mode, n, y > 10000 ? 'OK' : 'BAD', await page.evaluate(() => (window as any).t))
})
