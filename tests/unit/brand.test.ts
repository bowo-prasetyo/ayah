import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { SVG_FILES } from '../../scripts/generate-brand/art.ts'
import { COLORS } from '../../src/brand.ts'

const read = (path: string) => readFileSync(join(import.meta.dirname, '../..', path), 'utf8')

/** The light and dark value of every colour in the stylesheet. */
const tokens = new Map(
  [...read('src/styles.css').matchAll(/--([\w-]+): (?:light-dark\((#\w{6}), (#\w{6})\)|(#\w{6}));/g)].map(
    ([, name, light, dark, both]) => [name!, [light ?? both!, dark ?? both!] as const],
  ),
)

const luminance = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(color.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

test.each(Object.entries(SVG_FILES))('%s is up to date (npm run brand:build)', (path, svg) => {
  expect(read(path)).toBe(svg)
})

test('the logo files and the page use the same colours', () => {
  expect(tokens.get('logo-medallion')).toEqual([COLORS.indigo, COLORS.indigoOnDark])
  expect(tokens.get('logo-madda')![0]).toBe(COLORS.gold)
  expect(tokens.get('logo-alef')![0]).toBe(COLORS.paper)
  expect(tokens.get('text')).toEqual([COLORS.ink, COLORS.inkOnDark])
  expect(tokens.get('accent')![0]).toBe(COLORS.indigo)
  const themeColors = [...read('index.html').matchAll(/name="theme-color" content="(#\w{6})"/g)].map(([, color]) => color)
  expect(themeColors).toEqual(tokens.get('background'))
})

describe.each(['light', 'dark'])('in the %s theme', (theme) => {
  const color = (name: string) => tokens.get(name)![theme === 'light' ? 0 : 1]

  for (const background of ['background', 'surface', 'highlight']) {
    // Browser tests skip what is hidden from screen readers, such as the gold ayah numbers.
    test.each(['text', 'muted', 'accent', 'gold'])(`%s is readable on ${background}`, (name) => {
      expect(contrast(color(name), color(background))).toBeGreaterThanOrEqual(name === 'text' ? 7 : 4.5)
    })
  }
})
