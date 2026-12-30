# Changelog

## 1.15.0 (December 2026)

- **Share a collection.** Each collection has a "Share" button, for a link or a file. Others get only its name and its ayahs. Your notes, bookmarks and everything else stay private.
- A shared collection is shown first, and is saved only if the reader adds it. Ayah says that it has not checked it.
- Known limits: later changes to a collection are not shared. On an iPhone, a link can open in Safari, which may store its data separately from Ayah on the home screen. Then use a file. This has not been tested on a real iPhone.

## 1.14.0 (December 2026)

- **Find ayahs by theme.** The new page "Themes" has the 322 headings of the subject index in a book of 1930, *The Meaning of the Glorious Koran*, translated by Marmaduke Pickthall. Each heading shows its ayahs. This is the selection of one book, not a complete list.
- The ayahs of a theme can be copied to a private collection, which you can change.
- Known limits: no person has reviewed the transcription of the index yet. Where the book says "and following", it does not say where the passage ends, so Ayah shows the first ayah. The book has no headings for some subjects, such as mercy, patience and knowledge.

## 1.13.1 (December 2026)

- Ticking or clearing a collection twice in quick succession no longer shows the wrong state for a moment. What was saved was already right.

## 1.13.0 (December 2026)

- **Download the statistics.** Each list under "Statistics" can be saved as a CSV file, for a spreadsheet or a program for statistics. The file has the whole list, and below it the way of counting, the version of Ayah, and the sources with their terms.

## 1.12.2 (December 2026)

- A translation is saved on your device only if you have chosen it or asked to save it. Before, one that you had removed could be saved again if its file was requested after the browser had stopped Ayah's background process.
- Known limit: a tab that is still open from version 1.12.0 or earlier can save a removed translation again. Reload such tabs.

## 1.12.1 (December 2026)

- A translation that you remove from your device is not saved again because of another open tab, or because it was just being downloaded.
- A change under "Display" now applies to all open tabs of Ayah. Before, another tab could store its old settings again.

## 1.12.0 (December 2026)

- **Choose which translations are saved for offline reading.** The Indonesian and Japanese translations are now saved only when you choose them under "Display". They stay saved until you remove them on the new page "Offline reading", where you can also save one without showing it.
- The first visit downloads about 1.1 MB less. The Arabic text, the word information and the English translation are still saved for everyone.
- If you have used Ayah before, the translations that are already saved on your device stay there.
- The bottom of the page says if a translation that you have chosen is not saved yet.

## 1.11.1 (December 2026)

- If a chosen translation cannot be loaded, search and the pages of the roots still show the others. In 1.11.0, they showed only an error. All pages now name the missing translation, and search says when it could not search one.
- The word information is not shown if it does not fit the text of an ayah.
- The texts about the license of the word information say that the original file names no version of the GNU General Public License.

## 1.11.0 (December 2026)

- **Compare translations.** Under "Display", you can now choose more than one translation. They are shown together below each ayah, each with the name of its language: side by side where there is room, otherwise below each other. The page of an ayah's words and the pages of the roots show them too.
- Search looks in all translations that you have chosen, and shows them all with each ayah that it finds. The words are marked in the translation in which they were found.
- If one translation cannot be loaded, the reader still shows the others.
- The translation that you had chosen before stays chosen.

## 1.10.0 (December 2026)

- **Japanese translation.** Choose "Japanese: Saeed Sato, QuranEnc.com" under "Display": the translation by Saeed Sato with 4,891 footnotes, as published by QuranEnc.com in version 1.0.13.
- When it is chosen, search finds Japanese words, also inside a sentence, where Japanese has no spaces. A word typed in kana does not find the same word in kanji.
- An ayah number can also be typed with full-width digits, such as ２：２５５.
- It is saved for offline reading too. The first visit downloads about 0.7 MB more.

## 1.9.0 (December 2026)

- **Indonesian translation.** Choose "Indonesia: Kemenag, QuranEnc.com" under "Display": a translation of the Ministry of Religious Affairs of Indonesia with 930 footnotes, as published by QuranEnc.com in version 1.0.1. It is not the Ministry's edition of 2019.
- Search looks in the translation that you have chosen, so you can now also search in Indonesian. If you have chosen none, it is the English one, as before.
- It is saved for offline reading too. The first visit downloads about 0.35 MB more.

## 1.8.0 (December 2026)

- **Statistics.** See how many ayahs, words and letters each surah and juz has, and which roots, words and letters are the most frequent. Open "Statistics" on the start page.
- Words are counted in four ways: by root, by dictionary form, as they are written, and in modern spelling. Each list explains how it is counted, because other books and websites can count differently.
- It also works offline, and needs no further download.

## 1.7.0 (December 2026)

- **Words and roots.** Below every ayah, "Words" opens a page where you can tap each word to see its grammar, its dictionary form and its root.
- The page of a root shows all ayahs with its words, and the different words that are formed from it. You can find a root on the page "Roots", which "Search" links to.
- The information comes from the Quranic Arabic Corpus by Kais Dukes, University of Leeds. According to its authors, about 99% of it is correct, so it can contain mistakes. There are no meanings of single words, because no source was found that may be used freely.
- It also works offline. The first visit downloads about 0.4 MB more.

## 1.6.0 (December 2026)

- **Your reading plan and what you memorize are now part of an exported notebook.** You can keep a copy of them, and move them to another device. Open "Notes", then "Export to a file".
- They show on which days you read and revised. You can leave them out, for example of a file that others will see.
- An import adds passages, and keeps the one that was revised last. If the file has another reading plan, you choose which one to keep.
- Files exported by earlier versions can still be imported. Files exported by this version need version 1.6.0 or later.

## 1.5.0 (December 2026)

- **Memorizing.** Choose some ayahs, let Ayah hide words, and show them again one by one, ayah by ayah, or by tapping. Open "Memorize" on the start page or at the top of a surah.
- Keep a passage in your list, and choose when you want to revise it again. The start page tells you how many passages are ready.
- The list is saved only in your browser. It is not part of an exported notebook.

## 1.4.0 (December 2026)

- **Reading plans.** Choose how much you want to read every day: juz, hizb, pages or surahs, from any place. One juz a day completes the Qur'an in 30 days. Open "Reading plan" on the start page.
- You mark each portion as read, on the plan's page or at its end in the text. Ayah shows your progress, and remembers where you stopped inside a portion. A missed day only moves the last day.
- The plan is saved only in your browser. It is not part of an exported notebook.
- Fixed: the warning that a journal entry was changed or deleted in another tab could disappear at once.

## 1.3.2 (December 2026)

- Fixed: a note or journal entry that you had not saved yet was lost when the phone closed the browser in the background, for example while you used another app. It is now kept on the device until you save or cancel it, and the start page reminds you of it.
- Fixed: on phones, the last word could be missing from such an unfinished text.

## 1.3.1 (December 2026)

- Fixed: when the start page stayed open while you read in another tab, "Continue reading" still led to the earlier place.

## 1.3.0 (December 2026)

- **Study journal.** Write down what you learn, day by day: open "Notes", then "Journal". The number of an ayah in your text, such as 2:255, becomes a link. A number that is a time, such as 12:30, can become one too.
- The journal is saved only in your browser, like your notes, and is part of an export. Files from earlier versions can still be imported. Earlier versions of Ayah cannot import the new files, and say so.
- If Ayah is open in several tabs while it is updated, reload the other tabs. Until then, they cannot save bookmarks or notes.
- Fixed: on a first visit, Ayah could say that a new version was ready although there was none. This was seen in a test with Safari's engine, on a busy machine.

## 1.2.0 (December 2026)

- Collections: under every ayah, "Collections" puts it into one or more collections of your own, such as "Patience" or "To memorize". They also serve as tags. "Bookmarks and notes" shows one collection or everything, and there you can rename or delete a collection.
- Collections are part of an export. Files from earlier versions can still be imported. Earlier versions of Ayah cannot import the new files, and say so.

## 1.1.0 (December 2026)

- **Read by juz and hizb.** The start page has a new list of the 30 juz, with links to their 60 hizb and to every quarter of a hizb. It shows the ayah and the page where each juz begins.
- While reading, the line at the bottom shows the juz and hizb beside the page number, and a line in the text shows where a new juz or hizb begins.
- The divisions come from Tanzil's table, with one correction: the second quarter of hizb 27 begins at 15:49, not 15:50. Both Tanzil's text and the King Fahd Complex's text have the sign ۞ at 15:49. See [what was compared](docs/data-sources/textual-verification.md#juz-and-hizb).
- Known limit: a juz, hizb or quarter that begins with a new surah has no sign in the text, so its start could not be confirmed in this way. Printed Mushafs can differ.

## 1.0.3 (December 2026)

- A pause sign or sajdah sign now always stays on the line of the word before it. Until now, it could begin the next line: on a phone, this happened to 22 of the 471 pause signs in surah 2. The text itself is unchanged.

## 1.0.2 (December 2026)

A new font for the Qur'an text, in which the marks are easier to tell apart. The text itself is unchanged.

- The text is now set in Scheherazade New instead of Amiri Quran. **Marks clearly overlap in 11 of the 6,236 ayahs, instead of 1,688.** The words in 2:72 and 12:11, listed under 1.0.1, are now drawn clearly.
- Pause signs stand beside the end of the word, no longer high above it. The sign at the end of an ayah has a different shape.
- Lines hold fewer words, so some ayahs take one line more.
- Known limits: in 34:23, a kasra touches the tail of the next letter. In 17:7, the marks of one word are more crowded than before. See [what was measured](docs/data-sources/textual-verification.md#how-ayah-draws-the-text).

The other limits listed under 1.0.0 still apply.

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
