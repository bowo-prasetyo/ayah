# Ayah — Software Design Document
## An Open-Source, Offline-First Qur'an Study Environment

**Document status:** Initial Design Proposal  
**Project name:** Ayah (آية)  
**Project type:** Open-source web application  
**Architecture:** Client-only, serverless, offline-first  
**Deployment:** Static website / Progressive Web Application (PWA)  
**Proposed frontend:** Vue 3 + TypeScript  
**Application license:** MIT  
**Version:** 0.1.0  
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
- Navigate by Juz, Hizb, and other established divisions.
- Display surah information.
- Display ayah numbering.
- Support adjustable Arabic font sizes.
- Support adjustable line spacing.
- Support light and dark themes.
- Support right-to-left Arabic rendering.
- Display translations alongside Arabic text.
- Bookmark individual ayahs.
- Resume the previous reading position.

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

## 4.3 Qur'an Search Engine

**Priority: P0 — Essential**

The search engine must operate entirely within the browser.

### Search capabilities

- Arabic text search.
- Arabic search without diacritics.
- Exact phrase search.
- Partial word search.
- English translation search.
- Indonesian translation search.
- Japanese translation search.
- Root-based search.
- Surah filtering.
- Juz filtering.
- Ayah filtering.

### Search architecture

The application will maintain a derived local search index.

Arabic normalization must be applied only to indexed search representations, never to the original Qur'an text.

Search results must identify the surah, ayah, and translation edition where applicable.

## 4.4 Comparative Translation

**Priority: P1 — High**

Allow readers to compare multiple translations of the same ayah.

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

**Priority: P2 — Medium**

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

## 4.6 Personal Study Notebook

**Priority: P1 — High**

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

All personal data must remain locally stored.

No personal notes may be transmitted to external services.

## 4.7 Qur'an Statistics

**Priority: P2 — Medium**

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

## 4.8 Memorization Mode (Hifz)

**Priority: P2 — Medium**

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

## 4.9 Reading Plans

**Priority: P2 — Medium**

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
    I --> L["Local Search Index"]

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
| Local database | IndexedDB | Personal data and indexes |
| Database wrapper | Dexie.js | IndexedDB abstraction |
| Search | MiniSearch or FlexSearch | Local full-text search |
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
- Reading history.
- Reading plans.
- Memorization progress.
- User preferences.
- Search indexes.

Use Cache Storage for:

- Application shell.
- JavaScript bundles.
- CSS.
- Static datasets.
- Fonts.
- Other offline resources.

Use localStorage only for small, non-critical preferences if necessary.

## 6.4 Data Loading

Large datasets should be divided into manageable files.

For example:

```text
public/data/
├── quran/
│   ├── metadata.json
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

**Integration requirements:**

1. Obtain the official dataset.
2. Preserve the original text.
3. Preserve the copyright notice.
4. Record the source version.
5. Generate a SHA-256 checksum.
6. Include attribution in the application.
7. Provide a link to Tanzil.

The application may generate separate search-normalized representations without modifying the original dataset.

## 7.2 Qur'an Metadata

### Tanzil Quran Metadata

Source: https://tanzil.net/download/

Potential data:

- Surah names.
- Surah numbers.
- Ayah counts.
- Juz boundaries.
- Hizb divisions.
- Other navigation metadata.

Metadata licensing must be checked separately from the Arabic text license.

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

Before bundling this resource:

1. Review the current complete license and terms.
2. Confirm the intended application use with the maintainers.
3. Clarify redistribution and commercial-use permissions.
4. Preserve the original annotations.
5. Keep this resource optional until permissions are established.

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

Marmaduke Pickthall's 1930 translation, *The Meaning of the Glorious Koran*, is a promising public-domain candidate.

Reference:

https://en.wikisource.org/wiki/The_Meaning_of_the_Glorious_Koran

The original 1930 edition is identified as public domain in the United States and jurisdictions applying sufficiently short posthumous copyright terms.

The project should use a verified transcription of the original edition rather than assuming that every modern digital revision is public domain.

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

The project should obtain clarification from LPMQ concerning the redistribution of its translation and digital datasets.

**Recommendation:** Seek permission to include the Indonesian translation as a separately licensed dataset.

## 7.6 Japanese Translation

### Japanese Translation Resources

Potential sources include:

- Tokyo Camii Publishing: https://institute.tokyocamii.org/
- QuranEnc: https://quranenc.com/

Tokyo Camii has published *Quran Japanese Comprehension*.

QuranEnc also provides Japanese translations, including the translation by Saeed Sato.

These are useful resources for the Japanese-language edition.

However, public accessibility does not establish open redistribution rights.

Before bundling any Japanese translation:

1. Identify the translator.
2. Identify the publisher or rights holder.
3. Obtain the applicable license.
4. Confirm permission for redistribution in a static browser application.
5. Document any attribution and update requirements.

## 7.7 Arabic Fonts

### Amiri

Repository: https://github.com/aliftype/amiri

Website: https://aliftype.com/amiri/

**Recommended primary Arabic typeface.**

Amiri is a classical Arabic Naskh typeface designed for high-quality Arabic typography.

It supports Arabic Unicode characters and Quranic notation.

License: SIL Open Font License (OFL).

The font can be bundled with the application, subject to the OFL conditions.

### Additional Fonts

The project may evaluate additional Arabic fonts with suitable Quranic glyph coverage.

All font files must be distributed with their respective license files.

Font rendering must be tested across supported browsers and operating systems.

---

# 8. Dataset Licensing and Provenance Policy

Because Ayah combines several independently licensed datasets, licensing must be managed explicitly.

Every dataset must have a manifest.

Example:

```json
{
  "dataset": "quran-arabic-uthmani",
  "provider": "Tanzil Project",
  "version": "1.1",
  "source": "https://tanzil.net/",
  "license": "CC BY 3.0",
  "modification_allowed": false,
  "redistribution_allowed": true,
  "attribution_required": true,
  "checksum": "SHA256_VALUE"
}
```

The manifest must reflect the actual source terms rather than assuming that every dataset uses the same license.

Each dataset must include:

- Dataset identifier.
- Provider.
- Original source.
- Version.
- License.
- Attribution requirements.
- Redistribution conditions.
- Modification conditions.
- Date obtained.
- Checksum.

The project must not include datasets with unresolved licensing conditions in its default distribution.

A dedicated `THIRD_PARTY_NOTICES.md` must list all external materials.

The application's MIT license must not be presented as overriding third-party dataset licenses.

---

# 9. Offline-First Requirements

Offline operation is a core requirement rather than an optional enhancement.

## 9.1 Initial Installation

When users first open the application online:

- Load the application shell.
- Load the initial Arabic Qur'an dataset.
- Load selected default translations.
- Cache required fonts.
- Initialize local storage.
- Register the service worker.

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

Dataset updates must never silently replace a user's original source data or personal information.

Updates should be versioned and validated.

---

# 10. Security and Privacy

Ayah should collect no personal information.

## Requirements

- No accounts.
- No authentication.
- No analytics trackers.
- No advertising networks.
- No external API calls.
- No remote database.
- No transmission of personal notes.
- No automatic telemetry.
- No hidden synchronization.

The application should implement an appropriate Content Security Policy.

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

The application must not rely exclusively on visual inspection.

## 12.2 Functional Testing

Tests must cover:

- Surah navigation.
- Ayah navigation.
- Search.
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
│   ├── validate-data/
│   ├── generate-index/
│   └── verify-checksums/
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

Development will proceed incrementally.

## Phase 1 — Foundation and Qur'an Reader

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
- Initial dataset validation.

Acceptance criteria:

- All 114 surahs are accessible.
- All 6,236 ayahs are displayed.
- Arabic text matches the verified source.
- Desktop and mobile layouts work.
- No application backend is required.

## Phase 2 — Multilingual Reader

**Priority: P0**

Deliverables:

- English translation.
- Indonesian translation, subject to permission.
- Japanese translation, subject to permission.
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
- Local search indexing.

Acceptance criteria:

- Search works offline.
- Original Arabic text remains unchanged.
- Search results identify their source.

## Phase 4 — Personal Study Environment

**Priority: P1**

Deliverables:

- IndexedDB integration.
- Bookmarks.
- Personal notes.
- Collections.
- Reading history.
- Import and export.

Acceptance criteria:

- Data persists across browser restarts.
- No account is required.
- User data remains local.

## Phase 5 — Word Explorer

**Priority: P1**

Deliverables:

- Arabic word selection.
- Transliteration.
- Root information.
- Morphological information.
- Related-word navigation.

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

## Phase 7 — Thematic Explorer and Statistics

**Priority: P2**

Deliverables:

- Curated thematic collections.
- Word frequency.
- Root frequency.
- Surah statistics.
- Data visualizations.

## Phase 8 — Memorization and Reading Plans

**Priority: P2**

Deliverables:

- Hifz mode.
- Word hiding and revealing.
- Memorization tracking.
- Reading plans.
- Revision schedules.

## Phase 9 — PWA and Offline Optimization

**Priority: P0 for final release**

Deliverables:

- Service worker.
- Installation support.
- Offline caching.
- Dataset management.
- Storage management.
- Performance optimization.
- Offline acceptance testing.

Although offline support is included in the final milestone, the architecture must accommodate it from Phase 1.

---

# 15. Performance Requirements

The application must remain usable on ordinary computers and smartphones.

Initial targets:

- Application shell loads without a server-side rendering service.
- Initial reader loads without loading every optional dataset.
- Search indexes are built incrementally.
- Large datasets are loaded on demand.
- UI interactions remain responsive.
- Heavy indexing tasks may use Web Workers.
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
| Incorrect Arabic transcription | Use verified source data and checksums |
| Translation licensing problems | Require explicit licensing verification |
| Inaccurate linguistic annotations | Identify annotation provenance and confidence |
| Offline storage limitations | Allow dataset selection and export |
| Browser storage loss | Provide regular export functionality |
| Arabic rendering differences | Cross-browser typography testing |
| Dataset updates introduce errors | Versioned datasets and regression tests |
| Misleading thematic interpretation | Clearly identify editorial classifications |
| Users confuse translations with original text | Separate Arabic and translation presentation |

---

# 19. Initial Release Definition

The first public release should not attempt to implement every feature.

The recommended MVP includes:

- Complete Arabic Qur'an reader.
- Surah and ayah navigation.
- At least one properly licensed translation.
- Arabic typography.
- Basic search.
- Bookmarks.
- Local reading progress.
- Light and dark themes.
- Offline PWA support.
- Dataset attribution and validation.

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
| Tanzil metadata | Surah and division metadata | Verify individual terms |
| Quranic Arabic Corpus | Morphology and syntax | GPL-labelled; additional restrictions require clarification |
| Q-RAN | Linguistic data and research | CC BY 4.0 for its identified data; upstream restrictions apply |
| Pickthall 1930 | English translation | Public domain candidate; verify exact edition |
| Qur'an Kemenag | Indonesian translation | Obtain redistribution clarification |
| QuranEnc | Japanese translation | Verify current terms |
| Tokyo Camii Publishing | Japanese translation | Permission required unless otherwise licensed |
| Amiri | Arabic typography | SIL Open Font License |
| Vue 3 | Frontend framework | MIT |
| Vite | Build tooling | MIT |
| Dexie.js | IndexedDB abstraction | MIT |
| MiniSearch / FlexSearch | Local search | Verify selected package version and license |
| Workbox | Offline caching | Verify selected package version and license |
| Vitest | Testing | MIT |
| Playwright | Browser testing | Apache 2.0 |

# Appendix B — Important Project Decisions

The following decisions should be established before implementation:

1. Tanzil will be the initial source of Arabic Uthmani text.
2. The original Arabic dataset will remain immutable.
3. Translations will be independently licensed datasets.
4. The Quranic Arabic Corpus will remain optional until licensing and redistribution conditions are clarified.
5. All personal information will remain on the client.
6. No application backend will be introduced.
7. The application will be published as a static website and PWA.
8. MIT will be the application source-code license.
9. Third-party content will retain its respective licenses.
10. Offline functionality will be treated as a fundamental architectural requirement.

**End of Design Document**
