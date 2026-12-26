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

/** The picture that GitHub and others show with a link to the repository, 1280 by 640 pixels. */
export const socialPreview = svg(
  '0 0 1280 640',
  `<path fill="${indigo}" d="M0 0h1280v640H0z"/>` +
    `<g transform="translate(71 112) scale(6.5)"><path fill="none" stroke="${gold}" stroke-width="1.2" d="${MEDALLION}"/>${letter}</g>` +
    `<path fill="${paper}" transform="translate(271 144) scale(3.8)" d="${WORD}${ARABIC_WORD}"/>` +
    `<g fill="${paper}" font-family="system-ui, sans-serif">` +
    `<text x="551" y="446" font-size="38" font-weight="600">A free, open-source Qur’an reader</text>` +
    `<text x="551" y="502" font-size="30">Works offline. No accounts, ads or tracking.</text></g>`,
)

/** Files that are written as they are. The others are drawn from these by a browser. */
export const SVG_FILES: Readonly<Record<string, string>> = {
  'public/icons/icon.svg': favicon,
  'docs/brand/mark.svg': mark,
  'docs/brand/logo.svg': logo(false),
  'docs/brand/logo-on-dark.svg': logo(true),
}
