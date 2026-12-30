# Ayah — Software Design Document
## An Open-Source, Offline-First Qur'an Study Environment

**Document status:** Implemented for the first release (Section 19); a proposal for everything after it  
**Project name:** Ayah (آية)  
**Project type:** Open-source web application  
**Architecture:** Client-only, serverless, offline-first  
**Deployment:** Static website / Progressive Web Application (PWA)  
**Proposed frontend:** Vue 3 + TypeScript  
**Application license:** MIT  
**Version:** 1.15.0  
**Date:** December 2026

---

# 1. Executive Summary

Ayah (آية) is an open-source, browser-based Qur'an study environment designed to help people read, understand, explore, and study the Qur'an.

Unlike conventional online Qur'an applications, Ayah will operate entirely on the client side. It will not require an application server, user accounts, cloud databases, authentication services, or external APIs.

The application will provide:

1. A beautiful and accessible Qur'an reader.
2. An Arabic word-by-word linguistic explorer.
3. A multilingual Qur'an search engine.
4. A comparative translation interface.
5. A thematic exploration environment.
6. A private personal study notebook.
7. Qur'an statistics and visualizations.
8. Memorization assistance (Hifz).
9. Personal reading plans.

The project will prioritize textual integrity, source attribution, privacy, accessibility, and long-term sustainability.

These capabilities will not arrive together. The first release is limited to an offline reader, one translation, search, and a private notebook (see Section 19). Ayah should distinguish itself from existing Qur'an readers as a private, offline study notebook with transparent sources and strong Indonesian and Japanese support.

## 1.1 Vision

Create a freely accessible, open-source digital environment that combines the experience of reading a Mushaf, exploring Arabic linguistics, and conducting personal Qur'an study.

## 1.2 Guiding Principles

- **Qur'an first:** The application must never distract from the primary purpose of reading and studying the Qur'an.
- **Textual integrity:** The original Arabic text must be preserved faithfully.
- **Open source:** Application source code must be publicly available.
- **Client-only:** No application backend or server-side processing.
- **Offline-first:** Core functionality must work without an internet connection.
- **Privacy:** Personal notes and reading activities remain on the user's device.
- **Transparency:** Every translation, annotation, and external dataset must have identifiable provenance.
- **No artificial authority:** The application must not present automatically generated interpretations as authoritative religious explanations.

---

# 2. Scope and Non-Goals

## 2.1 In Scope

The project will implement:

- Qur'an reading and navigation.
- Arabic text rendering.
- Multilingual translations.
- Local full-text search.
- Arabic linguistic exploration.
- Translation comparison.
- Thematic browsing.
- Personal bookmarks and notes.
- Memorization assistance.
- Reading plans.
- Statistical exploration.
- Offline operation.
- Data import and export.

## 2.2 Non-Goals

The initial project will not implement:

- User registration or authentication.
- Cloud synchronization.
- Server-side APIs.
- Online databases.
- Social networking.
- User-generated public commentary.
- AI-generated tafsir.
- Automated religious rulings (fatwas).
- Online payment or subscription systems.
- Advertising, paid features, or sponsorship.
- Streaming audio services.

Audio playback may be considered later using locally bundled or user-imported audio files, subject to their respective licenses.

---

# 3. Target Users

Ayah is intended for:

1. Muslims who regularly read the Qur'an.
2. People learning Arabic through the Qur'an.
3. Students studying Qur'anic linguistics.
4. Researchers conducting computational Qur'an studies.
5. People comparing translations.
6. Educators preparing Qur'an study materials.
7. Anyone interested in understanding the Qur'an.

The interface should accommodate beginners as well as advanced readers and researchers.

---

# 4. Functional Requirements

## 4.1 Qur'an Reader

**Priority: P0 — Essential**

The Qur'an Reader is the primary application interface.

### Features

- Display all 114 surahs and 6,236 ayahs.
- Display the original Arabic Uthmani text.
- Support surah and ayah navigation.
- Navigate by juz, hizb, and quarter of a hizb, and display the current juz and hizb. (Other divisions, such as manzil and ruku, are not implemented.)
- Navigate by page of the 604-page Medina Mushaf, and display the current page number.
- Display surah information.
- Display ayah numbering.
- Support adjustable Arabic font sizes.
- Support adjustable line spacing.
- Support light and dark themes.
- Support right-to-left Arabic rendering.
- Display translations alongside Arabic text.
- Bookmark individual ayahs.
- Resume the previous reading position.

### Reading Tradition

The Qur'an is transmitted in several canonical readings, and there are several established systems for numbering its ayahs. Ayah's text follows one of each:

| Property | Value |
|---|---|
| Qira'ah (canonical reading) | Asim |
| Riwayah (transmission) | Hafs 'an Asim |
| Orthography for display | Uthmani |
| Orthography for search | Imla'i (modern spelling) |
| Ayah numbering | Kufan, 6,236 ayahs |
| Page numbering | Medina Mushaf, 604 pages, as in the King Fahd Complex's Hafs text 3.0 |

Tanzil states that its text is based on the Medina Mushaf in the narration of Hafs. The numbering system is identified from the transmission and the ayah count, since Tanzil does not name it.

The application must state the reading tradition wherever it describes the text. It must explain that other readings and numbering systems exist, and that a difference from another Mushaf is not in itself an error. Every Qur'an text dataset must declare its reading tradition in the manifest.

### Textual Requirements

The Arabic text must be treated as an immutable source dataset.

The application must not:

- Rewrite Arabic words.
- Automatically normalize the stored original text.
- Remove diacritics from the original dataset.
- Modify verse boundaries.
- Automatically correct or replace source text.

Any search normalization must operate on a separate derived representation.

The original source data must remain independently accessible.

### Basmalah Handling

Tanzil's text formats place the basmalah at the start of ayah 1 in 112 surahs. The exceptions are Al-Fatihah, where it is ayah 1 itself, and At-Tawbah, which has none.

The reader may display this basmalah as a separate line above ayah 1, but only as a presentation decision. The boundary must be recorded in derived data, and the stored text must not be altered.

### Page Navigation

Page boundaries are not universal, even among 604-page editions of the Medina Mushaf. Tanzil's page metadata and the King Fahd Complex's Hafs text 3.0 start 25 pages at different ayahs. Page numbers must therefore be presented with their source, because readers who memorize by page depend on them.

Ayah follows the King Fahd Complex's Hafs text 3.0. Two page starts were read in a printed Mushaf: Al-Hijr begins on page 262, and page 586 begins with the end of 'Abasa. The second distinguishes this layout from Tanzil's. The Complex's file does not state which printing it follows, so Ayah names the source and makes no claim about a year.

Page navigation identifies which ayahs belong to each Mushaf page. It does not reproduce the printed line layout, which would require additional fonts and layout data and is outside the initial scope.

**Status:** Implemented. A reader can open any page from the list of surahs and in the reader. The text shows where each page begins, and the page being read stays at the bottom of the screen. The page numbers are generated from Tanzil's metadata and the 25 recorded differences, and must have the digest that was taken from the Complex's file. If they cannot be loaded, the text is shown without them.

## 4.2 Word Explorer

**Priority: P1 — High**

Word Explorer allows users to investigate individual Arabic words.

### Features

- Click or select an Arabic word.
- Display transliteration.
- Display available meanings.
- Display Arabic root.
- Display part of speech.
- Display morphological information.
- Display grammatical information when available.
- Show other occurrences of the same root.
- Navigate to other ayahs containing related words.

### Example

Investigate the root:

ر ح م

Explore related forms:

- الرَّحْمَٰن — Ar-Rahman
- الرَّحِيم — Ar-Rahim
- رَحْمَة — Rahmah

The application must distinguish lexical relationships from contextual meanings. A shared root does not necessarily imply identical meaning in every occurrence.

All linguistic information must identify its source and annotation version.

### Data

Roots, dictionary forms and grammar come from the Quranic Arabic Corpus, version 0.4. [Sources for word data](../data-sources/word-data.md) records the search for sources, the terms, and the comparison with Tanzil's text. No usable source was found for word meanings or transliteration, so they are left out. A field without a source is never filled in another way.

### How Word Explorer works

**Status:** Implemented in version 1.7.0, without meanings and transliteration.

- Every ayah has a link "Words". It opens a page with this ayah, where each word can be chosen. The normal reader stays simple, and scrolling cannot choose a word by accident. Each word has its own address.
- For each part of a word, such as an article, a stem or a pronoun, the page shows the part itself in Tanzil's text, its grammar, and its dictionary form and root if it has them. The names are those of the corpus's documentation. What the corpus leaves unmarked because it is usual (first form, indicative) is shown too.
- The page of a root lists its dictionary forms and all ayahs with its words, which are marked. It says that a shared root does not always mean the same meaning. A list of all roots can be searched, with or without spaces and hamza.
- Tanzil's text is not changed. The data only says how many characters belong to each part.
- Every page with this information names the corpus and its version, links to it, and says that it can contain mistakes.
- The data is one file, which is saved for offline reading. It is loaded only when one of these pages is opened.

## 4.3 Qur'an Search Engine

**Priority: P0 — Essential**

The search engine must operate entirely within the browser.

**Status:** Implemented for Arabic and for the English, Indonesian and Japanese translations, with filters by surah and juz. An ayah number such as 2:255 leads to that ayah. Response times on a real low-end phone have not been measured yet.

### Search capabilities

- Arabic text search.
- Arabic search without diacritics.
- Exact phrase search.
- Partial word search.
- English translation search.
- Indonesian translation search.
- Japanese translation search.
- Surah filtering.
- Juz filtering.
- Ayah filtering.

### Search architecture

**Display text and search text are separate datasets.** The reader displays Tanzil Uthmani. Arabic search uses Tanzil Simple Clean, which follows the modern spelling that people type. Both contain 6,236 ayahs, so results map directly by surah and ayah number.

Stripping diacritics from the Uthmani text is not sufficient, because its spelling also differs. Number of ayahs matched in Tanzil version 1.1:

| Query | Uthmani, diacritics stripped | Simple Clean |
|---|---|---|
| العالمين | 0 | 61 |
| الصلاة | 0 | 61 |
| الكتاب | 0 | 162 |
| الرحمن | 159 | 159 |

**Search uses a normalized substring scan, without a search library.** The corpus is small enough to scan in memory: scanning five times the Arabic corpus took about 3 ms in Node.js on a development machine. This must be confirmed on representative low-end phones. The same method supports phrases, partial words, and Japanese, which does not separate words with spaces. An index should be introduced only if measurements show that it is needed.

Normalization must be applied to the query and to an in-memory copy of the search text, never to the original Qur'an text. It is separate from the canonical form that is used to verify the text, and may be more tolerant:

| Text | Treated as equal |
|---|---|
| Arabic | Alef with or without hamza, madda or wasla; ى and ي; ة and ه; Persian and Urdu forms of yeh, kaf and heh |
| Arabic, ignored | Vowel signs, tatweel, small letters, pause marks, punctuation, ayah numbers |
| English, ignored | Case, accents, apostrophes, punctuation |

Hamza on waw and yeh (ؤ, ئ) is not unified with other letters.

**How a query is read:**

- Arabic letters search the Arabic text, and anything else the translations that the reader has chosen, or the English one if they have chosen none.
- An ayah must contain every word, in any order. Words in quotation marks form a phrase.
- An Arabic word can be any part of a word, because Arabic joins "and", "the" and others to it. A word of a translation is the beginning of a word, so "art" does not find "heart". Japanese has no spaces between words, so a Japanese word can begin anywhere. Kana and kanji are not unified.
- A search can be limited to one surah or juz. If an address names a part that does not exist, nothing is searched, and the reader can choose to search the whole Qur'an. A limit that is not understood must never widen a search.
- Words copied from the reader have the Uthmani spelling. If a query contains a sign that only this spelling has, such as the small alef, the Uthmani text is searched instead of Simple Clean.

Because matches are found in Simple Clean, highlighting them in the Uthmani text requires a word alignment between the two. Until that alignment is validated, results should highlight the whole ayah.

Because the basmalah is included in ayah 1 of 112 surahs, the search must define whether those occurrences count as matches. The rule: they do not count. The basmalah is found only in 1:1, where it is an ayah, and in 27:30, where it is part of one.

**Root-based search** is part of Word Explorer (Section 4.2). The search page links to the list of roots.

Search results must identify the surah, ayah, and translation edition where applicable. Ayah numbers follow the numbering system stated in Section 4.1.

## 4.4 Comparative Translation

**Priority: P1 — High**

Allow readers to compare multiple translations of the same ayah.

**Status:** Implemented in version 1.11.0. Readers choose any of the translations under "Display". The Arabic text stays above them. Differences in wording are not marked automatically, because the translations are in different languages.

### Initial language targets

- Arabic.
- English.
- Indonesian.
- Japanese.

### Features

- Display multiple translations simultaneously.
- Enable and disable individual translations.
- Identify translators and publication editions.
- Compare wording between translations.
- Preserve punctuation and translation-specific formatting.
- Navigate between adjacent ayahs.

Translations must be clearly identified as interpretations of meaning, not replacements for the original Arabic Qur'an.

## 4.5 Thematic Explorer

**Priority: P2 — Deferred until after the first release**

Provide curated thematic collections connecting related ayahs.

### Initial themes

- Tawhid.
- Mercy and compassion.
- Justice.
- Patience.
- Knowledge.
- Creation.
- Prophets.
- Human responsibility.
- Family.
- Hereafter.

### Features

- Browse thematic categories.
- Display related ayahs.
- Navigate directly to the reader.
- Bookmark thematic collections.
- Create personal thematic collections.

Curated themes must include editorial provenance and references.

The application must distinguish editorial classification from automatically generated associations.

**Status:** Implemented in version 1.14.0, for the themes that the book has.

- The themes are the headings of the subject index in Pickthall's book of 1930 (Appendix B, decision 47). They are shown as the selection of this book, not as a complete list.
- The index has no headings for mercy, patience, knowledge and human responsibility. Ayah does not choose ayahs for them itself.
- The book often says "and following" without an end. Ayah shows the first ayah and says so, and does not guess the end.
- A passage of more than 5 ayahs shows its first 3 and continues in the reader.
- Where the book refers to another heading, the page links to it. An explanation by Ayah is marked as a note by Ayah.
- The ayahs of a theme can be copied to a private collection. After "and following", only the first ayah is copied. The copy belongs to the reader, does not change with the theme, and can be shared (Section 4.6).
- The page says that this is the selection of one book, that no person has reviewed the transcription, and which subjects are missing.
- The index is saved for offline reading for everyone, because it is small (77 kB).

## 4.6 Personal Study Notebook

**Priority: P0 for bookmarks, notes, reading progress, and export; P1 for the remainder**

Provide a private study environment.

### Features

- Create notes attached to individual ayahs.
- Create bookmarks.
- Organize bookmarks into collections.
- Add personal tags.
- Maintain a study journal.
- Record reading progress.
- Export personal data.
- Import previously exported data.

Browser storage can be deleted without warning, so export and import must ship in the same release as notes and bookmarks.

All personal data must remain locally stored.

No personal notes may be transmitted to external services.

### How the notebook works

- Each ayah has at most one bookmark and one note. A note is plain text and is always shown as text, never as HTML. A frame and a label keep it apart from the text of the Qur'an and its translation.
- A bookmark or note is shown as saved only after the browser has completed the transaction. If saving fails, the text stays in its field.
- A note that is being written is kept until it is saved or cancelled, also when the reader opens another page or reloads, or when a phone closes the browser in the background. It is stored on the device, but it is not part of the notebook or an export until it is saved. After a new start, the start page says that something is not saved yet. A tab that is still open keeps its own unfinished texts.
- Two tabs never overwrite each other unseen. Every change starts from what is saved at that moment, and the reader is asked when a note has changed in the meantime.
- An ayah can be in any number of collections, with or without a bookmark or a note. Collections also serve as tags (Appendix B, decision 35). A collection exists as long as an ayah is in it. Names that differ only in capital letters mean the same collection.
- Deleting a collection keeps the bookmarks and notes of its ayahs.
- The study journal holds texts by day. They belong to no ayah, and a day can have several. The reader can change the day. The number of an ayah in a text, such as 2:255, is shown as a link, and the saved text stays as it was written. A number that is really a time, such as 12:30, can also become a link.
- What is said here about saving, drafts, other tabs, export, import and copies also applies to the journal. A random ID tells an import which entries are the same.
- An export is one readable JSON file with a format name, a version and the ayah numbering it uses. It contains bookmarks, notes, collections and the journal, and the reading plan and the passages to memorize unless the reader leaves them out. It does not contain the text of the Qur'an, the settings, the reading history or the reading position.
- An import is refused as a whole, with the reason, if any part of the file is not understood: an unknown version, field, ayah or date. It is saved completely or not at all.
- An import only adds. Before anything changes, the reader sees what is new. If notes differ, the reader chooses between both texts (the default), the notes on the device, and the notes in the file. Importing the same file twice changes nothing.
- There is only one reading plan. If the file has another one, the reader chooses, and the plan on the device is the default. Of the same plan, the one with more read is kept. Of the same passage, the one that was revised last is kept.
- The plan and the passages are not in the same database as the notebook. An import saves them first, and puts them back if saving the rest fails.
- A collection can be shared since version 1.15.0, as a link or a file. Both contain only its name and its ayahs. Notes are left out, because they would be mixed with the notes of the receiver.
- The link has everything after "#", for example `#/shared?name=Prayer&ayahs=2:43-44`. Browsers do not send this part to the web server, but whoever sees the link can read it. Links of more than 2,000 characters are not offered, because some apps cut them off.
- The receiver sees the ayahs before anything is saved. The page says that Ayah has not checked the selection and does not know who made it. There is no free message, because anyone could then show a text of their own under Ayah's address.
- A link or file is refused as a whole if any ayah does not exist, appears twice or is not understood.
- The start page reminds the reader to export when a bookmark or note has had no copy for a week.
- Ayah counts something as copied only if the reader confirms to have the file, because browsers do not tell whether a download was kept. It records which version of each entry the file contains, not only the time: an entry can be saved during an export, and clocks can be set back. When in doubt, Ayah reminds once more.
- The notebook is not encrypted. The application tells the reader that anyone who can use the browser can read it, and so can other websites of the same origin (Section 6.3). Another database name or encryption would not change that, because those websites could also read the key. Only a separate origin does.

### How the reading history works

- The history is off until the reader starts it, because a dated list of what someone reads is sensitive.
- It lists, for each day, the surahs that were open for at least 10 seconds and the last place in each. It does not say what was read, because Ayah cannot know that.
- It keeps the last 90 days with reading. Stopping deletes it, in all tabs. A new history contains nothing from before its start: each history has its own random ID, and a visit is recorded only in the history that it belongs to. A surah that stays open begins a new 10 seconds. "Reset and forget my places" deletes it too.
- It is not part of an export. A copy of a notebook that the reader shares should not reveal when they read.
- Progress towards goals, such as reading the whole Qur'an, belongs to reading plans (Section 4.9), where the reader marks what is done.

## 4.7 Qur'an Statistics

**Priority: P2 — Deferred until after the first release**

Provide statistical exploration of the Qur'an.

### Initial statistics

- Ayah count per surah.
- Surah length distribution.
- Word frequency.
- Letter frequency.
- Most frequently occurring words.
- Root frequency.
- Meccan and Medinan surah distribution.
- Juz distribution.
- Reading progress statistics.

All statistical results must identify the source dataset and calculation methodology.

The application must distinguish between counts of orthographic forms, normalized words, and morphological roots.

### How statistics are counted

**Status:** Implemented in version 1.8.0. Reading progress is not repeated there, because the reading plan and the history show it.

Everything is counted on the device, from the files that the app shows. There is no separate file with results that could differ from the text.

| What | Rule |
|---|---|
| Text | Tanzil Uthmani 1.1, 6,236 ayahs. The basmalah counts in 1:1 and 27:30, but not the 112 that stand above a surah without a number. |
| Words | Divided as in the Quranic Arabic Corpus 0.4: 77,429. Joined particles, the article and joined pronouns are part of a word. |
| Letters | Characters of the Unicode category Lo: 325,386. All forms of alef (ا أ إ آ ٱ) are one letter, ؤ counts as و, and ئ and ى count as ي. ء counts only where it stands alone, and ة is a letter of its own. Vowel signs, small letters, tatweel and a hamza above tatweel do not count. |
| Roots | Words that have the root in the corpus. The share is of all words that have a root. |
| Dictionary forms | Words that have the form (lemma) in the corpus, with the name that Word Explorer shows. The share is of all words that have one. |
| Words as written | Equal only if every letter and sign is equal. Pause signs do not belong to a word. |
| Words in modern spelling | Tanzil Simple Clean, divided at spaces: 77,800 words, because this spelling divides some words. |
| Juz | The divisions that the app shows (Section 7.2). |
| Meccan and Medinan | As classified by Tanzil. The page says that scholars differ. |

- Every list explains its rule, and the page says that other sources count differently and that a number says nothing about importance or meaning.
- The tests compare the counts with values from outside the project where they are known: the letters of surahs 1 (139) and 112 (47), and the words of seven roots on the website of the corpus.

### Download as CSV

**Status:** Implemented in version 1.13.0.

- Each list can be downloaded as a CSV file with a name such as `ayah-1.13.0-roots.csv`. It has the whole list, also when the page is filtered. The files of surahs and juz have ayahs, words and letters.
- The table comes first, with the names of the columns in the first row. After an empty line, lines that start with `#` give the rules, the version of Ayah, and the complete copyright notices of the sources. Programs for statistics can skip these lines, for example with `comment="#"` in pandas and `comment.char="#"` in R.
- The file is UTF-8 with a byte order mark, because Excel shows Arabic incorrectly without it. All numbers are whole. Shares are left out, because spreadsheets in some languages read "4.6" as a date or a text, and the file says what they are shares of.
- The file has no date, so the same version of Ayah always makes the same file.
- Where the comma is the decimal sign, for example in Indonesian, Excel can show a CSV file in one column when it is opened directly. It then has to be imported with "Data", "From Text/CSV".

## 4.8 Memorization Mode (Hifz)

**Priority: P2 — Deferred until after the first release**

Provide tools to assist Qur'an memorization.

### Features

- Hide translations.
- Hide selected Arabic words.
- Reveal hidden words progressively.
- Display selected ayahs repeatedly.
- Create memorization collections.
- Record memorization progress.
- Maintain revision schedules.

The memorization system should be configurable rather than enforcing a particular learning methodology.

### How memorizing works

- The reader chooses some ayahs of one surah. They have a page of their own, so that the normal reader stays simple. It shows only the Arabic text.
- Words can be hidden by rule (every third, every second, all but the first word of each ayah, or all) or one by one, by tapping. A hidden word keeps its place, so the text does not move. Tanzil's text is not changed, only not drawn. A word keeps its pause signs, and the sign of a quarter is never hidden.
- Hidden words come back one at a time, ayah by ayah, or by tapping, as often as the reader likes.
- A passage can be kept in a list for revision. The reader decides each time when to revise it again, and Ayah neither calculates a schedule nor judges how well a passage is known.
- The list is saved only on the device. Like the reading plan, it is part of an export unless the reader leaves it out (Section 4.6). Practising does not change "Continue reading".

Not built: several passages in one collection, and repetition by a counter or by sound.

## 4.9 Reading Plans

**Priority: P2 — Deferred until after the first release**

Provide personal reading schedules.

### Initial plans

- One Juz per day.
- Complete the Qur'an in 30 days.
- One Surah per day.
- Custom reading plans.

### Features

- Configure a reading target.
- Record completed sessions.
- Display progress.
- Resume incomplete sessions.
- Store schedules locally.

Reading plans must not require account registration.

### How reading plans work

- There is one plan at a time: an amount for every day (juz, hizb, pages or surahs), and the part where it begins. One juz a day completes the Qur'an in 30 days.
- The reader marks a portion as read, on the page of the plan or at the end of the portion in the text. Ayah cannot know what someone has read, so it never marks anything on its own. The last mark can be undone.
- A plan never says that the reader is late. A missed day only moves the expected last day, and more than one portion can be read on a day.
- Ayah remembers the last place inside the next portion, also when the reader opens other places in between.
- The plan is saved only on the device, with the days on which something was marked. It is part of an export unless the reader leaves it out, because it shows on which days they read. "Reset and forget my places" removes the remembered place, but keeps the plan, which has its own button to delete it.

---

# 5. User Interface Architecture

The application will use six primary navigation areas.

| Navigation | Purpose |
|---|---|
| Read | Main Qur'an reader |
| Explore | Word Explorer and thematic exploration |
| Search | Multilingual search |
| Compare | Translation comparison |
| Study | Notebook, bookmarks, and Hifz |
| Progress | Reading plans and statistics |

## 5.1 Reader Layout

The desktop interface should provide:

- Main reading area.
- Surah navigation.
- Translation selection.
- Reading settings.
- Bookmark controls.

On mobile devices, the interface should adapt to a single-column layout.

## 5.2 Design Philosophy

The interface should be:

- Minimalist.
- Calm.
- Accessible.
- Typography-focused.
- Free from distracting advertisements.
- Suitable for extended reading sessions.

Arabic typography deserves particular attention.

The application should support proper Arabic shaping, diacritical marks, Quranic symbols, and bidirectional text rendering.

---

# 6. Technical Architecture

## 6.1 Architecture Overview

Ayah will use a completely client-side architecture.

The application will consist of:

1. Presentation layer.
2. Application logic layer.
3. Local data layer.
4. Static source datasets.
5. Offline caching layer.

No application server is required.

### Architecture Diagram

```mermaid
flowchart TD
    A["Browser / PWA"] --> B["Presentation Layer"]
    B --> C["Application Logic"]
    C --> D["Reader"]
    C --> E["Search Engine"]
    C --> F["Word Explorer"]
    C --> G["Study Tools"]
    C --> H["Statistics"]

    D --> I["Local Data Layer"]
    E --> I
    F --> I
    G --> I
    H --> I

    I --> J["Static Qur'an Datasets"]
    I --> K["IndexedDB"]
    I --> L["In-Memory Search Text"]

    A --> M["Service Worker"]
    M --> N["Cache Storage"]

    J --> N
```

## 6.2 Recommended Technology Stack

| Component | Technology | Purpose |
|---|---|---|
| Programming language | TypeScript | Application logic |
| Frontend framework | Vue 3 | User interface |
| Build system | Vite | Development and production builds |
| Styling | CSS | Responsive interface |
| Local database | IndexedDB | Personal data |
| Search | Built-in substring scan | Local full-text search |
| PWA | Service Worker | Offline support |
| PWA tooling | Vite PWA plugin / Workbox | Caching and installation |
| Testing | Vitest | Unit and integration tests |
| Browser testing | Playwright | End-to-end tests |
| Hosting | GitHub Pages | Static application hosting |

The project should vendor or bundle all runtime dependencies required for offline operation.

No runtime dependency should require a third-party CDN.

## 6.3 Local Storage

Use IndexedDB for:

- Bookmarks.
- Personal notes.
- Reading plans.
- Memorization progress.

Use Cache Storage for:

- Application shell.
- JavaScript bundles.
- CSS.
- Static datasets.
- Fonts.
- Other offline resources.

Use localStorage only for small, non-critical data: the display settings, the last reading position, the reading history, the reading plan, the passages to memorize and the record of what was exported.

### Storage Durability

Browser storage is not permanent. Safari, for example, can delete a site's script-writable storage after seven days of browser use without interaction with that site. WebKit counts use of installed Home Screen applications separately.

The application must therefore:

- Request persistent storage with `navigator.storage.persist()`, and handle refusal, since the browser may not grant it.
- Encourage installation, particularly on iOS and iPadOS.
- Remind users to export when they have notes that have not been backed up.

### Origin Stability

Browser storage belongs to the site's origin. Changing the address later would leave existing notes and bookmarks behind at the old one. In addition, all project sites under the same `github.io` account share one origin and can therefore access one another's storage.

Ayah is published only at its GitHub Pages address, without a custom domain. Therefore:

- The address must not change. If it ever does, a page at the old address must ask readers to export their notebook first.
- Only trusted websites may be published under the same `github.io` account.
- The application tells the reader that these websites can read what it saves.

## 6.4 Data Loading

Large datasets should be divided into manageable files.

For example:

```text
public/data/
├── quran/
│   ├── source/          # Original Tanzil files, unmodified
│   ├── search/          # Tanzil Simple Clean text
│   ├── metadata.json
│   ├── pages.json       # First ayah of each page
│   ├── divisions.json   # First ayah of each quarter of a hizb
│   ├── surahs/
│   │   ├── 001.json
│   │   ├── 002.json
│   │   └── ...
│   └── manifest.json
├── translations/
│   ├── en/
│   ├── id/
│   └── ja/
├── morphology/
├── themes/
└── licenses/
```

The application should load only the datasets needed by the selected feature.

Data should be validated before being included in a production release.

### Data Pipeline

1. Commit the original Tanzil files unmodified, including their copyright notices.
2. Record the SHA-256 checksum of each original file.
3. Generate the per-surah files from the originals with a build script. Generated files must never be edited by hand.
4. Include the Tanzil copyright notice with the generated files.
5. Verify that joining the generated files reproduces every ayah of the original exactly.

---

# 7. Open-Source Resources and Data Sources

This section identifies the external resources required for the project.

Each resource must have its provenance and licensing information documented.

## 7.1 Arabic Qur'an Text

### Tanzil Project

Website: https://tanzil.net/

Download: https://tanzil.net/download/

**Recommended primary Arabic text source.**

Tanzil provides carefully verified Arabic Qur'an text, including Uthmani and simplified text variants.

License information:

- Creative Commons Attribution 3.0 is stated in its licensing notice.
- The project explicitly prohibits changing its distributed Qur'an text.
- Verbatim redistribution is permitted under its terms.
- The application must identify Tanzil as the source.
- The application must provide a link to Tanzil.
- The required copyright notice must accompany the distributed text.

Important: Although the license is labelled CC BY 3.0, Tanzil's additional no-modification condition must be respected. Do not assume that the text can be modified simply because the CC BY label normally permits adaptations.

**Datasets used:** Uthmani for display and Simple Clean for search, both version 1.1. The two are obtained and recorded separately.

The download page offers options such as pause marks, sajdah signs, rub-el-hizb signs, and tatweel. These change the resulting file, so the selected options must be recorded in the manifest. Simple Clean must be downloaded with these options off, because they add marks to it.

The copyright notice in each file contains the year of download. A later download can therefore have a different checksum even when the text is unchanged, so updates must be reviewed by comparing the ayah text.

**Integration requirements:**

1. Obtain the official dataset.
2. Preserve the original text.
3. Preserve the copyright notice.
4. Record the source version.
5. Generate a SHA-256 checksum.
6. Include attribution in the application.
7. Provide a link to Tanzil.

The application may generate separate search-normalized representations without modifying the original dataset. These exist only in memory while searching or comparing. They are never displayed, stored, or distributed as Qur'an text.

**Project decisions on Tanzil's terms:**

- **The text is never modified.** Ayah does not rely on the adaptation right that CC BY 3.0 normally grants, so the relationship between that label and the no-modification condition does not affect it. Presentation, such as showing the basmalah on its own line or hiding words for memorization, must not alter the data.
- **Ayah is non-commercial.** It is free, with no advertising, paid features, or sponsorship. This fits even the narrower statement in Tanzil's FAQ. Any change to this decision requires reviewing Tanzil's terms first.
- **Others may have different needs.** The MIT license allows commercial use of Ayah's code, but it does not cover Tanzil's text. Anyone reusing the text must follow Tanzil's terms, and the license note in `public/data/quran/README.md` says so.

## 7.2 Qur'an Metadata

### Tanzil Quran Metadata

Source: https://tanzil.net/download/

Potential data:

- Surah names.
- Surah numbers.
- Ayah counts.
- Juz boundaries.
- Hizb divisions.
- Medina Mushaf page boundaries (604 pages).
- Ruku, manzil, and sajdah locations.

**These classifications depend on their source.** Sajdahs are the clearest case: schools of law differ on how many there are and on whether they are obligatory. Divisions, page boundaries, and the classification of surahs as Meccan or Medinan can also differ.

- Each classification must record its source, source version, and convention. These are stored once per classification in `metadata.json`, not on every entry.
- Labels that belong to a provider must be named as such, for example `tanzilClassification` for sajdahs.
- The reader shows the location of a sajdah. It must not present the provider's label as a ruling.
- The structure must allow another source to be added later.

The metadata file (version 1.0) declares its license as `cc-by`, without stating a license version. It must be attributed separately from the Arabic text.

## 7.3 Arabic Linguistic Analysis

### Quranic Arabic Corpus

Website: https://corpus.quran.com/

Download: https://corpus.quran.com/download/default.jsp

This is an important resource for Word Explorer.

Available information includes:

- Morphological annotation.
- Part-of-speech information.
- Arabic word segmentation.
- Syntactic analysis.
- Linguistic relationships.

**Licensing caution:**

The download page identifies GNU GPL licensing and prohibits changing the distributed annotation file. Its FAQ also describes non-commercial research conditions and states that the corpus is still undergoing correction.

Therefore, the project must not assume unrestricted commercial or modified redistribution rights.

The terms were reviewed in December 2026, see [Sources for word data](../data-sources/word-data.md), and the corpus is included since version 1.7.0 (Appendix B, decision 40). The original file is kept unchanged, and the data stays under its own license, apart from the MIT-licensed code.

### Q-RAN Quran Dataset

Repository: https://github.com/q-ran/quran

This is another interesting resource.

It provides Qur'an text and linguistic annotations in Text-Fabric format.

The repository identifies:

- Data as CC BY 4.0.
- Conversion code and other materials as Unlicense.
- English and Dutch translation data.

However, its source materials include Tanzil and Quranic Arabic Corpus content.

Consequently, the repository's overall license must not be interpreted as overriding the original source restrictions.

Use it as a research and data-conversion reference, not as an automatic substitute for verifying individual dataset licenses.

## 7.4 English Translation

### Pickthall Translation

Marmaduke Pickthall's 1930 translation, *The Meaning of the Glorious Koran*, is the first translation in Ayah.

**Status:** The reader shows it below each ayah when the reader chooses it. A person who knows the translation has not reviewed the transcription yet, and the page "About Ayah" says so.

The first edition is in the public domain in the United States, and where copyright ends 70 years or less after the author's death. Digital copies found online follow later revisions of unclear origin, so the text was transcribed from scans of the 1930 book. The [README of the dataset](../../public/data/translations/en/pickthall-1930/README.md) describes the edition, the method, its limits, and the rights.

- The transcription keeps the book's own verse numbers and its misprints. Corrections are recorded separately, each with the printed form.
- The verse numbers of 8 surahs (1, 4, 6, 10, 18, 36, 38, and 106) differ from Tanzil's. A separate file states how they correspond, and the per-surah files follow Tanzil's numbering.
- In 36:34-35 the book has one verse, which is divided in the middle of a sentence.
- Footnotes and introductions are left out.

Tanzil also distributes a Pickthall text, but it provides all translations on its site for non-commercial purposes only. That condition is unsuitable for a project intended for unrestricted reuse, so Tanzil should not be used as a source of translations.

Other translations can be added after verifying their individual licenses.

## 7.5 Indonesian Translation

### Qur'an Kemenag

Official website: https://quran.kemenag.go.id/

Official digital downloads: https://web.lpmqkemenag.id/unduhan/1-quran-kemenag

The Indonesian Ministry of Religious Affairs provides:

- Indonesian Standard Mushaf text.
- Indonesian translations.
- Tafsir.
- Additional Qur'an study materials.

This is a valuable authoritative resource for Indonesian users.

However, availability for download does not automatically grant permission to redistribute every digital component.

Indonesian Regulation PMA No. 9 of 2025 states that the text of the Mushaf Al-Qur'an has no copyright, while particular calligraphic presentations, annotations, tajwid information, and ornaments may have separate rights.

**Status:** Since version 1.9.0, Ayah has a translation of the Ministry from QuranEnc.com (`indonesian_affairs`), whose terms (Section 7.6) allow republishing. It is not the edition of 2019. The README in `public/data/translations/id/quranenc-indonesian-affairs/` lists each condition and how Ayah meets it. Before every release, `npm run data:updates` checks whether QuranEnc has a newer version.

**The edition of 2019** is not used, and is not planned: the translation from QuranEnc is enough for Ayah. It would need permission from LPMQ. Article 43(b) of the Indonesian Law 28 of 2014 on Copyrights may allow the use of what the government has published, unless it is stated to be protected. But LPMQ is reported to have registered copyright in some of its products, and it gives developers access to this translation after a letter of application. A "Public Domain Mark" on a copy at archive.org was chosen by its uploader and proves nothing.

**Certificate of verification:** Regulation 44 of 2016 of the Minister of Religious Affairs requires a *Surat Tanda Tashih* for every Mushaf, printed or digital, that is published or distributed in Indonesia. Whether this applies to Ayah's Arabic text, and whether Regulation 9 of 2025 changed it, is an open question.

## 7.6 Japanese Translation

### Japanese Translation Resources

Potential sources include:

- Tokyo Camii Publishing: https://institute.tokyocamii.org/
- QuranEnc: https://quranenc.com/

Tokyo Camii has published *Quran Japanese Comprehension*.

QuranEnc also provides Japanese translations, including the translation by Saeed Sato.

These are useful resources for the Japanese-language edition.

QuranEnc states that its translations can be downloaded and republished under conditions. The conditions listed on its translation pages include:

- No modification, addition, or deletion.
- Clear reference to the publisher and to QuranEnc.com.
- Stating the version number.
- Keeping the transcript information in the document.
- Notifying QuranEnc of any notes on the translation.
- Updating to the latest version issued by QuranEnc.
- No inappropriate advertisements alongside the translation.

Some pages list only part of these conditions, so the terms must be confirmed for each translation. The update condition also requires a defined process for publishing new versions, consistent with Section 9.3.

**Status:** Since version 1.10.0, Ayah has the translation by Saeed Sato from QuranEnc.com. The README in `public/data/translations/ja/quranenc-saeed-sato/` lists each condition and how Ayah meets it. For other sources, public accessibility does not establish open redistribution rights.

Before bundling another Japanese translation:

1. Identify the translator.
2. Identify the publisher or rights holder.
3. Obtain the applicable license.
4. Confirm permission for redistribution in a static browser application.
5. Document any attribution and update requirements.

## 7.7 Arabic Fonts

### Scheherazade New

Repository: https://github.com/silnrsi/font-scheherazade

Website: https://software.sil.org/scheherazade/

**The typeface of the Qur'an text** (decision 32).

Scheherazade New is an Arabic Naskh typeface by SIL Global. It has every character of the Uthmani text.

License: SIL Open Font License (OFL), with "Scheherazade" as a reserved name. The font is bundled complete and unmodified, because a modified font may not keep that name.

### Amiri

Repository: https://github.com/aliftype/amiri

Amiri Quran was the typeface of the text until version 1.0.1. The lettering of the logo is still drawn from Amiri Bold.

### Additional Fonts

The project may evaluate additional Arabic fonts with suitable Quranic glyph coverage.

All font files must be distributed with their respective license files.

Font rendering must be tested across supported browsers and operating systems.

Automated tests check that the bundled font has every character of the Uthmani text, and that Chromium draws the text with no other font. They do not show that every mark is positioned correctly. That needs review by someone qualified in Qur'anic orthography.

---

# 8. Dataset Licensing and Provenance Policy

Because Ayah combines several independently licensed datasets, licensing must be managed explicitly.

Every dataset must have a manifest entry. The entries are in `public/data/quran/manifest.json` and in the `manifest.json` of each translation.

Shortened example:

```json
{
  "dataset": "quran-arabic-uthmani",
  "provider": "Tanzil Project",
  "version": "1.1",
  "source": "https://tanzil.net/",
  "reading_tradition": {
    "qiraah": "Asim",
    "riwayah": "Hafs 'an Asim",
    "orthography": "Uthmani",
    "ayah_numbering": "Kufan (6,236 ayahs)"
  },
  "license": "CC BY 3.0 as labelled by the provider, together with the provider's own terms",
  "terms": {
    "source": "https://tanzil.net/docs/text_license",
    "quotes": ["Permission is granted to copy and distribute verbatim copies of this text, but CHANGING IT IS NOT ALLOWED."]
  },
  "open_questions": ["How the CC BY 3.0 label relates to the condition above"],
  "rights": { "basis": "provider_terms" },
  "text_modification_allowed": false,
  "verbatim_redistribution_allowed": true,
  "attribution_required": true,
  "source_checksum": "sha256:VALUE"
}
```

The manifest must reflect the actual source terms rather than assuming that every dataset uses the same license.

Each dataset must include:

- Dataset identifier.
- Provider.
- Original source.
- Version.
- License.
- What the permissions are based on (see below).
- Attribution requirements.
- Redistribution conditions.
- Modification conditions.
- Date obtained.
- Reading tradition, for Qur'an text.
- The provider's terms, quoted word for word.
- Open legal questions.
- Checksum of the original file.
- Download options, where the provider offers them.

`rights.basis` states what the permissions are based on:

| Basis | Meaning | Where the permissions are stated |
|---|---|---|
| `provider_terms` | The provider's own terms | Fields of the entry |
| `license` | A license that the provider names | Fields of the entry |
| `copyright_expired` | Copyright has ended in some countries | Only inside `rights.scopes`, each with `applies_to` and `reason` |

Copyright ends country by country, so an entry based on `copyright_expired` must not have permission fields outside a scope: a program would read them as valid everywhere. A permission that was not checked is `"not_verified"`, never `true` or `false`, and `rights.elsewhere` is `"not_verified"`. Programs must treat `"not_verified"` and missing fields as "ask first", not as permission. An author's right to be named, or to object to changes, can last longer than copyright.

Checksums of generated files are recorded separately in `checksums.json`, together with the checksum of the source they were generated from. An update then shows whether the source, the generator, or both have changed.

Open legal questions must be recorded rather than resolved by interpretation. The project must not make broader licensing claims than the provider's own words support.

The project must not include datasets with unresolved licensing conditions in its default distribution.

A dedicated `THIRD_PARTY_NOTICES.md` must list all external materials.

The application's MIT license must not be presented as overriding third-party dataset licenses.

---

# 9. Offline-First Requirements

Offline operation is a core requirement rather than an optional enhancement.

**Status:** Implemented for reading. During the first visit, a service worker saves the application, its font, and all 114 surahs with the English translation, the word data and the search text, or nothing at all. Other translations are saved when the reader wants them (Section 9.3). The page says that it is ready only after that. Browsers can delete saved files and keep the service worker, so Ayah compares its list of files with what is saved whenever it opens, the reader returns to it, or the connection comes back. Missing files are saved again. This checks that files exist, not that their content is undamaged. Browser tests shut the server down and then read surahs that were never opened, at the root of a domain and below a path. They run in Chromium, Firefox and WebKit. Search and notes were tested without a network in the same way.

## 9.1 Initial Installation

When users first open the application online:

- Load the application shell.
- Load the initial Arabic Qur'an dataset.
- Load selected default translations.
- Cache required fonts.
- Initialize local storage.
- Register the service worker.
- Request persistent storage, once there are notes to protect.

## 9.2 Subsequent Operation

After the required resources have been cached:

- Reading must work offline.
- Search must work offline.
- Bookmarks must work offline.
- Personal notes must work offline.
- Reading progress must work offline.
- Memorization tools must work offline.

## 9.3 Dataset Management

Optional translations and linguistic datasets may be downloaded separately.

The application must clearly identify which datasets are installed locally.

**Status:** Implemented for translations in version 1.12.0. The page "Offline reading" lists them, says which are saved, and lets the reader save or remove the optional ones.

Dataset updates must never silently replace a user's original source data or personal information.

Updates should be versioned and validated.

A new version of the application is saved completely in the background. The old version stays in use until the reader loads the new one or closes every tab of Ayah.

---

# 10. Security and Privacy

Ayah should collect no personal information.

## Requirements

- No accounts.
- No authentication.
- No analytics trackers.
- No advertising of any kind.
- No external API calls.
- No remote database.
- No transmission of personal notes.
- No automatic telemetry.
- No hidden synchronization.

The application should implement an appropriate Content Security Policy. GitHub Pages does not support custom response headers, so the policy must be delivered in a `<meta>` element, where some directives, such as `frame-ancestors`, have no effect.

External links should be limited to explicitly identified source and project websites.

Imported JSON files must be validated before processing.

The application must defend against malicious or malformed imported data.

Personal information should be exportable and deletable by the user.

The application must explain that browser storage can be cleared by the operating system or browser and that users should export important notes regularly.

---

# 11. Accessibility and Internationalization

The application must support:

- Right-to-left Arabic rendering.
- Left-to-right English and Indonesian interfaces.
- Appropriate bidirectional text handling.
- Keyboard navigation.
- Screen readers.
- Adjustable font sizes.
- High-contrast display.
- Mobile and desktop layouts.

Initial interface languages:

1. English.
2. Indonesian.
3. Japanese.

Additional interface languages can be contributed through community localization.

Translations of the interface must remain separate from translations of the Qur'an.

---

# 12. Testing and Quality Assurance

Textual integrity requires stronger testing than an ordinary content application.

## 12.1 Dataset Validation

Tests must verify:

- Expected surah count.
- Expected ayah count.
- Correct surah boundaries.
- Correct ayah ordering.
- Required source metadata.
- Dataset checksums.
- Translation alignment.
- Absence of accidental source modifications.
- Exact reproduction of the original text from the generated files.
- Correct basmalah boundaries: 112 surahs with a basmalah before ayah 1, excluding surahs 1 and 9.
- Matching ayah counts per surah in the Uthmani and Simple Clean texts.
- Coverage of all 604 pages.
- A declared reading tradition, and a declared source for every classification.
- Agreement with an independently published text, except for recorded differences. Unresolved differences must be reported as unresolved. Differences in code points, word spacing and font rendering are recorded as separate kinds, and no recorded difference is counted as a match.

Reproducing the source exactly shows only that the project has not changed it. The Uthmani text is therefore also compared with the King Fahd Complex's official Hafs text. The method, results, and limits are described in [Verification of the Arabic text](../data-sources/textual-verification.md).

The application must not rely exclusively on visual inspection.

## 12.2 Functional Testing

Tests must cover:

- Surah navigation.
- Ayah navigation.
- Search, including queries whose modern spelling differs from Uthmani, such as العالمين.
- Page navigation.
- Translation switching.
- Bookmark creation.
- Note creation.
- Import and export.
- Reading progress.
- Memorization mode.

## 12.3 Offline Testing

Test the application with network access disabled.

Verify that:

- The application opens.
- Cached datasets load.
- Search remains operational.
- Personal notes remain accessible.
- Navigation remains operational.

## 12.4 Browser Testing

Test current versions of:

- Chrome.
- Firefox.
- Edge.
- Safari.

Include desktop and mobile viewport testing.

**Status:** Every change is tested automatically in Chromium (the engine of Chrome and Edge), Firefox, and WebKit (the engine of Safari), before the website is published. This has limits:

- WebKit in these tests is not Safari itself, and a simulated phone is not a real one. A test on a real iPhone is still needed.
- Only Chromium tells which font drew the text. In the other browsers, the tests check the text itself and that the font has loaded.
- In a private window, WebKit forgets the files of a first save that failed halfway. Ayah then says that it is not saved for offline reading, for as long as that private window is open. A normal window continues where it stopped.

Test the build at the root of a domain and below a path such as `/ayah/`, on a server that answers 404 for unknown addresses.

Arabic rendering must receive dedicated cross-browser testing.

---

# 13. Repository Structure

Proposed GitHub repository structure:

```text
ayah/
├── public/
│   ├── data/
│   │   ├── quran/
│   │   ├── translations/
│   │   ├── morphology/
│   │   ├── themes/
│   │   └── licenses/
│   ├── fonts/
│   ├── icons/
│   └── manifest.webmanifest
│
├── src/
│   ├── components/
│   ├── views/
│   ├── composables/
│   ├── services/
│   ├── stores/
│   ├── database/
│   ├── search/
│   ├── i18n/
│   ├── types/
│   └── utils/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── data-validation/
│
├── scripts/
│   ├── generate-data/       # Verifies checksums, then generates the data files
│   └── verify-reference/    # Compares the text with an independent source
│
├── docs/
│   ├── design/
│   ├── architecture/
│   ├── data-sources/
│   └── development/
│
├── LICENSE
├── THIRD_PARTY_NOTICES.md
├── DATA_LICENSES.md
├── README.md
├── CONTRIBUTING.md
├── SECURITY.md
└── package.json
```

The repository must keep application code and third-party datasets logically separate.

---

# 14. Development Roadmap

Development will proceed incrementally. Phases 1 to 4 make up the first public release. Later phases are reconsidered after that release, based on how people use it.

## Phase 1 — Data Pipeline and Offline Reader

**Priority: P0**

Deliverables:

- Vue 3 and TypeScript setup.
- Responsive application shell.
- Arabic Uthmani reader.
- Surah navigation.
- Ayah navigation.
- Basic surah metadata.
- Arabic typography.
- Light and dark themes.
- Page navigation.
- Data pipeline and dataset validation.
- Service worker, installation support, and offline caching.

Acceptance criteria:

- All 114 surahs are accessible.
- All 6,236 ayahs are displayed.
- Arabic text matches the verified source.
- Desktop and mobile layouts work.
- No application backend is required.
- Generated files reproduce the original text exactly.
- The reader works with network access disabled.

## Phase 2 — Multilingual Reader

**Priority: P0**

Deliverables:

- English translation (Pickthall 1930), required for the first release.
- Indonesian translation, added in version 1.9.0 (Section 7.5).
- Japanese translation, added in version 1.10.0 (Section 7.6).
- Translation selection.
- Arabic and translation side-by-side display.
- Translation provenance information.

Acceptance criteria:

- Each translation is independently identifiable.
- Verse alignment is validated.
- Licensing information is available.

## Phase 3 — Local Search Engine

**Priority: P0**

Deliverables:

- Arabic search.
- Diacritic-insensitive search.
- Translation search.
- Phrase search.
- Search result navigation.
- Surah, Juz, and ayah filtering.

Acceptance criteria:

- Search works offline.
- Queries in modern spelling find the corresponding Uthmani ayahs.
- Response time is measured on a low-end phone.
- Original Arabic text remains unchanged.
- Search results identify their source.

## Phase 4 — Personal Study Environment

**Priority: P0 for bookmarks, notes, reading progress, and export; P1 for the remainder**

Deliverables:

- IndexedDB integration.
- Bookmarks.
- Personal notes.
- Collections.
- Reading progress and history.
- Import and export.
- Persistent storage request and backup reminders.

Acceptance criteria:

- Data persists across browser restarts.
- Exported data can be restored in a new browser profile.
- No account is required.
- User data remains local.

## Phase 5 — Word Explorer

**Priority: P1.** Implemented in version 1.7.0, without transliteration, which has no usable source

Deliverables:

- Arabic word selection.
- Transliteration.
- Root information.
- Morphological information.
- Related-word navigation.
- Root-based search.

Acceptance criteria:

- Linguistic annotations have clear provenance.
- Unavailable annotations are not fabricated.
- Original Arabic text remains immutable.

## Phase 6 — Comparative Translation

**Priority: P1**

Deliverables:

- Multiple translation columns.
- Translation comparison.
- Edition metadata.
- Configurable display.

**Status:** Implemented in version 1.11.0 (Section 4.4).

## Phase 7 — Thematic Explorer and Statistics

**Priority: P2 — Deferred**

Deliverables:

- Curated thematic collections.
- Word frequency.
- Root frequency, subject to the same data dependencies as Word Explorer.
- Surah statistics.
- Data visualizations.

**Status:** Statistics are implemented in version 1.8.0 (Section 4.7). The themes are implemented in version 1.14.0 (Section 4.5).

## Phase 8 — Memorization and Reading Plans

**Priority: P2 — Deferred**

Deliverables:

- Hifz mode.
- Word hiding and revealing.
- Memorization tracking.
- Reading plans.
- Revision schedules.

## Phase 9 — Dataset Management and Optimization

**Priority: P1**

Deliverables:

- Installing and removing optional datasets.
- Dataset version updates.
- Storage usage display and management.
- Performance optimization.

Basic offline support is not part of this phase. It is delivered in Phase 1, and every later phase must keep working offline.

---

# 15. Performance Requirements

The application must remain usable on ordinary computers and smartphones.

Initial targets:

- Application shell loads without a server-side rendering service.
- Initial reader loads without loading every optional dataset.
- Search responds without noticeable delay on low-end phones.
- Large datasets are loaded on demand.
- UI interactions remain responsive.
- Search may move to a Web Worker if measurements show that it blocks the interface.
- Memory usage is monitored on mobile browsers.

The application should avoid unnecessary dependencies.

Performance should be measured on representative low- and mid-range devices.

---

# 16. Contribution and Governance

Ayah will be an open-source community project.

Contributions may include:

- Software development.
- UI/UX improvements.
- Accessibility improvements.
- Translation integration.
- Linguistic annotations.
- Dataset verification.
- Documentation.
- Testing.
- Localization.

Contributors must provide provenance and licensing information for submitted datasets.

Religious content, linguistic annotations, and software code should be reviewed according to their respective requirements.

Changes to the original Arabic source dataset must never be accepted as ordinary application improvements.

If a source dataset requires correction, the project must investigate the issue with its original provider rather than independently rewriting the source.

---

# 17. Success Criteria

The initial successful release must demonstrate:

1. Complete access to the Arabic Qur'an.
2. Correct rendering of Quranic Arabic.
3. At least one properly licensed translation.
4. Functional local search.
5. Persistent local bookmarks and notes.
6. Successful offline operation.
7. No dependency on an application server.
8. Transparent third-party licensing.
9. Reproducible dataset validation.
10. Publicly available source code.

Future success will be measured by the quality of the study environment, accessibility, community contributions, and reliability of the integrated resources.

---

# 18. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Incorrect Arabic transcription | Use verified source data and checksums, and compare with an independent text |
| A different reading or numbering is mistaken for an error | State the reading tradition and numbering system |
| A provider's classification is taken as a ruling | Record the source of each classification and show it neutrally |
| Unclear license terms | Quote the terms, never modify the text, remain non-commercial, and tell others who reuse the data to check the terms |
| Translation licensing problems | Require explicit licensing verification |
| Inaccurate linguistic annotations | Identify annotation provenance and confidence |
| Offline storage limitations | Allow dataset selection and export |
| Browser storage loss | Request persistent storage, encourage installation, and provide export with reminders from the first release |
| Change of address strands user data | Keep the GitHub Pages address (Section 6.3) |
| Arabic search misses modern spellings | Search Simple Clean and test known spelling differences |
| No licensed data for word meanings and transliteration | Omit them |
| Scope exceeds project capacity | Limit the first release to Phases 1 to 4 |
| Arabic rendering differences | Cross-browser typography testing |
| Dataset updates introduce errors | Versioned datasets and regression tests |
| Misleading thematic interpretation | Clearly identify editorial classifications |
| Users confuse translations with original text | Separate Arabic and translation presentation |

---

# 19. Initial Release Definition

The first public release should not attempt to implement every feature.

The recommended MVP includes:

- Complete Arabic Qur'an reader.
- Surah, ayah, and page navigation.
- At least one properly licensed translation.
- Arabic typography.
- Arabic and translation search.
- Bookmarks and personal notes.
- Import and export of personal data.
- Local reading progress.
- Light and dark themes.
- Offline PWA support.
- Dataset attribution and validation.

This corresponds to Phases 1 to 4 of the roadmap. Word Explorer, comparative translation, themes, statistics, Hifz, and reading plans are not part of it. Reading plans were added in version 1.4.0, and memorizing in version 1.5.0. Both are part of an export since version 1.6.0. Word Explorer was added in version 1.7.0, statistics in version 1.8.0, the comparison of translations in version 1.11.0, themes in version 1.14.0, and sharing collections in version 1.15.0.

**Status:** Implemented as version 1.0.0. The items above were checked on the published website in Chromium. These parts of Phases 1 to 4 are not in it:

- Navigation by manzil and ruku (Section 4.1). Navigation by juz and hizb was added in version 1.1.0. The P1 parts of the notebook followed: collections, which also serve as tags, in 1.2.0, and the study journal in 1.3.0.
- Translations into other languages than English. The Indonesian one was added in version 1.9.0, and the Japanese one in 1.10.0.
- A measurement of search on a low-end phone, and a test on a real iPhone.

Version 1.3.1 was tried on a real Android phone with Chrome: reading, text size, search, notebook, export and import, installation, and offline use worked. An unfinished note was lost when the reader switched to another app, which version 1.3.2 corrected. This was confirmed on the same phone. Saving for offline reading took about a minute there, much longer than in the tests.

The [changelog](../../CHANGELOG.md) states the known limits for readers. The number of a version is in `package.json`, and the page "About Ayah" shows it.

The objective is to establish a reliable foundation before introducing advanced linguistic and educational capabilities.

---

# 20. Conclusion

Ayah aims to provide something more than a conventional digital Qur'an reader.

It will combine the simplicity of a Mushaf, the depth of an Arabic linguistic research tool, and the privacy of a personal study environment.

Its architecture deliberately avoids dependence on centralized application infrastructure.

The application will remain freely accessible, independently deployable, and usable without an internet connection.

The original Qur'an text will remain protected from accidental modification, while translations, linguistic annotations, and study tools can evolve independently.

**The ultimate goal is to make Qur'an reading, exploration, and study more accessible through open technology, without compromising textual integrity or scholarly responsibility.**

---

# Appendix A — Initial External Resources

| Resource | Purpose | License / status |
|---|---|---|
| Tanzil | Arabic Qur'an text | CC BY 3.0 label; additional no-modification terms |
| Tanzil metadata | Surah, division, and page metadata | Declared as `cc-by` in the file |
| Tanzil translations | Not used | Non-commercial use only |
| Quranic Arabic Corpus | Roots, dictionary forms and grammar | GPL-labelled, with the provider's own terms; not for commercial use |
| MASAQ | Not used: no roots or dictionary forms | CC BY-NC 3.0 |
| Q-RAN | Linguistic data and research | CC BY 4.0 for its identified data; upstream restrictions apply |
| Pickthall 1930 | English translation | Public domain in the United States and where copyright ends 70 years or less after the author's death; transcribed from the first edition |
| Pickthall 1930, index | Themes | Public domain in the United States; not verified elsewhere, because the book does not say who made the index |
| LPMQ, Kemenag | Indonesian translation (2019) | Not used; it would need permission from LPMQ |
| QuranEnc | Indonesian (Ministry of Religious Affairs, version 1.0.1) and Japanese (Saeed Sato, version 1.0.13) translations | Republishing allowed under conditions |
| Tokyo Camii Publishing | Japanese translation | Permission required unless otherwise licensed |
| Scheherazade New | Typeface of the Qur'an text | SIL Open Font License |
| Amiri | Lettering of the logo | SIL Open Font License |
| Vue 3 | Frontend framework | MIT |
| Vite | Build tooling | MIT |
| Workbox | Offline caching | Verify selected package version and license |
| Vitest | Testing | MIT |
| Playwright | Browser testing | Apache 2.0 |

# Appendix B — Important Project Decisions

The following decisions should be established before implementation:

1. Tanzil will be the initial source of Arabic text: Uthmani for display and Simple Clean for search.
2. The original Arabic dataset will remain immutable.
3. Translations will be independently licensed datasets.
4. The Quranic Arabic Corpus will remain optional until licensing and redistribution conditions are clarified. (Done, see decision 40.)
5. All personal information will remain on the client.
6. No application backend will be introduced.
7. The application will be published as a static website and PWA.
8. MIT will be the application source-code license.
9. Third-party content will retain its respective licenses.
10. Offline functionality will be treated as a fundamental architectural requirement and delivered from Phase 1.
11. Search will use a substring scan rather than a search library, unless measurements show otherwise.
12. Ayah is published only on GitHub Pages, without a custom domain (Section 6.3).
13. Export and import will ship together with notes and bookmarks.
14. The first public release will be limited to Phases 1 to 4.
15. The text follows Hafs 'an Asim with Kufan ayah numbering, and the application will say so.
16. Tanzil's text will never be modified.
17. Ayah will have no advertising, paid features, or sponsorship.
18. The Qur'an text is set in a font bundled with the application: Scheherazade New since version 1.0.2 (decision 32), before that Amiri Quran. It covers every character in the Uthmani text.
19. Addresses use the part after `#` (for example `#/2/255`), so links to an ayah work offline and on static hosting.
20. Display settings, the last reading position and the record of what was exported are kept in localStorage, because they are small, must be available before the first drawing, and can be lost without harm. Notes and bookmarks use IndexedDB. The reading history is in localStorage too: it is short, and the last place must be saved at the moment the page closes, which IndexedDB does not guarantee.
21. The Arabic line spacing is never below 2.85 times the text size. Marks in Scheherazade New reach 1.59 em above and 1.23 em below the baseline, so tighter lines could touch.
22. The Qur'an text is not shown until its font has loaded, because other fonts can draw its marks incorrectly. If the font fails or takes longer than 10 seconds, the reader sees an explanation and can try again. Showing the text in a font of the device is possible only as an explicit choice, with a warning, because some browsers block web fonts (for example in Lockdown Mode on iPhone).
23. The service worker uses Workbox through the Vite PWA plugin, and downloads all surahs in one file before saving each on its own. Workbox alone downloads files one by one, and Chromium allows a service worker only three requests at a time. On a simulated 3G connection, this reduced the time to save everything from 45 to 6 seconds. If the combined file fails, the surahs are downloaded separately. Every file has a SHA-256 hash in the list, so that a service worker never saves a file of another version. It saves only what the application uses, so not the original datasets or data for features that do not exist yet.
24. The logo and colours follow the [brand guide](BRAND.md): ink, paper, and gold, with gold reserved for a place in the text.
25. The English translation is a new transcription of the 1930 first edition, not a copy of a digital revision. The reader sees the translator and the year, and a note in the 8 surahs that the book numbers differently.
26. No translation is shown until the reader chooses one. It is always named as an interpretation of the meaning. The Arabic text never waits for it, and stays readable if it cannot be loaded.
27. The translation is saved for offline reading for everyone, also when it is not shown, so that "Ready to read offline" stays true whatever the reader chooses. This adds about 270 kB to the first visit. Since version 1.12.0, this is only true for the English one (decision 45).
28. Permissions that depend on expired copyright are stated only together with where they apply (Section 8).
29. Search shows the ayah in Uthmani script, highlights matches only in the translation, and names the text in which it searched. An English query shows the translation in the results, also when the reader has not turned it on, because the reader asked for it. The search text adds about 190 kB to the first visit.
30. The notebook uses IndexedDB directly, without Dexie.js. It has one table and four operations, about 100 lines, and one dependency less can break or lose personal data.
31. Page numbers follow the King Fahd Complex's Hafs text 3.0, not Tanzil's metadata (Section 4.1). A page that begins with a new surah opens at the title of the surah.
32. Scheherazade New replaced Amiri Quran, because marks overlap far less in it: clearly in 11 ayahs instead of 1,688 (measured in all 6,236, see `docs/data-sources/textual-verification.md`). Two settings belong to it. Word spaces are 0.2 em wider, to give the pause signs room. A kasra with a shadda is drawn below its letter, as in the Medina Mushaf, because above it, it can be misread as a fatha. In 245 words this setting is off, because a kasra would touch the tail of the next letter. The accepted costs are longer lines, a font file that is about 73 kB larger, and a more crowded word in 17:7.
33. A pause or sajdah sign stays on the line of the word before it. Tanzil writes these signs after a space, where a browser may begin a new line. The space is kept, and only the layout prevents the break.
34. Juz, hizb and quarters follow Tanzil's table, except where the text has the sign of a quarter at another ayah. That is so once: the second quarter of hizb 27 begins at 15:49 instead of 15:50, as in the texts of both Tanzil and the King Fahd Complex. The generator stops if the list and the signs differ. Only a juz and a hizb get a line in the reader, because the text itself marks the quarters.

35. Collections and tags are one feature, not two. Both are names that the reader gives to ayahs, and an ayah can have several. Two lists that work the same way would only make the reader choose between them. The names are saved with each ayah, so a change of name changes all ayahs of the collection in one transaction. Export files now have version 2. Files of version 1 can still be imported, and copies made before still count, because the fingerprint of an ayah without collections is unchanged.

36. The journal is in the same database and the same export file as the rest of the notebook, so that one file is a complete copy and an import is saved completely or not at all. The database now has version 2 and the export file version 3. A tab that still runs an earlier version cannot save to the notebook until it is reloaded, and says that saving failed. Unlike the reading history, the journal is part of an export although it has dates, because the reader wrote it to keep it.

37. A reading plan is an order of portions, not a calendar with dates. Whoever misses a day continues where they stopped, instead of having to catch up. It is stored like the reading history, in localStorage, because it is small.

38. Memorizing has no scoring and no automatic schedule. Known methods differ, and the project should not choose one for the reader. The list of passages is in localStorage, because it is small.

39. The reading plan and the passages are part of the export file, which now has version 4. They grow over months, and would otherwise be lost with the browser's data. Files of versions 1 to 3 can still be imported. They show on which days someone read and revised, so the reader can leave them out of a file that others will see. The reading history stays out of every export. The weekly reminder on the start page still counts only the notebook and the journal, because a plan changes every day.

40. The Quranic Arabic Corpus is included without asking its maintainers. The terms in its file allow use in any website or application that names and links the source. Its FAQ limits the data to research and non-commercial use, which Ayah fits. Its word meanings are not included, because they come from a copyrighted book. Forks that want to earn money must ask the authors or leave out `public/data/words`.
41. Statistics are counted on the device from the displayed text and the word data, not stored. Every way of counting has its own list with its rule (Section 4.7), because there is no agreed way to count words or letters.
42. The Indonesian translation comes from QuranEnc.com, because its terms allow republishing. The Ministry's edition of 2019 is not used (Section 7.5). Text and footnotes are kept exactly, also slips and invisible characters, because the terms forbid changes. It is one file instead of 114, because saving many files for offline reading is slow on some phones. Search uses the chosen translation, so there is no second setting for it.
43. The Japanese translation is the one by Saeed Sato from QuranEnc.com. Its stars are kept, although the glossary they refer to is not available, because the terms forbid changes. The reader is told. It was saved for offline reading for everyone until version 1.12.0 (decision 45).
44. Readers can choose several translations. They always appear in the same order, whatever was chosen first, and together, so that the text moves only once. A search finds an ayah if one of the chosen translations has all the words; words from different translations are not combined. One that cannot be loaded is named and does not hide the others. A search says which translation it could not search, so that "No ayah found" is not misunderstood.
45. The Indonesian and Japanese translations are saved for offline reading when the reader first shows them, or on request, and stay until the reader removes them. English is always saved, because search uses it when no translation is chosen. What is saved is itself the record of the choice, so there is no second list that could differ from it. The service worker saves one only when a page has asked to keep it, and otherwise only passes it on. Browsers can stop a service worker at any time, and then it forgets such requests, but never saves something that was removed. Readers of earlier versions keep what they have. "Ready to read offline" now covers everything that is always saved, and names a chosen translation that is missing. All open tabs share the display settings, so that no tab asks for a translation that the reader has removed in another.
46. The statistics can be downloaded as CSV, so that others can use and check the numbers. The rules and notices are in the file itself, because a file is passed on without the page. They stand below the table and not above it, so that a spreadsheet opens with the table.
47. The themes come from the subject index of the 1930 book, because choosing the ayahs of a theme is an interpretation, which should have a named and checkable source. It is in the public domain in the United States. For other countries the rights are not verified, because the book does not say who made the index; the date for the translation (1936) applies only if Pickthall made the index too. Modern lists of topics were not used, because for those that were found, it could not be established who chose the ayahs, or under which terms. The index is transcribed as printed. Only a reference to a verse that does not exist was corrected.
48. A shared collection has its own small format, and not that of an export, so that private content cannot be in it by mistake. It is a link first of all, because files are hard to open on a phone, and a file where a link is too long or opens in another browser.

The following questions are still open:

1. Review of the five recorded differences (three in code points, 15:7 in word spacing, 17:7 in font rendering), the comparison rules, and the drawing of the text in Scheherazade New by someone qualified in Qur'anic orthography.
2. Review of a sample of the transcribed translation, against the 1930 book, by someone who knows Pickthall's translation.
3. Review of the transcribed subject index against the 1930 book.
4. Who made the index of the 1930 book, and with that its rights outside the United States.
5. Whether Ayah's Arabic text needs a certificate of verification in Indonesia.

**End of Design Document**
