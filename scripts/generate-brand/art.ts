import { ALEF, ARABIC_WORD, ARABIC_WORD_END, COLORS, MADDA, MEDALLION, WORD } from '../../src/brand.ts'

const { indigo, indigoOnDark, gold, paper, ink, inkOnDark } = COLORS

const svg = (viewBox: string, content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${content}</svg>\n`

const letter = `<path fill="${gold}" d="${MADDA}"/><path fill="${paper}" d="${ALEF}"/>`

/** The medallion alone. */
export const mark = svg('0 0 64 64', `<path fill="${indigo}" d="${MEDALLION}"/>${letter}`)

/** The mark for browser tabs, which can be dark. */
export const favicon = svg(
  '0 0 64 64',
  `<style>.m{fill:${indigo}}@media(prefers-color-scheme:dark){.m{fill:${indigoOnDark}}}</style>` +
    `<path class="m" d="${MEDALLION}"/>${letter}`,
)

/**
 * The mark for home screens, which cut icons into their own shape. It fills the square, and the
 * medallion stays inside the circle of 80% that no shape cuts off.
 */
export const tile = svg(
  '-12 -12 88 88',
  `<path fill="${indigo}" d="M-12-12h88v88h-88z"/>` +
    `<path fill="none" stroke="${gold}" stroke-width="1.6" d="${MEDALLION}"/>${letter}`,
)

/** The mark with the name in Latin and Arabic script. */
export const logo = (onDark: boolean) =>
  svg(
    `0 0 ${ARABIC_WORD_END} 64`,
    `<path fill="${onDark ? indigoOnDark : indigo}" d="${MEDALLION}"/>${letter}` +
      `<path fill="${onDark ? inkOnDark : ink}" d="${WORD}${ARABIC_WORD}"/>`,
  )

/** Files that are written as they are. The others are drawn from these by a browser. */
export const SVG_FILES: Readonly<Record<string, string>> = {
  'public/icons/icon.svg': favicon,
  'docs/brand/mark.svg': mark,
  'docs/brand/logo.svg': logo(false),
  'docs/brand/logo-on-dark.svg': logo(true),
}
