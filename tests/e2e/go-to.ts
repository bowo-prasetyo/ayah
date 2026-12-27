import type { Page } from '@playwright/test'

/**
 * Types the number of an ayah or a page like a person. With fill(), everything happens within milliseconds. Firefox then scrolls
 * to the field after the ayah has been opened, and the ayah is out of view again.
 */
async function goTo(page: Page, label: 'Ayah' | 'Page', number: number) {
  const field = page.getByLabel(label, { exact: true })
  await field.click()
  await field.press('ControlOrMeta+a')
  await field.pressSequentially(String(number), { delay: 50 })
  await field.press('Enter')
}

export const goToAyah = (page: Page, ayah: number) => goTo(page, 'Ayah', ayah)
export const goToPage = (page: Page, number: number) => goTo(page, 'Page', number)
