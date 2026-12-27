# Changelog

## 1.0.1 (December 2026)

Corrects how the comparison of the Arabic text is described. The text itself is unchanged.

- Version 1.0.0 said that letters, vowels and word boundaries match in all ayahs once differences in encoding are set aside. That was too broad. **6,231 of 6,236 ayahs match under the general comparison rules. Five have individually recorded differences:** three in code points (2:72, 11:41, 12:11), one in word spacing (15:7), and one in font rendering (17:7). None was judged to change the wording, but a qualified reader has not confirmed this yet.
- The record now keeps the kind of a difference apart from its review status, and counts none of the five as a match. The comparison rules are the same as before.
- New known limit: in 2:72 and 12:11, the font draws some marks too close together or on top of each other.

The other limits listed under 1.0.0 still apply.

## 1.0.0 (December 2026)

The first public release. Open it at <https://bowo-prasetyo.github.io/ayah/>.

### What you can do

- **Read** the complete Arabic text, 114 surahs and 6,236 ayahs, in the transmission of Hafs 'an Asim.
- **Go to** a surah, an ayah, or a page of the 604-page Medina Mushaf, and continue where you stopped.
- **Show an English translation** below each ayah: Marmaduke Pickthall, first edition, 1930.
- **Search** in Arabic, also in modern spelling and without vowel signs, and in English. Results can be limited to a surah or a juz.
- **Keep bookmarks and private notes**, and export them to a file or import them.
- **Keep a reading history**, only if you start it.
- **Choose** a light or dark theme, the size of the Arabic text, and its line spacing.
- **Read offline** after the first complete visit, and install Ayah like an app.

There are no accounts, ads or tracking. Everything you save stays on your device.

### Known limits

Not yet reviewed by a qualified person:

- **The Arabic text** is Tanzil's, unchanged. (The next two sentences are corrected in 1.0.1.) In a comparison with the King Fahd Complex's official text, letters, vowels and word boundaries match in all ayahs once differences in computer encoding are set aside. Five of those differences, among them one in 17:7, were judged one by one and have not been confirmed by someone qualified in Qur'anic orthography. The same is true of the comparison rules and of how the font draws the text. Pause marks differ in 326 ayahs. See [the full comparison](docs/data-sources/textual-verification.md).
- **The translation** was transcribed for Ayah from scans of the printed book. No person who knows it has reviewed the transcription. See [how it was made and checked](public/data/translations/en/pickthall-1930/README.md).

Not yet tested:

- **Real phones.** Ayah is tested automatically in Chromium, Firefox and WebKit (the engine of Safari), not on a real iPhone or Android phone. The speed of search has not been measured on a slow phone.

Good to know:

- Page numbers follow the King Fahd Complex's Hafs text 3.0. Printed Mushafs can differ. Two of the 604 page starts were compared with a printed copy.
- There is no direct navigation by juz or hizb yet.
- The application itself is in English only.
- Bookmarks and notes are not encrypted, and browsers can delete them. Export them regularly.

If you find a mistake, please [report it](https://github.com/bowo-prasetyo/ayah/issues).
