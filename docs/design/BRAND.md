# Ayah brand guide

## Idea

*Ayah* means both "verse" and "sign". In a Mushaf, a small medallion ends every ayah and holds its number. Ayah's mark is that medallion, with the letter آ, which begins the word آية, where the number would be.

The design follows the project's principles: the Qur'an comes first, the interface is calm, and nothing in it claims religious authority. The mark therefore contains no text from the Qur'an, and no mosque, crescent, or eight-pointed star.

## Logo

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../brand/logo-on-dark.svg" />
  <img src="../brand/logo.svg" alt="The Ayah logo: a blue medallion with the letter alef with madda, then the name in Latin and Arabic script" height="96" />
</picture>

| File | Use |
|---|---|
| `docs/brand/logo.svg`, `logo-on-dark.svg` | Mark and name, on light and on dark backgrounds |
| `docs/brand/mark.svg` | Mark alone, where the name is nearby or space is short |
| `docs/brand/social-preview.png` | Links to the repository. GitHub has no copy of its own: after a change, upload it in the repository's settings, under Social preview |
| `public/icons/icon.svg`, `public/favicon.ico` | Browser tabs. The SVG becomes lighter on dark tabs |
| `public/icons/icon-*.png` | Installed application |
| `public/icons/maskable-512.png`, `apple-touch-icon.png` | Home screens, which cut the icon into their own shape |

- Leave space around the logo of at least a quarter of the medallion's height.
- Do not show the mark smaller than 16 pixels, or the logo with the name lower than 24.
- Do not recolour, rotate, mirror, or outline it. The letter must stay readable as آ.
- Do not use the medallion as decoration in the reader, where it could be taken for part of the text.

The drawing is in `src/brand.ts`. After changing it, run `npm run brand:build`, which writes all the files above. A test fails if an SVG file is out of date.

## Colours

Ink, paper, and gold are the materials of illuminated Mushafs, where deep blue and gold often appear together. Indigo is also a traditional dye in Indonesia and Japan, two of the communities Ayah is made for.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#fcfbf8` | `#12151e` | Page. Paper rather than pure white, for long reading |
| `--surface` | `#f0f1f6` | `#1d2230` | Messages and hovered rows |
| `--highlight` | `#faf1dc` | `#2b2517` | The selected ayah, and the link to continue reading |
| `--text` | `#1a1e2b` | `#e8e5dd` | The Qur'an text and all other text |
| `--muted` | `#565b6e` | `#a7abba` | Secondary text, borders of controls |
| `--line` | `#dcdde4` | `#2f3547` | Dividers |
| `--accent` | `#23407e` | `#a9bff2` | Links, buttons, focus |
| `--gold` | `#85590c` | `#dfb765` | The marker that ends an ayah |

The logo has fixed colours: a medallion in `#23407e` (`#3f60b1` on dark), the upper stroke in `#e3b04f`, and the lower stroke in `#fcfbf8`.

**Blue is for actions, gold for a place in the text.** Do not use gold for buttons, or for decoration. Later features that mark a place, such as bookmarks, can use it.

The Qur'an text itself always has the plain text colour. Tests require a contrast of at least 7:1 for text and 4.5:1 for the other text colours, on all three backgrounds in both themes.

## Type

- **Qur'an text:** Scheherazade New.
- **Interface:** the font of the device, so that nothing extra is downloaded and every language is covered.
- **Logo:** outlines of Amiri Bold, a Naskh typeface like that of the text. Do not set other text in it.
