<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-on-dark.svg" />
    <img src="docs/brand/logo.svg" alt="Ayah (آية)" height="72" />
  </picture>
</h1>

An open-source Qur'an study environment that runs entirely in the browser and is designed to be offline-first.

Read the complete Qur'an by surah, juz, hizb, ayah or page of the Medina Mushaf, with optional English, Indonesian and Japanese translations, one at a time or together. Ayah has search in Arabic and in the translations, the grammar and root of every word, statistics with the way they are counted, themes from the subject index of a book of 1930, light and dark colours and text settings, private bookmarks, notes, collections that can be shared and a study journal, help with memorizing, optional reading plans, an export and import of all these, an optional reading history, and offline reading. It has no accounts, ads or tracking.

**Open it at <https://bowo-prasetyo.github.io/ayah/>.** The [changelog](CHANGELOG.md) lists what is new and the known limits. See the [design document](docs/design/SOFTWARE_DESIGN.md) and the [brand guide](docs/design/BRAND.md).

| Property | Status |
|---|---|
| Client-only, with no application server | Implemented |
| No external application API | Implemented |
| Works offline | Implemented for everything the reader does, after the first complete visit. Tested in Chromium, Firefox and WebKit (the engine of Safari), not yet on real devices |
| Offline-first | Implemented for every feature so far. Later features must meet the same requirement |

Every change to `main` that passes the tests is published at <https://bowo-prasetyo.github.io/ayah/>.

## Development

Requires Node.js 22.18 or later.

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start the development server |
| `npm run build` | Build the website into `dist/` |
| `npm run data:build` | Generate the data files from the original datasets and the translation |
| `npm run data:check` | Verify that the generated files are up to date |
| `npm run data:updates` | Ask QuranEnc.com whether the Indonesian and Japanese translations have a newer version (before every release) |
| `npm test` | Run the tests, including validation of the Qur'an text |
| `npm run test:e2e` | Build the website and test it in a browser (first run `npx playwright install chromium`) |
| `npm run test:e2e:firefox`, `npm run test:e2e:webkit` | The same tests in Firefox and in WebKit, the engine of Safari (install `firefox` or `webkit` first) |
| `npm run data:verify-reference -- <file>` | Repeat the comparison with the King Fahd Complex text |
| `npm run brand:build` | Generate the logo and icon files from `src/brand.ts` (needs the browser above) |
| `npm run typecheck` | Check types |

## Qur'an data

The text is Tanzil's Uthmani text, in the transmission of Hafs 'an Asim with Kufan ayah numbering (6,236 ayahs). Other canonical readings and numbering systems exist, so a difference from another Mushaf is not in itself an error. The text has been [compared with the King Fahd Complex's official text](docs/data-sources/textual-verification.md).

- `public/data/quran/source/` holds the original Tanzil files. **Never edit them.** Their checksums are recorded in `public/data/quran/manifest.json`, and generation stops if they do not match.
- Everything in `surahs/` and `search/`, plus `metadata.json`, `pages.json`, `divisions.json` and `checksums.json`, is generated. Do not edit these files by hand.
- Do not apply Unicode normalization to any of this data. It would change the order of the Arabic marks.

## Translation data

`public/data/translations/en/pickthall-1930/` holds Marmaduke Pickthall's English translation, transcribed from the first edition of 1930. Readers can choose it under “Display”. Its [README](public/data/translations/en/pickthall-1930/README.md) describes the method, its limits, and the rights. A person who knows the translation has not reviewed it yet.

`public/data/translations/id/quranenc-indonesian-affairs/` holds an Indonesian translation of the Ministry of Religious Affairs, from [QuranEnc.com](https://quranenc.com/en/browse/indonesian_affairs). `public/data/translations/ja/quranenc-saeed-sato/` holds the Japanese translation by Saeed Sato from the same publisher. They must not be changed, and must be kept up to date: `npm run data:updates` tells whether there is a newer version. The README in each folder has the terms. These two are saved for offline reading only when the reader wants them.

## Subject index

`public/data/themes/pickthall-1930-index/` holds the subject index of the same book, with 1,424 references from subjects to ayahs. The page "Themes" shows it. Its [README](public/data/themes/pickthall-1930-index/README.md) describes how it was transcribed and checked. No person has reviewed it yet.

## Citing Ayah

If you use Ayah or its statistics in a publication, please cite it with the version that you used. [CITATION.cff](CITATION.cff) has the reference; GitHub shows it under "Cite this repository". Two versions are archived on Zenodo with their statistics: 1.15.0 at [doi.org/10.5281/zenodo.25821589](https://doi.org/10.5281/zenodo.25821589) and 1.13.0 at [doi.org/10.5281/zenodo.25779291](https://doi.org/10.5281/zenodo.25779291). The counts are the same in both. The archives leave out the Indonesian and Japanese translations, because they cannot be kept up to date as the terms of the translations ask. Please also cite the Tanzil Project for the text and the Quranic Arabic Corpus for roots, dictionary forms and the division into words. If you use a translation or the subject index, please cite that too: Pickthall's book is in the same file, and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) names the publisher and version of the Indonesian and Japanese translations. The files from "Download as CSV" name their version and sources.

## License

The source code is available under the [MIT License](LICENSE). The Qur'an text and other datasets have their own terms, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
