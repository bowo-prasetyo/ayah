/** Writes the logo and icon files. Usage: npm run brand:build (needs `npx playwright install chromium`) */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { mark, socialPreview, SVG_FILES, tile } from './art.ts'

const write = (path: string, content: string | Buffer) => {
  writeFileSync(join(import.meta.dirname, '../..', path), content)
  console.log(path)
}

/** An .ico file that contains PNG images. */
function ico(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ size, png }, index) => {
    const entry = 6 + 16 * index
    header.writeUInt8(size, entry)
    header.writeUInt8(size, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...images.map(({ png }) => png)])
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const draw = async (svg: string, width: number, height = width) => {
    await page.setViewportSize({ width, height })
    await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`)
    return page.screenshot({ omitBackground: true })
  }

  for (const [path, svg] of Object.entries(SVG_FILES)) write(path, svg)
  write('public/icons/icon-192.png', await draw(mark, 192))
  write('public/icons/icon-512.png', await draw(mark, 512))
  write('public/icons/maskable-512.png', await draw(tile, 512))
  write('public/icons/apple-touch-icon.png', await draw(tile, 180))
  write('docs/brand/social-preview.png', await draw(socialPreview, 1280, 640))
  const images = []
  for (const size of [16, 32, 48]) images.push({ size, png: await draw(mark, size) })
  write('public/favicon.ico', ico(images))
} finally {
  await browser.close()
}
