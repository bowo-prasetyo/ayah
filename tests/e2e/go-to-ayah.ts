import type { Page } from '@playwright/test'

/**
 * Types an ayah number like a person. With fill(), everything happens within milliseconds. Firefox then scrolls
 * to the field after the ayah has been opened, and the ayah is out of view again.
 */
export async function goToAyah(page: Page, ayah: number) {
  const field = page.getByLabel('Ayah', { exact: true })
  await field.click()
  await field.press('ControlOrMeta+a')
  await field.pressSequentially(String(ayah), { delay: 50 })
  await field.press('Enter')
}
